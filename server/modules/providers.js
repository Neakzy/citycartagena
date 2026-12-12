// providers: perfil del prestador, caracterización, diagnóstico, ruta de formalización,
// perfil público y acompañamiento del asesor.
import { readJson, notFound, badRequest, forbidden } from '../lib/http.js';
import { validate, intParam } from '../lib/validate.js';
import { requireRole } from '../lib/auth.js';
import { audit } from '../lib/audit.js';
import { now } from '../db.js';
import { ZONES, ACTIVITIES, CATEGORIES, DIAGNOSIS_QUESTIONS, VENDOR_KINDS, PRICE_UNITS } from './catalog.js';
import { evaluateProvider, recomputeProvider, syncComplianceItems } from './requirements.js';

const ACTIVITY_CODES = ACTIVITIES.map((a) => a.code);

export async function getOwnProvider(ctx) {
  const u = requireRole(ctx, 'provider');
  return (await ctx.db.get('SELECT * FROM provider_profiles WHERE user_id = ?', u.id)) || null;
}

// Orden de la ruta: primero lo que bloquea y requiere acción, luego revisión, recomendaciones y cumplidos.
const STEP_ORDER = { corrections_required: 0, rejected: 0, expired: 0, review_required: 1, pending: 2, submitted: 3, approved: 5, not_applicable: 7 };

export async function buildRoadmap(db, providerId) {
  const ev = await evaluateProvider(db, providerId);
  // Historial de todos los ítems del prestador en dos consultas
  const evAll = await db.all('SELECT id, compliance_item_id, kind, original_name, mime, size_bytes, version, created_at FROM evidence_files WHERE provider_id = ? ORDER BY version DESC', providerId);
  const rvAll = await db.all(`SELECT er.compliance_item_id, er.decision, er.reason, er.rule_version, er.created_at FROM evidence_reviews er
    JOIN provider_compliance_items i ON i.id = er.compliance_item_id WHERE i.provider_id = ? ORDER BY er.id DESC`, providerId);
  const pick = (list, itemId) => list.filter((x) => x.compliance_item_id === itemId).map(({ compliance_item_id: _, ...x }) => x);
  const steps = ev.evaluation.results.map((r) => ({
    code: r.code, name: r.name, description: r.description, why: r.why_text, activity: r.activity_code, level: r.level,
    classification: r.classification, legal_basis: r.legal_basis, article: r.article, authority: r.authority, official_url: r.official_url, verified_on: r.verified_on,
    evidence_type: r.evidence_type, expected_evidence: r.expected_evidence, rule_version: r.version,
    applies: r.applies, applies_reason: r.applies_reason, needs_advice: r.needs_advice,
    status: r.evidence_type === 'none' && r.applies ? 'informative' : r.status, blocking: r.blocking,
    item_id: r.item?.id ?? null, expires_at: r.item?.expires_at ?? null, last_reason: r.item?.last_reason ?? null,
    evidence: r.item ? pick(evAll, r.item.id) : [], reviews: r.item ? pick(rvAll, r.item.id) : [],
  })).sort((a, b) => {
    const pa = a.blocking ? 0 : 4; const pb = b.blocking ? 0 : 4;
    return (pa - pb) || ((STEP_ORDER[a.status] ?? 6) - (STEP_ORDER[b.status] ?? 6)) || a.code.localeCompare(b.code);
  });
  const applicable = steps.filter((s) => s.applies && s.status !== 'informative');
  return {
    status: ev.provider.status,
    activities: ev.activities,
    answers: ev.answers,
    eligibility: { general_blockers: ev.evaluation.generalBlockers, by_activity: ev.evaluation.byActivity, eligible_any: ev.evaluation.eligibleAny },
    progress: { done: applicable.filter((s) => s.status === 'approved').length, total: applicable.length },
    steps,
    advisor_notes: (await db.all('SELECT n.note, n.created_at, u.display_name AS advisor FROM advisor_notes n JOIN users u ON u.id = n.advisor_id WHERE n.provider_id = ? ORDER BY n.id DESC', providerId)),
    disclaimer: 'Este diagnóstico es orientativo y no constituye una decisión legal. La plataforma no expide RNT, tarjetas profesionales, permisos ni certificaciones oficiales.',
  };
}

export function register(router) {
  router.get('/api/catalog', () => ({ zones: ZONES, activities: ACTIVITIES, categories: CATEGORIES, questions: DIAGNOSIS_QUESTIONS, vendor_kinds: VENDOR_KINDS, price_units: PRICE_UNITS }));

  router.get('/api/provider/me', async (ctx) => {
    const own = await getOwnProvider(ctx);
    if (!own) return { provider: null };
    const ev = await recomputeProvider(ctx.db, own.id, ctx.user.id); // detecta vencimientos y refresca el puntaje
    const p = ev.provider;
    const activities = (await ctx.db.all('SELECT activity_code FROM provider_activities WHERE provider_id = ?', p.id)).map((r) => r.activity_code);
    const stats = {
      views: (await ctx.db.get("SELECT COUNT(*) n FROM analytics_events WHERE provider_id = ? AND event IN ('experience_view','provider_view')", p.id)).n,
      contact_clicks: (await ctx.db.get("SELECT COUNT(*) n FROM analytics_events WHERE provider_id = ? AND event = 'contact_click'", p.id)).n,
      requests: (await ctx.db.get('SELECT COUNT(*) n FROM contact_requests WHERE provider_id = ?', p.id)).n,
      requests_open: (await ctx.db.get("SELECT COUNT(*) n FROM contact_requests WHERE provider_id = ? AND status IN ('sent')", p.id)).n,
      reviews: (await ctx.db.get("SELECT COUNT(*) n, ROUND(AVG(rating),1) avg FROM reviews WHERE provider_id = ? AND status = 'visible'", p.id)),
      carnet_scans: (await ctx.db.get("SELECT COUNT(*) n FROM analytics_events WHERE provider_id = ? AND event = 'carnet_scan'", p.id)).n,
    };
    return { provider: { ...p, diagnosis_json: undefined, has_diagnosis: !!p.diagnosis_json, activities }, stats, trust: ev.trust };
  });

  router.put('/api/provider/me', async (ctx) => {
    const u = requireRole(ctx, 'provider');
    const body = validate(await readJson(ctx.req), {
      business_name: { type: 'string', required: true, min: 3, max: 80 },
      public_description: { type: 'string', max: 1200, default: '' },
      zone: { type: 'enum', enum: ZONES, required: true },
      community_based: { type: 'bool', default: false },
      public_whatsapp: { type: 'string', max: 15, pattern: /^\d{10,15}$/, patternMessage: 'Solo dígitos con indicativo de país (p. ej. 57300…).' },
      public_rnt_number: { type: 'string', max: 20, pattern: /^[A-Za-z0-9-]{3,20}$/, patternMessage: 'Número de RNT inválido.' },
      activities: { type: 'array', required: true, min: 1, max: 7, items: { enum: ACTIVITY_CODES } },
    });
    const existing = (await ctx.db.get('SELECT id FROM provider_profiles WHERE user_id = ?', u.id));
    const id = await ctx.db.tx(async (t) => {
      let pid;
      if (existing) {
        pid = existing.id;
        (await t.run(`UPDATE provider_profiles SET business_name=?, public_description=?, zone=?, community_based=?, public_whatsapp=?, public_rnt_number=?, updated_at=? WHERE id=?`, body.business_name, body.public_description, body.zone, body.community_based ? 1 : 0, body.public_whatsapp ?? null, body.public_rnt_number ?? null, now(), pid));
      } else {
        pid = Number((await t.run(`INSERT INTO provider_profiles (user_id, business_name, public_description, zone, community_based, public_whatsapp, public_rnt_number) VALUES (?,?,?,?,?,?,?) RETURNING id`, u.id, body.business_name, body.public_description, body.zone, body.community_based ? 1 : 0, body.public_whatsapp ?? null, body.public_rnt_number ?? null)).id);
      }
      (await t.run('DELETE FROM provider_activities WHERE provider_id = ?', pid));
      for (const a of body.activities) (await t.run('INSERT INTO provider_activities (provider_id, activity_code) VALUES (?,?)', pid, a));
      await syncComplianceItems(t, pid);
      await recomputeProvider(t, pid, u.id);
      await audit(t, u.id, existing ? 'provider.updated' : 'provider.created', 'provider_profile', pid, { activities: body.activities });
      return pid;
    });
    return { ok: true, id };
  });

  router.post('/api/provider/me/diagnosis', async (ctx) => {
    const u = requireRole(ctx, 'provider');
    const p = await getOwnProvider(ctx);
    if (!p) throw badRequest('Primero completa la caracterización de tu perfil.');
    const activities = (await ctx.db.all('SELECT activity_code FROM provider_activities WHERE provider_id = ?', p.id)).map((r) => r.activity_code);
    const input = (await readJson(ctx.req)).answers || {};
    const answers = {};
    const errors = {};
    for (const q of DIAGNOSIS_QUESTIONS) {
      if (q.activity !== '*' && !activities.includes(q.activity)) continue; // preguntas adaptativas
      const v = input[q.code];
      if (!q.options.some((o) => o.value === v)) errors[q.code] = 'Selecciona una opción.';
      else answers[q.code] = v;
    }
    if (Object.keys(errors).length) throw badRequest('Responde todas las preguntas.', errors);
    await ctx.db.tx(async (t) => {
      (await t.run('UPDATE provider_profiles SET diagnosis_json = ?, updated_at = ? WHERE id = ?', JSON.stringify(answers), now(), p.id));
      await syncComplianceItems(t, p.id);
      await recomputeProvider(t, p.id, u.id);
      await audit(t, u.id, 'provider.diagnosis_completed', 'provider_profile', p.id);
    });
    return { ok: true };
  });

  router.get('/api/provider/me/roadmap', async (ctx) => {
    const p = await getOwnProvider(ctx);
    if (!p) return { roadmap: null };
    await recomputeProvider(ctx.db, p.id, ctx.user.id); // detecta vencimientos
    return { roadmap: await buildRoadmap(ctx.db, p.id) };
  });

  // ── Perfil público: solo prestadores habilitados internamente; nunca documentos ──
  router.get('/api/providers/:id', async (ctx) => {
    const id = intParam(ctx.params.id);
    const p = (await ctx.db.get('SELECT * FROM provider_profiles WHERE id = ?', id));
    if (!p || p.manually_suspended) throw notFound('Este prestador no tiene un perfil público.');
    await ctx.track('provider_view', { provider_id: id, zone: p.zone });
    return { provider: await publicProvider(ctx.db, p) };
  });

  // ── Asesor de formalización: ve el avance (no los documentos) y deja orientaciones ──
  router.get('/api/advisor/providers', async (ctx) => {
    requireRole(ctx, 'formalization_advisor', 'admin');
    const rows = (await ctx.db.all('SELECT id, business_name, zone, status, is_demo, updated_at FROM provider_profiles ORDER BY updated_at DESC'));
    return { items: await Promise.all(rows.map(async (r) => {
      const rm = await buildRoadmap(ctx.db, r.id);
      return { ...r, progress: rm.progress, blockers: rm.steps.filter((s) => s.blocking).map((s) => ({ code: s.code, name: s.name, status: s.status })), needs_advice: rm.steps.filter((s) => s.needs_advice).map((s) => s.name) };
    })) };
  });
  router.post('/api/advisor/providers/:id/notes', async (ctx) => {
    const u = requireRole(ctx, 'formalization_advisor');
    const id = intParam(ctx.params.id);
    const p = (await ctx.db.get('SELECT id, user_id FROM provider_profiles WHERE id = ?', id));
    if (!p) throw notFound();
    if (p.user_id === u.id) throw forbidden('No puedes asesorar tu propio perfil.');
    const { note } = validate(await readJson(ctx.req), { note: { type: 'string', required: true, min: 5, max: 1000 } });
    (await ctx.db.run('INSERT INTO advisor_notes (provider_id, advisor_id, note) VALUES (?,?,?)', id, u.id, note));
    (await ctx.db.run('INSERT INTO notifications (user_id, message, link) VALUES (?,?,?)', p.user_id, 'Tienes una nueva orientación de tu asesor de formalización.', '#/prestador/ruta'));
    await audit(ctx.db, u.id, 'advisor.note_added', 'provider_profile', id);
    return { ok: true };
  });
}

/** Datos públicos del prestador + resumen de verificación sin documentos. */
export async function publicProvider(db, p) {
  const ev = await evaluateProvider(db, p.id);
  const verified = await Promise.all(ev.evaluation.results
    .filter((r) => r.applies && r.status === 'approved')
    .map(async (r) => ({
      name: r.name, classification: r.classification, authority: r.authority,
      reviewed_at: (await db.get('SELECT created_at FROM evidence_reviews WHERE compliance_item_id = ? AND decision = ? ORDER BY id DESC LIMIT 1', r.item.id, 'approved'))?.created_at ?? null,
      expires_at: r.item.expires_at,
    })));
  const rntApproved = ev.evaluation.results.some((r) => r.applies && r.status === 'approved' && r.code.endsWith('-RNT'));
  const reviews = (await db.get("SELECT COUNT(*) n, ROUND(AVG(rating),1) avg FROM reviews WHERE provider_id = ? AND status = 'visible'", p.id));
  return {
    id: p.id, business_name: p.business_name, public_description: p.public_description, zone: p.zone,
    community_based: !!p.community_based, is_demo: !!p.is_demo, status: p.status,
    activities: ev.activities.map((c) => ACTIVITIES.find((a) => a.code === c)?.name || c),
    whatsapp: p.public_whatsapp || null,
    rnt_number: rntApproved ? p.public_rnt_number : null,
    verification: {
      label: 'Requisitos revisados por la plataforma',
      note: 'La plataforma revisó evidencias según sus reglas internas. Esto no es una licencia, permiso, certificación oficial ni acto administrativo.',
      items: verified,
    },
    rating: { average: reviews.avg, count: reviews.n },
    trust_level: p.trust_level, score: p.score, level_since: p.level_since,
    photo_url: (await db.get('SELECT 1 AS ok FROM vendor_photos WHERE provider_id = ?', p.id)) ? `/api/vendors/${p.id}/photo` : null,
    experiences: (await db.all(`SELECT id, title, category_code, price_amount, price_unit, duration_minutes, zone, payment_methods FROM experiences WHERE provider_id = ? AND status = 'published' ORDER BY published_at DESC`, p.id))
      .map((e) => ({ ...e, price_unit_label: PRICE_UNITS[e.price_unit], payment_methods: String(e.payment_methods || '').split(',').filter(Boolean) })),
  };
}
