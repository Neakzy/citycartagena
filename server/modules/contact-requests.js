// contact-requests + reviews + moderación.
// Una solicitud NO es una reserva confirmada ni un pago. El acuerdo comercial ocurre fuera de la plataforma.
import { readJson, notFound, badRequest, forbidden, conflict, HttpError } from '../lib/http.js';
import { validate, intParam } from '../lib/validate.js';
import { requireRole, requireUser } from '../lib/auth.js';
import { audit, notify } from '../lib/audit.js';
import { now } from '../db.js';
import { recomputeProvider } from './requirements.js';

export const REQUEST_STATUS_LABELS = {
  sent: 'Solicitud enviada (sin confirmar)',
  responded: 'El prestador respondió',
  accepted: 'Aceptada por el prestador — coordinen directamente condiciones y pago',
  rejected: 'No disponible / rechazada',
  cancelled: 'Cancelada',
  closed: 'Cerrada — experiencia realizada confirmada por ambas partes',
};
export const REQUEST_DISCLAIMER = 'Esto es una solicitud de información o reserva NO pagada. No es una reserva confirmada ni una compra. El precio y el pago se acuerdan directamente con el prestador, fuera de la plataforma.';

const CREATE_SCHEMA = {
  preferred_date: { type: 'string', pattern: /^\d{4}-\d{2}-\d{2}$/, patternMessage: 'Fecha AAAA-MM-DD.' },
  group_size: { type: 'int', required: true, min: 1, max: 50 },
  message: { type: 'string', required: true, min: 5, max: 1000 },
};

/** Usado por el formulario y por el asistente (este último solo tras confirmación explícita). */
export async function createContactRequest(db, { touristId, experienceId, input, via = 'form' }) {
  const b = validate(input, CREATE_SCHEMA);
  if (b.preferred_date && new Date(`${b.preferred_date}T23:59:59`) < new Date()) throw badRequest('La fecha preferida no puede estar en el pasado.');
  const e = (await db.get(`SELECT e.id, e.title, e.zone, e.provider_id, p.user_id AS owner, p.manually_suspended AS msusp FROM experiences e
    JOIN provider_profiles p ON p.id = e.provider_id WHERE e.id = ? AND e.status = 'published'`, experienceId));
  if (!e || e.msusp) throw notFound('La experiencia no está disponible.');
  if (e.owner === touristId) throw forbidden('No puedes enviarte una solicitud a ti mismo.');
  const dup = (await db.get("SELECT id FROM contact_requests WHERE tourist_id = ? AND experience_id = ? AND status IN ('sent','responded')", touristId, e.id));
  if (dup) throw conflict('Ya tienes una solicitud abierta para esta experiencia.');
  return await db.tx(async (t) => {
    const id = Number((await t.run(`INSERT INTO contact_requests (experience_id, provider_id, tourist_id, preferred_date, group_size, message, created_via) VALUES (?,?,?,?,?,?,?) RETURNING id`, e.id, e.provider_id, touristId, b.preferred_date ?? null, b.group_size, b.message, via)).id);
    (await t.run('INSERT INTO contact_request_events (request_id, actor_id, event, to_status, message) VALUES (?,?,?,?,?)', id, touristId, 'created', 'sent', b.message));
    (await t.run("INSERT INTO analytics_events (event, experience_id, provider_id, zone) VALUES ('contact_request',?,?,?)", e.id, e.provider_id, e.zone));
    await notify(t, e.owner, `Nueva solicitud de contacto para "${e.title}".`, `#/solicitud/${id}`);
    await audit(t, touristId, 'contact_request.created', 'contact_request', id, { via });
    return { id, status: 'sent', status_label: REQUEST_STATUS_LABELS.sent, disclaimer: REQUEST_DISCLAIMER };
  });
}

async function loadRequest(ctx, id) {
  const r = (await ctx.db.get(`SELECT cr.*, e.title AS experience_title, p.business_name, p.user_id AS provider_user_id, p.public_whatsapp, u.display_name AS tourist_name
    FROM contact_requests cr JOIN experiences e ON e.id = cr.experience_id JOIN provider_profiles p ON p.id = cr.provider_id JOIN users u ON u.id = cr.tourist_id
    WHERE cr.id = ?`, id));
  if (!r) throw notFound('Solicitud no encontrada.');
  const u = requireUser(ctx);
  const side = r.tourist_id === u.id ? 'tourist' : r.provider_user_id === u.id ? 'provider' : null;
  if (!side) throw notFound('Solicitud no encontrada.'); // no revelar existencia
  return { r, side };
}

async function view(ctx, r, side) {
  const events = (await ctx.db.all(`SELECT ev.event, ev.from_status, ev.to_status, ev.message, ev.created_at, CASE WHEN ev.actor_id = ? THEN 'tourist' ELSE 'provider' END AS actor
    FROM contact_request_events ev WHERE ev.request_id = ? ORDER BY ev.id`, r.tourist_id, r.id));
  const review = (await ctx.db.get('SELECT id, rating, comment, status, provider_response FROM reviews WHERE contact_request_id = ?', r.id)) || null;
  return {
    id: r.id, side, experience_id: r.experience_id, experience_title: r.experience_title, business_name: r.business_name, tourist_name: r.tourist_name,
    preferred_date: r.preferred_date, group_size: r.group_size, message: r.message, status: r.status, status_label: REQUEST_STATUS_LABELS[r.status],
    provider_marked_done: !!r.provider_marked_done, tourist_confirmed_done: !!r.tourist_confirmed_done, created_via: r.created_via,
    created_at: r.created_at, updated_at: r.updated_at,
    // El WhatsApp solo se comparte al turista si el prestador lo publicó y la solicitud fue aceptada
    provider_whatsapp: side === 'tourist' && r.status === 'accepted' ? r.public_whatsapp : null,
    can_review: side === 'tourist' && r.status === 'closed' && !review,
    review, events, disclaimer: REQUEST_DISCLAIMER,
  };
}

const TRANSITIONS = {
  provider: {
    reply: { from: ['sent', 'responded', 'accepted'], to: (s) => (s === 'sent' ? 'responded' : s), needsMessage: true },
    accept: { from: ['sent', 'responded'], to: () => 'accepted' },
    reject: { from: ['sent', 'responded'], to: () => 'rejected', needsMessage: true },
    mark_done: { from: ['accepted'], to: () => 'accepted' },
  },
  tourist: {
    reply: { from: ['sent', 'responded', 'accepted'], to: (s) => s, needsMessage: true },
    cancel: { from: ['sent', 'responded', 'accepted'], to: () => 'cancelled' },
    confirm_done: { from: ['accepted'], to: () => 'closed' },
  },
};

export function register(router) {
  router.post('/api/experiences/:id/requests', async (ctx) => {
    const u = requireRole(ctx, 'tourist');
    const lim = ctx.rateLimit(`contact:${u.id}`, 10, 60 * 60_000);
    if (!lim.allowed) throw new HttpError(429, 'Has enviado muchas solicitudes. Intenta más tarde.');
    const input = await readJson(ctx.req);
    if (input.accept_contact_policy !== true) throw badRequest('Debes aceptar que compartiremos tu nombre y mensaje con el prestador.', { accept_contact_policy: 'Obligatorio.' });
    (await ctx.db.run("INSERT INTO consents (user_id, purpose, policy_version, granted) VALUES (?, 'contact_requests', ?, 1)", u.id, ctx.config.policyVersion));
    return { ok: true, request: await createContactRequest(ctx.db, { touristId: u.id, experienceId: intParam(ctx.params.id), input }) };
  });

  router.get('/api/me/requests', async (ctx) => {
    const u = requireUser(ctx);
    return { items: (await ctx.db.all(`SELECT cr.id, cr.status, cr.created_at, cr.updated_at, e.title AS experience_title, p.business_name FROM contact_requests cr
      JOIN experiences e ON e.id = cr.experience_id JOIN provider_profiles p ON p.id = cr.provider_id WHERE cr.tourist_id = ? ORDER BY cr.updated_at DESC`, u.id))
      .map((r) => ({ ...r, status_label: REQUEST_STATUS_LABELS[r.status] })) };
  });

  router.get('/api/provider/me/requests', async (ctx) => {
    const u = requireRole(ctx, 'provider');
    return { items: (await ctx.db.all(`SELECT cr.id, cr.status, cr.group_size, cr.preferred_date, cr.created_at, cr.updated_at, e.title AS experience_title, us.display_name AS tourist_name
      FROM contact_requests cr JOIN experiences e ON e.id = cr.experience_id JOIN provider_profiles p ON p.id = cr.provider_id JOIN users us ON us.id = cr.tourist_id
      WHERE p.user_id = ? ORDER BY cr.status = 'sent' DESC, cr.updated_at DESC`, u.id)).map((r) => ({ ...r, status_label: REQUEST_STATUS_LABELS[r.status] })) };
  });

  router.get('/api/requests/:id', async (ctx) => {
    const { r, side } = await loadRequest(ctx, intParam(ctx.params.id));
    return { request: await view(ctx, r, side) };
  });

  router.post('/api/requests/:id/action', async (ctx) => {
    const { r, side } = await loadRequest(ctx, intParam(ctx.params.id));
    const b = validate(await readJson(ctx.req), {
      action: { type: 'enum', enum: ['reply', 'accept', 'reject', 'mark_done', 'cancel', 'confirm_done'], required: true },
      message: { type: 'string', max: 1000, default: '' },
    });
    const t = TRANSITIONS[side][b.action];
    if (!t) throw forbidden('Esta acción no corresponde a tu rol en la solicitud.');
    if (!t.from.includes(r.status)) throw conflict('La solicitud no está en un estado que permita esta acción.');
    if (t.needsMessage && b.message.length < 2) throw badRequest('Escribe un mensaje.', { message: 'Obligatorio.' });
    if (b.action === 'confirm_done' && !r.provider_marked_done) throw conflict('El prestador aún no ha marcado la experiencia como realizada.');
    const to = t.to(r.status);
    await ctx.db.tx(async (t) => {
      const sets = ['status = ?', 'updated_at = ?'];
      const vals = [to, now()];
      if (b.action === 'mark_done') sets.push('provider_marked_done = 1');
      if (b.action === 'confirm_done') sets.push('tourist_confirmed_done = 1');
      (await t.run(`UPDATE contact_requests SET ${sets.join(', ')} WHERE id = ?`, ...vals, r.id));
      (await t.run('INSERT INTO contact_request_events (request_id, actor_id, event, from_status, to_status, message) VALUES (?,?,?,?,?,?)', r.id, ctx.user.id, b.action, r.status, to, b.message || null));
      const other = side === 'tourist' ? r.provider_user_id : r.tourist_id;
      await notify(t, other, `Actualización en la solicitud "${r.experience_title}": ${REQUEST_STATUS_LABELS[to]}`, `#/solicitud/${r.id}`);
      await audit(t, ctx.user.id, `contact_request.${b.action}`, 'contact_request', r.id, { from: r.status, to });
      await recomputeProvider(t, r.provider_id, ctx.user.id);
    });
    return { ok: true, request: await view(ctx, (await loadRequest(ctx, r.id)).r, side) };
  });

  // ── Reseñas: solo tras interacción confirmada por ambas partes ──
  router.post('/api/requests/:id/review', async (ctx) => {
    const { r, side } = await loadRequest(ctx, intParam(ctx.params.id));
    if (side !== 'tourist') throw forbidden('Solo el turista de la solicitud puede reseñar.');
    if (r.status !== 'closed' || !r.provider_marked_done || !r.tourist_confirmed_done) {
      throw conflict('Solo puedes reseñar cuando el prestador marcó la experiencia como realizada y tú lo confirmaste.');
    }
    if ((await ctx.db.get('SELECT 1 FROM reviews WHERE contact_request_id = ?', r.id))) throw conflict('Ya reseñaste esta experiencia.');
    const b = validate(await readJson(ctx.req), {
      rating: { type: 'int', required: true, min: 1, max: 5 },
      comment: { type: 'string', required: true, min: 10, max: 1000 },
    });
    const id = Number((await ctx.db.run(`INSERT INTO reviews (experience_id, provider_id, tourist_id, contact_request_id, rating, comment, verification) VALUES (?,?,?,?,?,?,'interaction_confirmed_by_both') RETURNING id`, r.experience_id, r.provider_id, r.tourist_id, r.id, b.rating, b.comment)).id);
    await notify(ctx.db, r.provider_user_id, `Recibiste una reseña para "${r.experience_title}".`, '#/prestador/resenas');
    await audit(ctx.db, ctx.user.id, 'review.created', 'review', id, { rating: b.rating });
    await recomputeProvider(ctx.db, r.provider_id, ctx.user.id);
    return { ok: true, id };
  });

  router.get('/api/provider/me/reviews', async (ctx) => {
    const u = requireRole(ctx, 'provider');
    return { items: (await ctx.db.all(`SELECT r.id, r.rating, r.comment, r.status, r.provider_response, r.created_at, e.title AS experience_title, us.display_name AS author
      FROM reviews r JOIN experiences e ON e.id = r.experience_id JOIN provider_profiles p ON p.id = r.provider_id JOIN users us ON us.id = r.tourist_id
      WHERE p.user_id = ? ORDER BY r.id DESC`, u.id)) };
  });

  router.post('/api/reviews/:id/response', async (ctx) => {
    const u = requireRole(ctx, 'provider');
    const rv = (await ctx.db.get('SELECT r.id, p.user_id FROM reviews r JOIN provider_profiles p ON p.id = r.provider_id WHERE r.id = ?', intParam(ctx.params.id)));
    if (!rv || rv.user_id !== u.id) throw notFound();
    const { response } = validate(await readJson(ctx.req), { response: { type: 'string', required: true, min: 5, max: 800 } });
    (await ctx.db.run('UPDATE reviews SET provider_response = ?, provider_response_at = ? WHERE id = ?', response, now(), rv.id));
    await audit(ctx.db, u.id, 'review.responded', 'review', rv.id);
    return { ok: true };
  });

  router.post('/api/reviews/:id/report', async (ctx) => {
    const u = requireUser(ctx);
    const lim = ctx.rateLimit(`report:${u.id}`, 10, 60 * 60_000);
    if (!lim.allowed) throw new HttpError(429, 'Demasiados reportes. Intenta más tarde.');
    const rv = (await ctx.db.get("SELECT id, tourist_id FROM reviews WHERE id = ? AND status = 'visible'", intParam(ctx.params.id)));
    if (!rv) throw notFound();
    if (rv.tourist_id === u.id) throw badRequest('No puedes reportar tu propia reseña.');
    const { reason } = validate(await readJson(ctx.req), { reason: { type: 'string', required: true, min: 5, max: 500 } });
    try {
      (await ctx.db.run('INSERT INTO review_reports (review_id, reporter_id, reason) VALUES (?,?,?)', rv.id, u.id, reason));
    } catch { throw conflict('Ya reportaste esta reseña.'); }
    for (const m of (await ctx.db.all("SELECT user_id FROM user_roles WHERE role = 'moderator'"))) await notify(ctx.db, m.user_id, 'Nueva reseña reportada.', '#/moderacion');
    await audit(ctx.db, u.id, 'review.reported', 'review', rv.id);
    return { ok: true };
  });

  router.get('/api/moderation/reports', async (ctx) => {
    requireRole(ctx, 'moderator');
    return { items: (await ctx.db.all(`SELECT rr.id, rr.reason, rr.status, rr.resolution, rr.created_at, r.id AS review_id, r.rating, r.comment, r.status AS review_status, e.title AS experience_title
      FROM review_reports rr JOIN reviews r ON r.id = rr.review_id JOIN experiences e ON e.id = r.experience_id ORDER BY rr.status = 'open' DESC, rr.id DESC`)) };
  });

  router.post('/api/moderation/reports/:id', async (ctx) => {
    const u = requireRole(ctx, 'moderator');
    const rep = (await ctx.db.get("SELECT * FROM review_reports WHERE id = ? AND status = 'open'", intParam(ctx.params.id)));
    if (!rep) throw notFound('Reporte no encontrado o ya resuelto.');
    const b = validate(await readJson(ctx.req), {
      action: { type: 'enum', enum: ['hide', 'keep'], required: true },
      resolution: { type: 'string', required: true, min: 5, max: 500 },
    });
    await ctx.db.tx(async (t) => {
      if (b.action === 'hide') (await t.run("UPDATE reviews SET status = 'hidden', moderation_reason = ? WHERE id = ?", b.resolution, rep.review_id));
      (await t.run("UPDATE review_reports SET status = 'resolved', resolution = ?, resolved_by = ? WHERE review_id = ? AND status = 'open'", b.resolution, u.id, rep.review_id));
      await audit(t, u.id, `review.moderation_${b.action}`, 'review', rep.review_id, { report: rep.id });
      const rv = await t.get('SELECT provider_id FROM reviews WHERE id = ?', rep.review_id);
      await recomputeProvider(t, rv.provider_id, u.id);
    });
    return { ok: true };
  });
}
