// vendor: registro rápido, foto, carnet con QR y verificación pública por el turista.
import crypto from 'node:crypto';
import QRCode from 'qrcode';
import { readJson, readBody, badRequest, notFound, conflict, HttpError } from '../lib/http.js';
import { validate, intParam } from '../lib/validate.js';
import { requireRole } from '../lib/auth.js';
import { audit, notify } from '../lib/audit.js';
import { now } from '../db.js';
import { ZONES, VENDOR_KINDS } from './catalog.js';
import { recomputeProvider, syncComplianceItems } from './requirements.js';
import { getOwnProvider, publicProvider } from './providers.js';
import { detectMime } from './evidence.js';

const MAX_PHOTO_BYTES = 1.5 * 1024 * 1024;
const TOKEN = /^[a-f0-9]{32}$/;

/** URL base pública para el QR: PUBLIC_BASE_URL o el host de la petición. */
export function baseUrl(ctx) {
  if (ctx.config.publicBaseUrl) return ctx.config.publicBaseUrl;
  const proto = (ctx.config.trustProxy && ctx.req.headers['x-forwarded-proto']) || (ctx.config.isProd ? 'https' : 'http');
  return `${proto}://${ctx.req.headers.host}`;
}

export function register(router) {
  // ── Registro rápido: ¿qué vendes y dónde? ──
  router.post('/api/vendor/onboard', async (ctx) => {
    const u = requireRole(ctx, 'provider');
    if (await getOwnProvider(ctx)) throw conflict('Ya tienes un perfil de vendedor.');
    const b = validate(await readJson(ctx.req), {
      kind: { type: 'enum', enum: VENDOR_KINDS.map((k) => k.code), required: true },
      zone: { type: 'enum', enum: ZONES, required: true },
      business_name: { type: 'string', min: 2, max: 80 },
    });
    const kind = VENDOR_KINDS.find((k) => k.code === b.kind);
    const id = await ctx.db.tx(async (t) => {
      const pid = Number((await t.run('INSERT INTO provider_profiles (user_id, business_name, zone) VALUES (?,?,?) RETURNING id', u.id, b.business_name || u.display_name, b.zone)).id);
      await t.run('INSERT INTO provider_activities (provider_id, activity_code) VALUES (?,?)', pid, kind.activity);
      await syncComplianceItems(t, pid);
      await audit(t, u.id, 'vendor.onboarded', 'provider_profile', pid, { kind: b.kind });
      await recomputeProvider(t, pid, u.id);
      return pid;
    });
    return { ok: true, id };
  });

  // ── Foto del carnet (pública, con consentimiento: se usa para que el turista reconozca al vendedor) ──
  router.post('/api/vendor/me/photo', async (ctx) => {
    const u = requireRole(ctx, 'provider');
    const p = await getOwnProvider(ctx);
    if (!p) throw badRequest('Primero cuéntanos qué vendes.');
    const buf = await readBody(ctx.req, MAX_PHOTO_BYTES);
    if (!buf.length) throw badRequest('La foto está vacía.');
    const mime = detectMime(buf, null);
    if (!mime.startsWith('image/')) throw new HttpError(415, 'La foto debe ser JPG o PNG.');
    await ctx.db.run(`INSERT INTO vendor_photos (provider_id, mime, data, updated_at) VALUES (?,?,?,?)
      ON CONFLICT (provider_id) DO UPDATE SET mime = EXCLUDED.mime, data = EXCLUDED.data, updated_at = EXCLUDED.updated_at`, p.id, mime, buf, now());
    await audit(ctx.db, u.id, 'vendor.photo_updated', 'provider_profile', p.id);
    await recomputeProvider(ctx.db, p.id, u.id);
    return { ok: true };
  });

  // ── Foto de una oferta (la sube su dueño; se muestra solo si la oferta está publicada) ──
  router.post('/api/provider/me/experiences/:id/photo', async (ctx) => {
    const u = requireRole(ctx, 'provider');
    const p = await getOwnProvider(ctx);
    if (!p) throw badRequest('Primero cuéntanos qué vendes.');
    const id = intParam(ctx.params.id);
    const e = await ctx.db.get('SELECT id FROM experiences WHERE id = ? AND provider_id = ?', id, p.id);
    if (!e) throw notFound();
    const buf = await readBody(ctx.req, MAX_PHOTO_BYTES);
    if (!buf.length) throw badRequest('La foto está vacía.');
    const mime = detectMime(buf, null);
    if (!mime.startsWith('image/')) throw new HttpError(415, 'La foto debe ser JPG o PNG.');
    await ctx.db.run(`INSERT INTO experience_photos (experience_id, mime, data, updated_at) VALUES (?,?,?,?)
      ON CONFLICT (experience_id) DO UPDATE SET mime = EXCLUDED.mime, data = EXCLUDED.data, updated_at = EXCLUDED.updated_at`, id, mime, buf, now());
    await audit(ctx.db, u.id, 'experience.photo_updated', 'experience', id);
    return { ok: true };
  });

  router.get('/api/experiences/:id/photo', async (ctx) => {
    const row = await ctx.db.get(`SELECT ph.mime, ph.data FROM experience_photos ph JOIN experiences e ON e.id = ph.experience_id
      JOIN provider_profiles p ON p.id = e.provider_id WHERE ph.experience_id = ? AND e.status = 'published' AND p.manually_suspended = 0`, intParam(ctx.params.id));
    if (!row) throw notFound();
    ctx.res.writeHead(200, { 'Content-Type': row.mime, 'Cache-Control': 'public, max-age=300' });
    ctx.res.end(Buffer.from(row.data));
    return ctx.HANDLED;
  });

  router.get('/api/vendors/:id/photo', async (ctx) => {
    const row = await ctx.db.get(`SELECT ph.mime, ph.data FROM vendor_photos ph JOIN provider_profiles p ON p.id = ph.provider_id
      WHERE ph.provider_id = ? AND p.manually_suspended = 0`, intParam(ctx.params.id));
    if (!row) throw notFound();
    ctx.res.writeHead(200, { 'Content-Type': row.mime, 'Cache-Control': 'public, max-age=300' });
    ctx.res.end(Buffer.from(row.data));
    return ctx.HANDLED;
  });

  // ── Carnet propio ──
  router.get('/api/vendor/me/carnet', async (ctx) => {
    requireRole(ctx, 'provider');
    const own = await getOwnProvider(ctx);
    if (!own) throw badRequest('Primero cuéntanos qué vendes.');
    const ev = await recomputeProvider(ctx.db, own.id, ctx.user.id);
    const p = ev.provider;
    return {
      carnet: {
        business_name: p.business_name, zone: p.zone, level: p.trust_level, score: p.score, since: p.level_since,
        photo_url: (await ctx.db.get('SELECT 1 AS ok FROM vendor_photos WHERE provider_id = ?', p.id)) ? `/api/vendors/${p.id}/photo?v=${Date.now()}` : null,
        url: `${baseUrl(ctx)}/v/${p.qr_token}`, qr_url: `/api/verify/${p.qr_token}/qr.svg`, suspended: !!p.manually_suspended,
        is_demo: !!p.is_demo,
      },
      trust: ev.trust,
    };
  });

  // Si pierdes el carnet: el QR anterior deja de funcionar
  router.post('/api/vendor/me/carnet/rotate', async (ctx) => {
    const u = requireRole(ctx, 'provider');
    const p = await getOwnProvider(ctx);
    if (!p) throw badRequest('Primero cuéntanos qué vendes.');
    await ctx.db.run('UPDATE provider_profiles SET qr_token = ? WHERE id = ?', crypto.randomBytes(16).toString('hex'), p.id);
    await audit(ctx.db, u.id, 'vendor.carnet_rotated', 'provider_profile', p.id);
    return { ok: true };
  });

  // ── Verificación pública (lo que ve el turista al escanear el QR; sin login) ──
  router.get('/api/verify/:token', async (ctx) => {
    if (!TOKEN.test(ctx.params.token)) throw notFound('Carnet no válido.');
    const p = await ctx.db.get('SELECT * FROM provider_profiles WHERE qr_token = ?', ctx.params.token);
    if (!p) throw notFound('Carnet no válido.');
    await ctx.track('carnet_scan', { provider_id: p.id, zone: p.zone });
    if (p.manually_suspended) return { valid: false, business_name: p.business_name, message: 'Este carnet está suspendido.' };
    return { valid: true, vendor: await publicProvider(ctx.db, p), checked_at: now() };
  });

  router.get('/api/verify/:token/qr.svg', async (ctx) => {
    if (!TOKEN.test(ctx.params.token) || !(await ctx.db.get('SELECT 1 AS ok FROM provider_profiles WHERE qr_token = ?', ctx.params.token))) throw notFound();
    const svg = await QRCode.toString(`${baseUrl(ctx)}/v/${ctx.params.token}`, { type: 'svg', margin: 1, errorCorrectionLevel: 'M' });
    ctx.res.writeHead(200, { 'Content-Type': 'image/svg+xml', 'Cache-Control': 'no-store' });
    ctx.res.end(svg);
    return ctx.HANDLED;
  });

  router.post('/api/verify/:token/report', async (ctx) => {
    const lim = ctx.rateLimit(`vreport:${ctx.ip}`, 5, 60 * 60_000);
    if (!lim.allowed) throw new HttpError(429, 'Demasiados reportes. Intenta más tarde.');
    if (!TOKEN.test(ctx.params.token)) throw notFound('Carnet no válido.');
    const p = await ctx.db.get('SELECT id, business_name FROM provider_profiles WHERE qr_token = ?', ctx.params.token);
    if (!p) throw notFound('Carnet no válido.');
    const { reason } = validate(await readJson(ctx.req), { reason: { type: 'string', required: true, min: 5, max: 500 } });
    const id = (await ctx.db.run('INSERT INTO vendor_reports (provider_id, reason) VALUES (?,?) RETURNING id', p.id, reason)).id;
    for (const m of await ctx.db.all("SELECT user_id FROM user_roles WHERE role = 'moderator'")) await notify(ctx.db, m.user_id, `Nuevo reporte sobre un vendedor: ${p.business_name}`, '#/moderacion');
    await audit(ctx.db, null, 'vendor.reported', 'vendor_report', id);
    return { ok: true };
  });

  // ── Moderación de reportes de vendedores ──
  router.get('/api/moderation/vendor-reports', async (ctx) => {
    requireRole(ctx, 'moderator');
    return { items: await ctx.db.all(`SELECT vr.id, vr.reason, vr.status, vr.resolution, vr.created_at, p.id AS provider_id, p.business_name, p.trust_level, p.manually_suspended
      FROM vendor_reports vr JOIN provider_profiles p ON p.id = vr.provider_id ORDER BY vr.status = 'open' DESC, vr.id DESC LIMIT 100`) };
  });

  router.post('/api/moderation/vendor-reports/:id', async (ctx) => {
    const u = requireRole(ctx, 'moderator');
    const rep = await ctx.db.get("SELECT * FROM vendor_reports WHERE id = ? AND status = 'open'", intParam(ctx.params.id));
    if (!rep) throw notFound('Reporte no encontrado o ya resuelto.');
    const b = validate(await readJson(ctx.req), { resolution: { type: 'string', required: true, min: 5, max: 500 } });
    await ctx.db.run("UPDATE vendor_reports SET status = 'resolved', resolution = ?, resolved_by = ? WHERE id = ?", b.resolution, u.id, rep.id);
    await audit(ctx.db, u.id, 'vendor.report_resolved', 'vendor_report', rep.id);
    return { ok: true };
  });
}
