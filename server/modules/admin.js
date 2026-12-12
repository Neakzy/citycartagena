// admin + editorial-content + analytics + audit.
import { readJson, notFound, badRequest, conflict } from '../lib/http.js';
import { validate, intParam } from '../lib/validate.js';
import { requireRole } from '../lib/auth.js';
import { audit, notify } from '../lib/audit.js';
import { now } from '../db.js';
import { ZONES, TRADITIONAL_ZONES } from './catalog.js';
import { currentRules, createRuleVersion, recomputeProvider } from './requirements.js';

const ROLES = ['tourist', 'provider', 'admin', 'document_reviewer', 'formalization_advisor', 'content_editor', 'moderator'];

const PLACE_SCHEMA = {
  kind: { type: 'enum', enum: ['place', 'event', 'news', 'route'], required: true },
  title: { type: 'string', required: true, min: 3, max: 120 },
  zone: { type: 'enum', enum: ZONES, required: true },
  summary: { type: 'string', required: true, min: 10, max: 300 },
  body: { type: 'string', required: true, min: 20, max: 4000 },
  source_note: { type: 'string', max: 300, default: '' },
  published: { type: 'bool', default: true },
};

export async function metrics(db) {
  const n = async (sql, ...a) => (await db.get(sql, ...a)).n;
  const all = (sql, ...a) => db.all(sql, ...a);
  const byStatus = await all('SELECT status, COUNT(*) AS n FROM provider_profiles GROUP BY status');
  const resolution = (await db.get(`SELECT AVG(EXTRACT(EPOCH FROM (er.created_at::timestamptz - ef.created_at::timestamptz)) / 3600) AS h
    FROM evidence_reviews er JOIN evidence_files ef ON ef.id = er.evidence_id`)).h;
  const published = await n("SELECT COUNT(*) AS n FROM experiences WHERE status = 'published'");
  const fresh = await n("SELECT COUNT(*) AS n FROM experiences WHERE status = 'published' AND updated_at::timestamptz > now() - interval '90 days'");
  const totalReq = await n('SELECT COUNT(*) AS n FROM contact_requests');
  const responded = await n("SELECT COUNT(*) AS n FROM contact_requests WHERE status <> 'sent'");
  const views = await all("SELECT COALESCE(zone,'(sin zona)') AS zone, COUNT(*) AS n FROM analytics_events WHERE event = 'experience_view' GROUP BY 1 ORDER BY n DESC");
  const totalViews = views.reduce((s, v) => s + v.n, 0);
  const nonTraditionalViews = views.filter((v) => !TRADITIONAL_ZONES.includes(v.zone)).reduce((s, v) => s + v.n, 0);
  const totalReviews = await n('SELECT COUNT(*) AS n FROM reviews');
  return {
    note: 'Indicadores de contribución medidos en esta plataforma. "En proceso" no equivale a "formalizado". Incluye datos de demostración (ver columna demo).',
    providers: {
      registered: await n('SELECT COUNT(*) AS n FROM provider_profiles'),
      registered_demo: await n('SELECT COUNT(*) AS n FROM provider_profiles WHERE is_demo = 1'),
      by_status: Object.fromEntries(byStatus.map((r) => [r.status, r.n])),
      diagnoses_completed: await n('SELECT COUNT(*) AS n FROM provider_profiles WHERE diagnosis_json IS NOT NULL'),
      roadmaps_started: await n('SELECT COUNT(DISTINCT provider_id) AS n FROM evidence_files'),
      by_level: Object.fromEntries((await all('SELECT trust_level, COUNT(*) AS n FROM provider_profiles GROUP BY trust_level')).map((r) => [r.trust_level, r.n])),
      avg_score: Math.round((await db.get('SELECT COALESCE(AVG(score), 0) AS a FROM provider_profiles')).a),
      with_published_offer: await n("SELECT COUNT(DISTINCT provider_id) AS n FROM experiences WHERE status = 'published'"),
      avg_review_resolution_hours: resolution == null ? null : Math.round(resolution * 10) / 10,
    },
    experiences: {
      published,
      by_zone: await all("SELECT zone, COUNT(*) AS n FROM experiences WHERE status = 'published' GROUP BY zone ORDER BY n DESC"),
      by_category: await all("SELECT c.name AS category, COUNT(*) AS n FROM experiences e JOIN experience_categories c ON c.code = e.category_code WHERE e.status = 'published' GROUP BY c.name ORDER BY n DESC"),
      community_published: await n("SELECT COUNT(*) AS n FROM experiences WHERE status = 'published' AND community_based = 1"),
      updated_last_90_days_pct: published ? Math.round((fresh / published) * 100) : null,
    },
    demand: {
      contact_requests: totalReq,
      contact_requests_responded: responded,
      response_rate_pct: totalReq ? Math.round((responded / totalReq) * 100) : null,
      contact_clicks: await n("SELECT COUNT(*) AS n FROM analytics_events WHERE event = 'contact_click'"),
      carnet_scans: await n("SELECT COUNT(*) AS n FROM analytics_events WHERE event = 'carnet_scan'"),
      views_by_zone: views,
      views_outside_traditional_zones_pct: totalViews ? Math.round((nonTraditionalViews / totalViews) * 100) : null,
      requests_by_zone: await all("SELECT zone, COUNT(*) AS n FROM analytics_events WHERE event = 'contact_request' GROUP BY zone ORDER BY n DESC"),
      note_requests: 'Una solicitud no implica una venta: la plataforma no registra transacciones.',
    },
    trust: {
      reviews_visible: await n("SELECT COUNT(*) AS n FROM reviews WHERE status = 'visible'"),
      reviews_with_confirmed_interaction_pct: totalReviews ? 100 : null,
      reports_open: await n("SELECT COUNT(*) AS n FROM review_reports WHERE status = 'open'"),
    },
  };
}

export function register(router) {
  // ── Contenido editorial público (lugares, eventos, noticias; NO se reservan) ──
  router.get('/api/places', async (ctx) => {
    const kind = ctx.query.get('kind'); const zone = ctx.query.get('zone');
    let sql = 'SELECT id, kind, title, zone, summary, source_note, is_demo, updated_at FROM editorial_places WHERE published = 1';
    const args = [];
    if (kind) { sql += ' AND kind = ?'; args.push(kind); }
    if (zone) { sql += ' AND zone = ?'; args.push(zone); }
    return { items: (await ctx.db.all(sql + ' ORDER BY updated_at DESC', ...args)) };
  });
  router.get('/api/places/:id', async (ctx) => {
    const p = (await ctx.db.get('SELECT id, kind, title, zone, summary, body, source_note, is_demo, updated_at FROM editorial_places WHERE id = ? AND published = 1', intParam(ctx.params.id)));
    if (!p) throw notFound();
    return { place: p };
  });
  router.get('/api/editor/places', async (ctx) => {
    requireRole(ctx, 'content_editor');
    return { items: (await ctx.db.all('SELECT * FROM editorial_places ORDER BY updated_at DESC')) };
  });
  router.post('/api/editor/places', async (ctx) => {
    const u = requireRole(ctx, 'content_editor');
    const b = validate(await readJson(ctx.req), PLACE_SCHEMA);
    const id = Number((await ctx.db.run('INSERT INTO editorial_places (kind, title, zone, summary, body, source_note, published, created_by) VALUES (?,?,?,?,?,?,?,?) RETURNING id', b.kind, b.title, b.zone, b.summary, b.body, b.source_note, b.published ? 1 : 0, u.id)).id);
    await audit(ctx.db, u.id, 'editorial.created', 'editorial_place', id);
    return { ok: true, id };
  });
  router.put('/api/editor/places/:id', async (ctx) => {
    const u = requireRole(ctx, 'content_editor');
    const id = intParam(ctx.params.id);
    if (!(await ctx.db.get('SELECT 1 FROM editorial_places WHERE id = ?', id))) throw notFound();
    const b = validate(await readJson(ctx.req), PLACE_SCHEMA);
    (await ctx.db.run('UPDATE editorial_places SET kind=?, title=?, zone=?, summary=?, body=?, source_note=?, published=?, updated_at=? WHERE id=?', b.kind, b.title, b.zone, b.summary, b.body, b.source_note, b.published ? 1 : 0, now(), id));
    await audit(ctx.db, u.id, 'editorial.updated', 'editorial_place', id);
    return { ok: true };
  });

  // ── Métricas ──
  router.get('/api/metrics/public', async (ctx) => {
    const m = await metrics(ctx.db);
    return { note: m.note, providers: { registered: m.providers.registered, registered_demo: m.providers.registered_demo, diagnoses_completed: m.providers.diagnoses_completed, by_level: m.providers.by_level, with_published_offer: m.providers.with_published_offer }, experiences: m.experiences, demand: { carnet_scans: m.demand.carnet_scans, contact_requests: m.demand.contact_requests, response_rate_pct: m.demand.response_rate_pct, views_outside_traditional_zones_pct: m.demand.views_outside_traditional_zones_pct, note_requests: m.demand.note_requests }, trust: m.trust };
  });
  router.get('/api/metrics', async (ctx) => { requireRole(ctx, 'admin', 'formalization_advisor'); return await metrics(ctx.db); });

  // ── Administración ──
  router.get('/api/admin/users', async (ctx) => {
    requireRole(ctx, 'admin');
    return { items: (await ctx.db.all("SELECT u.id, u.email, u.display_name, u.is_demo, u.created_at, string_agg(r.role, ',') AS roles FROM users u LEFT JOIN user_roles r ON r.user_id = u.id GROUP BY u.id ORDER BY u.id"))
      .map((u) => ({ ...u, roles: u.roles ? u.roles.split(',') : [] })) };
  });
  router.post('/api/admin/users/:id/roles', async (ctx) => {
    const admin = requireRole(ctx, 'admin');
    const id = intParam(ctx.params.id);
    const b = validate(await readJson(ctx.req), { role: { type: 'enum', enum: ROLES, required: true }, grant: { type: 'bool', required: true } });
    if (id === admin.id && b.role === 'admin' && !b.grant) throw badRequest('No puedes quitarte tu propio rol de administrador.');
    if (!(await ctx.db.get('SELECT 1 FROM users WHERE id = ?', id))) throw notFound();
    if (b.grant) (await ctx.db.run('INSERT INTO user_roles (user_id, role, granted_by) VALUES (?,?,?) ON CONFLICT DO NOTHING', id, b.role, admin.id));
    else (await ctx.db.run('DELETE FROM user_roles WHERE user_id = ? AND role = ?', id, b.role));
    await audit(ctx.db, admin.id, b.grant ? 'role.granted' : 'role.revoked', 'user', id, { role: b.role });
    return { ok: true };
  });

  router.get('/api/admin/rules', async (ctx) => {
    requireRole(ctx, 'admin');
    const history = (await ctx.db.all('SELECT r.code, rv.version, rv.change_reason, rv.created_at, rv.level, rv.blocks_publication, rv.classification FROM requirement_rule_versions rv JOIN requirement_rules r ON r.id = rv.rule_id ORDER BY r.code, rv.version DESC'));
    return { items: (await currentRules(ctx.db)).map((r) => ({ ...r, history: history.filter((h) => h.code === r.code) })) };
  });
  router.post('/api/admin/rules/:code/versions', async (ctx) => {
    const admin = requireRole(ctx, 'admin');
    const raw = await readJson(ctx.req);
    const meta = validate(raw, {
      reason: { type: 'string', required: true, min: 10, max: 500 },
      requires_rereview: { type: 'bool', default: false },
    });
    const changes = validate(raw.changes || {}, {
      name: { type: 'string', min: 3, max: 120 }, description: { type: 'string', min: 5, max: 600 }, why_text: { type: 'string', min: 5, max: 600 },
      level: { type: 'enum', enum: ['mandatory', 'conditional', 'recommended', 'informative'] },
      blocks_publication: { type: 'bool' },
      classification: { type: 'enum', enum: ['legal_verified', 'internal_policy', 'design_recommendation', 'pending_legal_validation'] },
      legal_basis: { type: 'string', max: 300 }, article: { type: 'string', max: 100 }, authority: { type: 'string', max: 200 },
      official_url: { type: 'string', max: 300, pattern: /^https:\/\/[^\s]+$/, patternMessage: 'Debe ser una URL https.' },
      expected_evidence: { type: 'string', max: 400 }, evidence_validity_days: { type: 'int', min: 1, max: 3650 },
    });
    if (!Object.keys(changes).length) throw badRequest('No hay cambios.');
    if (changes.blocks_publication !== undefined) changes.blocks_publication = changes.blocks_publication ? 1 : 0;
    if (changes.classification === 'legal_verified' && !(changes.official_url || (await currentRules(ctx.db)).find((r) => r.code === ctx.params.code)?.official_url)) {
      throw badRequest('Para marcar una regla como "obligación legal verificada" debes registrar la URL oficial consultada.');
    }
    const result = await createRuleVersion(ctx.db, ctx.params.code, changes, { actorId: admin.id, reason: meta.reason, requiresRereview: meta.requires_rereview });
    if (!result) throw notFound('Regla no encontrada.');
    return { ok: true, ...result };
  });

  router.post('/api/admin/providers/:id/suspension', async (ctx) => {
    const admin = requireRole(ctx, 'admin');
    const id = intParam(ctx.params.id);
    const p = (await ctx.db.get('SELECT * FROM provider_profiles WHERE id = ?', id));
    if (!p) throw notFound();
    const b = validate(await readJson(ctx.req), { suspend: { type: 'bool', required: true }, reason: { type: 'string', required: true, min: 10, max: 500 } });
    await ctx.db.tx(async (t) => {
      (await t.run('UPDATE provider_profiles SET manually_suspended = ?, suspended_reason = ?, updated_at = ? WHERE id = ?', b.suspend ? 1 : 0, b.suspend ? b.reason : null, now(), id));
      await audit(t, admin.id, b.suspend ? 'provider.suspended' : 'provider.reactivated', 'provider_profile', id, { reason: b.reason });
      await notify(t, p.user_id, b.suspend ? `Tu perfil fue suspendido: ${b.reason}` : 'Tu perfil fue reactivado. Revisa tus experiencias para publicarlas de nuevo.', '#/prestador');
      await recomputeProvider(t, id, admin.id);
    });
    return { ok: true };
  });

  router.post('/api/admin/experiences/:id/suspend', async (ctx) => {
    const admin = requireRole(ctx, 'admin');
    const e = (await ctx.db.get('SELECT e.*, p.user_id FROM experiences e JOIN provider_profiles p ON p.id = e.provider_id WHERE e.id = ?', intParam(ctx.params.id)));
    if (!e) throw notFound();
    if (e.status !== 'published') throw conflict('Solo se pueden suspender experiencias publicadas.');
    const { reason } = validate(await readJson(ctx.req), { reason: { type: 'string', required: true, min: 10, max: 500 } });
    await ctx.db.tx(async (t) => {
      (await t.run("UPDATE experiences SET status = 'suspended', suspended_reason = ?, updated_at = ? WHERE id = ?", `Suspendida por administración: ${reason}`, now(), e.id));
      await audit(t, admin.id, 'experience.suspended', 'experience', e.id, { reason });
      await notify(t, e.user_id, `Tu experiencia "${e.title}" fue suspendida: ${reason}`, '#/prestador/experiencias');
      await recomputeProvider(t, e.provider_id, admin.id);
    });
    return { ok: true };
  });

  // Eliminar una experiencia. Si ya tiene solicitudes o reseñas se archiva (se conserva el historial); si no, se borra.
  router.post('/api/admin/experiences/:id/delete', async (ctx) => {
    const admin = requireRole(ctx, 'admin');
    const e = (await ctx.db.get('SELECT e.*, p.user_id FROM experiences e JOIN provider_profiles p ON p.id = e.provider_id WHERE e.id = ?', intParam(ctx.params.id)));
    if (!e) throw notFound();
    const used = (await ctx.db.get('SELECT (SELECT COUNT(*) FROM contact_requests WHERE experience_id = ?) + (SELECT COUNT(*) FROM reviews WHERE experience_id = ?) AS n', e.id, e.id));
    const archived = Number(used.n) > 0;
    await ctx.db.tx(async (t) => {
      if (archived) (await t.run("UPDATE experiences SET status = 'archived', suspended_reason = ?, updated_at = ? WHERE id = ?", 'Suspendida por administración: eliminada por administración.', now(), e.id));
      else (await t.run('DELETE FROM experiences WHERE id = ?', e.id));
      await audit(t, admin.id, 'experience.deleted', 'experience', e.id, { title: e.title, archived });
      await notify(t, e.user_id, `Tu experiencia "${e.title}" fue eliminada por administración.`, '#/prestador/experiencias');
      await recomputeProvider(t, e.provider_id, admin.id);
    });
    return { ok: true, archived };
  });

  router.get('/api/admin/providers', async (ctx) => {
    requireRole(ctx, 'admin');
    return { items: (await ctx.db.all('SELECT id, business_name, zone, status, manually_suspended, suspended_reason, is_demo FROM provider_profiles ORDER BY id')) };
  });
  router.get('/api/admin/experiences', async (ctx) => {
    requireRole(ctx, 'admin');
    return { items: (await ctx.db.all('SELECT e.id, e.title, e.status, e.zone, e.suspended_reason, p.business_name FROM experiences e JOIN provider_profiles p ON p.id = e.provider_id ORDER BY e.id')) };
  });
  router.get('/api/admin/audit', async (ctx) => {
    requireRole(ctx, 'admin');
    return { items: (await ctx.db.all('SELECT a.id, a.action, a.entity, a.entity_id, a.details, a.created_at, u.display_name actor FROM audit_logs a LEFT JOIN users u ON u.id = a.actor_id ORDER BY a.id DESC LIMIT 300')) };
  });
  router.get('/api/admin/privacy-requests', async (ctx) => {
    requireRole(ctx, 'admin');
    return { items: (await ctx.db.all('SELECT d.id, d.kind, d.message, d.status, d.created_at, u.email FROM data_rights_requests d JOIN users u ON u.id = d.user_id ORDER BY d.id DESC')) };
  });
}
