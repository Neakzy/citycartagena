// experiences: gestión por el prestador (con bloqueo de publicación) y catálogo público con ranking explicable.
import { readJson, notFound, badRequest, forbidden, conflict } from '../lib/http.js';
import { validate, intParam } from '../lib/validate.js';
import { requireRole } from '../lib/auth.js';
import { audit } from '../lib/audit.js';
import { sha256 } from '../lib/security.js';
import { now } from '../db.js';
import { ZONES, CATEGORIES, TRADITIONAL_ZONES, VENDOR_KINDS, PRICE_UNITS, PAYMENT_CODES } from './catalog.js';
import { recomputeProvider } from './requirements.js';
import { getOwnProvider, publicProvider } from './providers.js';


const EXPERIENCE_SCHEMA = {
  category_code: { type: 'enum', enum: CATEGORIES.map((c) => c.code), required: true },
  title: { type: 'string', required: true, min: 5, max: 100 },
  description: { type: 'string', required: true, min: 30, max: 2000 },
  price_amount: { type: 'int', required: true, min: 0, max: 50_000_000 },
  price_unit: { type: 'enum', enum: Object.keys(PRICE_UNITS), required: true },
  price_notes: { type: 'string', max: 300, default: '' },
  includes: { type: 'string', required: true, min: 3, max: 800 },
  excludes: { type: 'string', required: true, min: 3, max: 800 },
  extra_costs: { type: 'string', required: true, min: 2, max: 500 },
  duration_minutes: { type: 'int', required: true, min: 15, max: 7 * 24 * 60 },
  zone: { type: 'enum', enum: ZONES, required: true },
  meeting_point: { type: 'string', required: true, min: 5, max: 200 },
  requirements: { type: 'string', max: 500, default: '' },
  recommendations: { type: 'string', max: 500, default: '' },
  cancellation_policy: { type: 'string', required: true, min: 5, max: 500 },
  availability_note: { type: 'string', max: 300, default: '' },
  max_group_size: { type: 'int', min: 1, max: 200 },
  languages: { type: 'string', max: 100, default: 'Español' },
  community_based: { type: 'bool', default: false },
  payment_methods: { type: 'string', max: 40, pattern: /^(cash|transfer|card)(,(cash|transfer|card))*$/, patternMessage: 'Formas de pago no válidas.', default: '' },
};

/** 'cash,card' → ['cash', 'card'] (sin repetidos y solo códigos conocidos). */
export const paymentList = (s) => [...new Set(String(s || '').split(',').filter((c) => PAYMENT_CODES.includes(c)))];
const FIELDS = Object.keys(EXPERIENCE_SCHEMA);

async function ownExperience(ctx, id) {
  const p = await getOwnProvider(ctx);
  if (!p) throw badRequest('Primero crea tu perfil de prestador.');
  const e = (await ctx.db.get('SELECT * FROM experiences WHERE id = ?', id));
  if (!e || e.provider_id !== p.id) throw notFound('Experiencia no encontrada.');
  return { p, e };
}

// Decisión de producto: NO se exigen documentos para publicar. Solo la suspensión administrativa lo impide.
async function publishCheck(db, p) {
  if (p.manually_suspended) return { ok: false, reason: 'Tu perfil está suspendido por administración.' };
  return { ok: true };
}

const LEVEL_BOOST = { registered: 0, verified: 1, on_the_way: 1.5, formalized: 2 };
const LEVEL_REASON = { verified: 'Vendedor verificado', on_the_way: 'Vendedor verificado y en camino a formalizarse', formalized: 'Vendedor formalizado' };

// ── Ranking transparente: sin popularidad ni pago; impulso territorial y comunitario explicable ──
const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
export function rankExperience(e, terms, day) {
  let score = 0;
  const reasons = [];
  if (terms.length) {
    const t = norm(e.title); const d = norm(e.description); const z = norm(e.zone); const c = norm(e.category_name);
    let m = 0;
    for (const term of terms) {
      if (t.includes(term)) m += 3;
      if (z.includes(term) || c.includes(term)) m += 2;
      if (d.includes(term)) m += 1;
    }
    if (m) reasons.push('Coincide con tu búsqueda');
    score += m;
  }
  if (!TRADITIONAL_ZONES.includes(e.zone)) { score += 1.5; reasons.push('Impulso territorial: zona fuera del circuito turístico tradicional'); }
  if (e.community_based) { score += 1; reasons.push('Experiencia comunitaria'); }
  if (LEVEL_BOOST[e.trust_level]) { score += LEVEL_BOOST[e.trust_level]; reasons.push(LEVEL_REASON[e.trust_level]); }
  // Desempate rotativo diario (no favorece siempre al mismo prestador)
  const tie = parseInt(sha256(`${e.id}:${day}`).slice(0, 6), 16) / 0xffffff;
  return { score: score + tie * 0.5, reasons };
}

export async function searchExperiences(db, f = {}) {
  const rows = (await db.all(`SELECT e.*, c.name AS category_name, p.business_name, p.is_demo AS provider_demo, p.trust_level,
      (SELECT COUNT(*) FROM reviews r WHERE r.experience_id = e.id AND r.status = 'visible') AS review_count,
      (SELECT ROUND(AVG(rating),1) FROM reviews r WHERE r.experience_id = e.id AND r.status = 'visible') AS review_avg,
      (SELECT x.updated_at FROM experience_photos x WHERE x.experience_id = e.id) AS photo_v
    FROM experiences e JOIN experience_categories c ON c.code = e.category_code JOIN provider_profiles p ON p.id = e.provider_id
    WHERE e.status = 'published' AND p.manually_suspended = 0`));
  const terms = norm(f.q).split(/\s+/).filter((t) => t.length > 2);
  const day = new Date().toISOString().slice(0, 10);
  let list = rows.filter((e) => (!f.category || e.category_code === f.category)
    && (!f.zone || e.zone === f.zone)
    && (!f.verified || e.trust_level !== 'registered')
    && (f.max_price == null || e.price_amount <= f.max_price)
    && (f.min_price == null || e.price_amount >= f.min_price)
    && (f.max_duration == null || e.duration_minutes <= f.max_duration)
    && (!f.community || e.community_based === 1)
    && (f.min_rating == null || (e.review_avg ?? 0) >= f.min_rating)
    && (!f.payment || paymentList(e.payment_methods).includes(f.payment)))
    .map((e) => ({ ...e, ...rankExperience(e, terms, day) }));
  if (terms.length) list = list.filter((e) => e.reasons.includes('Coincide con tu búsqueda'));
  const sorters = {
    relevance: (a, b) => b.score - a.score,
    newest: (a, b) => String(b.published_at).localeCompare(String(a.published_at)),
    rating: (a, b) => (b.review_avg ?? -1) - (a.review_avg ?? -1) || b.review_count - a.review_count,
    price_asc: (a, b) => a.price_amount - b.price_amount,
  };
  list.sort(sorters[f.sort] || sorters.relevance);
  return list.map(publicCard);
}

export function publicCard(e) {
  return {
    id: e.id, title: e.title, category_code: e.category_code, category_name: e.category_name, zone: e.zone,
    summary: e.description.length > 160 ? `${e.description.slice(0, 157)}…` : e.description,
    price_amount: e.price_amount, price_unit: e.price_unit, price_unit_label: PRICE_UNITS[e.price_unit],
    duration_minutes: e.duration_minutes, community_based: !!e.community_based,
    provider_id: e.provider_id, provider_name: e.business_name, trust_level: e.trust_level, is_demo: !!e.is_demo || !!e.provider_demo,
    rating: { average: e.review_avg ?? null, count: e.review_count ?? 0 },
    ranking_reasons: e.reasons || [], published_at: e.published_at, payment_methods: paymentList(e.payment_methods),
    photo_url: e.photo_v ? `/api/experiences/${e.id}/photo?v=${encodeURIComponent(e.photo_v)}` : null,
  };
}

export async function experienceDetail(db, id) {
  const e = (await db.get(`SELECT e.*, c.name AS category_name FROM experiences e JOIN experience_categories c ON c.code = e.category_code WHERE e.id = ?`, id));
  if (!e || e.status !== 'published') return null;
  const p = (await db.get('SELECT * FROM provider_profiles WHERE id = ?', e.provider_id));
  if (p.manually_suspended) return null;
  const reviews = (await db.all(`SELECT r.id, r.rating, r.comment, r.verification, r.provider_response, r.provider_response_at, r.created_at, u.display_name AS author
    FROM reviews r JOIN users u ON u.id = r.tourist_id WHERE r.experience_id = ? AND r.status = 'visible' ORDER BY r.id DESC`, id));
  const fields = Object.fromEntries(FIELDS.map((k) => [k, e[k]]));
  return {
    id: e.id, ...fields, payment_methods: paymentList(e.payment_methods), community_based: !!e.community_based, category_name: e.category_name,
    price_unit_label: PRICE_UNITS[e.price_unit], is_demo: !!e.is_demo || !!p.is_demo, published_at: e.published_at, updated_at: e.updated_at,
    price_disclaimer: 'Precio informativo publicado por el prestador. Confírmalo directamente con él: la plataforma no cobra ni procesa pagos.',
    provider: await publicProvider(db, p),
    photo_url: (await db.get('SELECT updated_at FROM experience_photos WHERE experience_id = ?', e.id)) ? `/api/experiences/${e.id}/photo` : null,
    reviews,
    rating: { average: reviews.length ? Math.round(reviews.reduce((s, r) => s + r.rating, 0) / reviews.length * 10) / 10 : null, count: reviews.length },
  };
}

export function register(router) {
  router.get('/api/experiences', async (ctx) => {
    const q = ctx.query;
    const num = (k) => (q.get(k) && Number.isFinite(Number(q.get(k))) ? Number(q.get(k)) : null);
    const f = {
      q: (q.get('q') || '').slice(0, 100), category: q.get('category') || '', zone: q.get('zone') || '',
      max_price: num('max_price'), min_price: num('min_price'), max_duration: num('max_duration'),
      community: q.get('community') === '1', verified: q.get('verified') === '1', min_rating: num('min_rating'), sort: q.get('sort') || 'relevance',
      payment: PAYMENT_CODES.includes(q.get('payment')) ? q.get('payment') : '',
    };
    if (f.q) await ctx.track('search', { zone: f.zone || null });
    return {
      items: await searchExperiences(ctx.db, f),
      ranking_explanation: 'Orden "relevancia": coincidencia con tu búsqueda + impulso a zonas fuera del circuito tradicional y a experiencias comunitarias. No hay posiciones pagadas ni ranking por popularidad. Entre iguales, el orden rota cada día.',
    };
  });

  router.get('/api/experiences/:id', async (ctx) => {
    const d = await experienceDetail(ctx.db, intParam(ctx.params.id));
    if (!d) throw notFound('Esta experiencia no está publicada.');
    await ctx.track('experience_view', { experience_id: d.id, provider_id: d.provider.id, zone: d.zone });
    return { experience: d };
  });

  router.post('/api/experiences/:id/contact-click', async (ctx) => {
    const d = (await ctx.db.get("SELECT id, provider_id, zone FROM experiences WHERE id = ? AND status = 'published'", intParam(ctx.params.id)));
    if (!d) throw notFound();
    await ctx.track('contact_click', { experience_id: d.id, provider_id: d.provider_id, zone: d.zone });
    return { ok: true };
  });

  router.get('/api/zones', async (ctx) => {
    const exp = (await ctx.db.all(`SELECT e.zone, COUNT(*) n, SUM(e.community_based) community FROM experiences e JOIN provider_profiles p ON p.id = e.provider_id
      WHERE e.status = 'published' AND p.manually_suspended = 0 GROUP BY e.zone`));
    const ed = (await ctx.db.all('SELECT zone, COUNT(*) n FROM editorial_places WHERE published = 1 GROUP BY zone'));
    return { zones: ZONES.map((z) => ({ zone: z, traditional: TRADITIONAL_ZONES.includes(z), experiences: exp.find((r) => r.zone === z)?.n || 0, community: exp.find((r) => r.zone === z)?.community || 0, editorial: ed.find((r) => r.zone === z)?.n || 0 })) };
  });

  // ── Gestión del prestador ──
  router.get('/api/provider/me/experiences', async (ctx) => {
    const p = await getOwnProvider(ctx);
    if (!p) return { items: [] };
    const photoSet = new Set((await ctx.db.all('SELECT x.experience_id FROM experience_photos x JOIN experiences e ON e.id = x.experience_id WHERE e.provider_id = ?', p.id)).map((r) => r.experience_id));
    const items = (await ctx.db.all('SELECT * FROM experiences WHERE provider_id = ? ORDER BY updated_at DESC', p.id)).map((e) => {
      const ok = !p.manually_suspended;
      return { ...e, photo_url: photoSet.has(e.id) ? `/api/experiences/${e.id}/photo?v=${Date.now()}` : null, community_based: !!e.community_based, price_unit_label: PRICE_UNITS[e.price_unit], can_publish: ok, publish_block_reason: ok ? null : 'Perfil suspendido.' };
    });
    return { items, publishable_categories: CATEGORIES.map((c) => ({ ...c, ok: !p.manually_suspended })) };
  });

  router.post('/api/provider/me/experiences', async (ctx) => {
    const u = requireRole(ctx, 'provider');
    const p = await getOwnProvider(ctx);
    if (!p) throw badRequest('Primero crea tu perfil de prestador.');
    const b = validate(await readJson(ctx.req), EXPERIENCE_SCHEMA);
    const id = Number((await ctx.db.run(`INSERT INTO experiences (provider_id, ${FIELDS.join(',')}, is_demo) VALUES (?, ${FIELDS.map(() => '?').join(',')}, 0) RETURNING id`, p.id, ...FIELDS.map((k) => (typeof b[k] === 'boolean' ? (b[k] ? 1 : 0) : b[k] ?? null)))).id);
    await audit(ctx.db, u.id, 'experience.created', 'experience', id);
    return { ok: true, id };
  });

  // Oferta rápida: 3 datos y queda publicada. Lo que falta se muestra como "a confirmar con el vendedor".
  router.post('/api/provider/me/quick-offer', async (ctx) => {
    const u = requireRole(ctx, 'provider');
    const p = await getOwnProvider(ctx);
    if (!p) throw badRequest('Primero cuéntanos qué vendes.');
    if (p.manually_suspended) throw forbidden('Tu perfil está suspendido por administración.');
    const b = validate(await readJson(ctx.req), {
      title: { type: 'string', required: true, min: 3, max: 100 },
      price_amount: { type: 'int', required: true, min: 0, max: 50_000_000 },
      price_unit: { type: 'enum', enum: Object.keys(PRICE_UNITS), default: 'per_unit' },
      payment_methods: EXPERIENCE_SCHEMA.payment_methods,
      category_code: { type: 'enum', enum: CATEGORIES.map((c) => c.code) },
    });
    let category = b.category_code;
    if (!category) {
      const acts = (await ctx.db.all('SELECT activity_code FROM provider_activities WHERE provider_id = ?', p.id)).map((r) => r.activity_code);
      category = VENDOR_KINDS.find((k) => acts.includes(k.activity))?.category || 'comunitarias';
    }
    const TBC = 'A confirmar directamente con el vendedor';
    const id = (await ctx.db.run(`INSERT INTO experiences (provider_id, category_code, title, description, price_amount, price_unit, includes, excludes, extra_costs,
        duration_minutes, zone, meeting_point, cancellation_policy, community_based, payment_methods, status, published_at)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,'published',?) RETURNING id`,
    p.id, category, b.title, `${b.title}. ${TBC}.`, b.price_amount, b.price_unit, TBC, TBC, 'Consúltalo con el vendedor antes de comprar',
    60, p.zone, 'Donde esté el vendedor: confírmalo con él', 'A convenir directamente con el vendedor', p.community_based ? 1 : 0, b.payment_methods || '', now())).id;
    await audit(ctx.db, u.id, 'experience.quick_published', 'experience', id);
    await recomputeProvider(ctx.db, p.id, u.id);
    return { ok: true, id };
  });

  router.put('/api/provider/me/experiences/:id', async (ctx) => {
    const u = requireRole(ctx, 'provider');
    const { p, e } = await ownExperience(ctx, intParam(ctx.params.id));
    if (e.status === 'suspended' && e.suspended_reason?.startsWith('Suspendida por administración')) throw forbidden('Esta experiencia fue suspendida por administración.');
    const b = validate(await readJson(ctx.req), EXPERIENCE_SCHEMA);
    (await ctx.db.run(`UPDATE experiences SET ${FIELDS.map((k) => `${k}=?`).join(',')}, updated_at=? WHERE id=?`, ...FIELDS.map((k) => (typeof b[k] === 'boolean' ? (b[k] ? 1 : 0) : b[k] ?? null)), now(), e.id));
    await audit(ctx.db, u.id, 'experience.updated', 'experience', e.id);
    return { ok: true };
  });

  router.post('/api/provider/me/experiences/:id/publish', async (ctx) => {
    const u = requireRole(ctx, 'provider');
    const { p, e } = await ownExperience(ctx, intParam(ctx.params.id));
    if (e.status === 'published') return { ok: true };
    if (e.status === 'suspended' && e.suspended_reason?.startsWith('Suspendida por administración')) throw forbidden('Esta experiencia fue suspendida por administración.');
    const check = await publishCheck(ctx.db, p);
    if (!check.ok) throw conflict(`No se puede publicar: ${check.reason}`);
    await ctx.db.tx(async (t) => {
      (await t.run("UPDATE experiences SET status='published', suspended_reason=NULL, published_at=COALESCE(published_at, ?), updated_at=? WHERE id=?", now(), now(), e.id));
      await audit(t, u.id, 'experience.published', 'experience', e.id);
      await recomputeProvider(t, p.id, u.id);
    });
    return { ok: true };
  });

  router.post('/api/provider/me/experiences/:id/unpublish', async (ctx) => {
    const u = requireRole(ctx, 'provider');
    const { p, e } = await ownExperience(ctx, intParam(ctx.params.id));
    if (e.status !== 'published') throw conflict('La experiencia no está publicada.');
    await ctx.db.tx(async (t) => {
      (await t.run("UPDATE experiences SET status='draft', updated_at=? WHERE id=?", now(), e.id));
      await audit(t, u.id, 'experience.unpublished', 'experience', e.id);
      await recomputeProvider(t, p.id, u.id);
    });
    return { ok: true };
  });
}
