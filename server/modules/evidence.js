// evidence + compliance review: carga privada de evidencias, revisión humana trazable y URLs firmadas temporales.
import path from 'node:path';
import { readBody, readJson, badRequest, forbidden, notFound, conflict, HttpError } from '../lib/http.js';
import { validate, intParam } from '../lib/validate.js';
import { requireRole, requireUser, hasRole } from '../lib/auth.js';
import { audit, notify } from '../lib/audit.js';
import { sha256, signValue, safeEqual } from '../lib/security.js';
import { now } from '../db.js';
import { currentRules, recomputeProvider, defaultExpiry } from './requirements.js';
import { getOwnProvider } from './providers.js';

const SIGNED_URL_TTL_MS = 5 * 60_000;
const ALLOWED = [
  { mime: 'application/pdf', test: (b) => b.subarray(0, 5).toString('latin1') === '%PDF-' },
  { mime: 'image/png', test: (b) => b.length > 8 && b.readUInt32BE(0) === 0x89504e47 },
  { mime: 'image/jpeg', test: (b) => b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
];

/** Valida tipo real por firma binaria (no por extensión ni por lo que diga el cliente). */
export function detectMime(buf, declared) {
  const match = ALLOWED.find((a) => a.test(buf));
  if (!match) throw new HttpError(415, 'Tipo de archivo no permitido. Usa PDF, PNG o JPG.');
  if (declared && declared !== match.mime) throw new HttpError(415, 'El tipo de archivo no coincide con su contenido.');
  return match.mime;
}

function sanitizeName(name) {
  const base = path.basename(String(name || 'evidencia')).replace(/[^\p{L}\p{N}._ -]/gu, '_').slice(0, 100);
  return base || 'evidencia';
}

async function loadOwnItem(ctx, itemId) {
  const p = await getOwnProvider(ctx);
  if (!p) throw badRequest('Primero crea tu perfil de prestador.');
  const item = (await ctx.db.get('SELECT * FROM provider_compliance_items WHERE id = ?', itemId));
  if (!item || item.provider_id !== p.id) throw notFound('Requisito no encontrado.');
  const rule = (await currentRules(ctx.db)).find((r) => r.rule_id === item.rule_id);
  if (!rule) throw notFound('Regla inactiva.');
  if (item.status === 'approved') throw conflict('Este requisito ya está aprobado.');
  if (item.status === 'submitted') throw conflict('Ya enviaste una evidencia que está en revisión.');
  return { p, item, rule };
}

async function storeEvidence(ctx, { p, item }, fields) {
  return await ctx.db.tx(async (t) => {
    const version = ((await t.get('SELECT MAX(version) v FROM evidence_files WHERE compliance_item_id = ?', item.id)).v || 0) + 1;
    const id = Number((await t.run(`INSERT INTO evidence_files (compliance_item_id, provider_id, kind, original_name, mime, size_bytes, sha256, declaration_text, version, uploaded_by)
      VALUES (?,?,?,?,?,?,?,?,?,?) RETURNING id`, item.id, p.id, fields.kind, fields.original_name ?? null, fields.mime ?? null,
      fields.size_bytes ?? null, fields.sha256 ?? null, fields.declaration_text ?? null, version, ctx.user.id)).id);
    // El contenido va a una tabla separada, sin acceso público (RLS + permisos revocados en Supabase)
    if (fields.data) await t.run('INSERT INTO evidence_blobs (evidence_id, data) VALUES (?, ?)', id, fields.data);
    (await t.run("UPDATE provider_compliance_items SET status='submitted', updated_at=? WHERE id=?", now(), item.id));
    await audit(t, ctx.user.id, 'evidence.submitted', 'evidence_file', id, { item: item.id, kind: fields.kind, version });
    for (const r of (await t.all("SELECT user_id FROM user_roles WHERE role = 'document_reviewer'"))) {
      if (r.user_id !== p.user_id) await notify(t, r.user_id, `Nueva evidencia por revisar: ${p.business_name}`, '#/revision');
    }
    await recomputeProvider(t, p.id, ctx.user.id);
    return { id, version };
  });
}

export function register(router) {
  // Subida binaria directa (cuerpo = archivo). Encabezados: Content-Type y X-Filename.
  router.post('/api/provider/me/items/:itemId/evidence', async (ctx) => {
    requireRole(ctx, 'provider');
    const r = ctx.rateLimit(`upload:${ctx.user.id}`, 20, 10 * 60_000);
    if (!r.allowed) throw new HttpError(429, 'Demasiadas subidas. Espera unos minutos.');
    const loaded = await loadOwnItem(ctx, intParam(ctx.params.itemId));
    if (loaded.rule.evidence_type !== 'file') throw badRequest('Este requisito no se cumple con un archivo.');
    const buf = await readBody(ctx.req, ctx.config.maxUploadBytes);
    if (!buf.length) throw badRequest('El archivo está vacío.');
    const mime = detectMime(buf, (ctx.req.headers['content-type'] || '').split(';')[0].trim() || null);
    let name;
    try { name = decodeURIComponent(ctx.req.headers['x-filename'] || ''); } catch { name = ''; }
    const result = await storeEvidence(ctx, loaded, { kind: 'file', original_name: sanitizeName(name), data: buf, mime, size_bytes: buf.length, sha256: sha256(buf) });
    return { ok: true, ...result };
  });

  router.post('/api/provider/me/items/:itemId/declaration', async (ctx) => {
    requireRole(ctx, 'provider');
    const loaded = await loadOwnItem(ctx, intParam(ctx.params.itemId));
    if (loaded.rule.evidence_type !== 'declaration') throw badRequest('Este requisito requiere un archivo.');
    const body = validate(await readJson(ctx.req), { accept: { type: 'bool', required: true }, detail: { type: 'string', max: 1000, default: '' } });
    if (!body.accept) throw badRequest('Debes aceptar la declaración.');
    const text = `Declaro: ${loaded.rule.description}${body.detail ? ` — Detalle: ${body.detail}` : ''}`;
    return { ok: true, ...storeEvidence(ctx, loaded, { kind: 'declaration', declaration_text: text }) };
  });

  // ── Revisión documental (solo document_reviewer) ──
  router.get('/api/review/queue', async (ctx) => {
    requireRole(ctx, 'document_reviewer');
    const items = (await ctx.db.all(`SELECT i.id, i.status, i.updated_at, p.id AS provider_id, p.business_name, p.zone, p.is_demo, p.user_id AS owner_id,
        r.code, rv.name AS rule_name, rv.classification
      FROM provider_compliance_items i
      JOIN provider_profiles p ON p.id = i.provider_id
      JOIN requirement_rules r ON r.id = i.rule_id
      JOIN requirement_rule_versions rv ON rv.rule_id = r.id AND rv.version = r.current_version
      WHERE i.status IN ('submitted','review_required') ORDER BY i.updated_at ASC`));
    return { items: items.map(({ owner_id, ...it }) => ({ ...it, own_profile: owner_id === ctx.user.id })) };
  });

  router.get('/api/review/items/:itemId', async (ctx) => {
    requireRole(ctx, 'document_reviewer');
    const item = (await ctx.db.get('SELECT * FROM provider_compliance_items WHERE id = ?', intParam(ctx.params.itemId)));
    if (!item) throw notFound();
    const p = (await ctx.db.get('SELECT id, business_name, zone, user_id, is_demo FROM provider_profiles WHERE id = ?', item.provider_id));
    const rule = (await currentRules(ctx.db)).find((r) => r.rule_id === item.rule_id);
    const evidence = (await ctx.db.all('SELECT id, kind, original_name, mime, size_bytes, declaration_text, version, created_at FROM evidence_files WHERE compliance_item_id = ? ORDER BY version DESC', item.id));
    const reviews = (await ctx.db.all(`SELECT er.decision, er.reason, er.rule_version, er.created_at, u.display_name AS reviewer FROM evidence_reviews er
      JOIN users u ON u.id = er.reviewer_id WHERE er.compliance_item_id = ? ORDER BY er.id DESC`, item.id));
    const hasPhoto = !!(await ctx.db.get('SELECT 1 AS ok FROM vendor_photos WHERE provider_id = ?', p.id));
    return { item, provider: { id: p.id, business_name: p.business_name, zone: p.zone, is_demo: !!p.is_demo, photo_url: hasPhoto ? `/api/vendors/${p.id}/photo` : null }, own_profile: p.user_id === ctx.user.id, rule, evidence, reviews };
  });

  // URL temporal firmada para ver un archivo; se audita cada emisión.
  router.post('/api/evidence/:id/signed-url', async (ctx) => {
    const u = requireUser(ctx);
    const ev = (await ctx.db.get('SELECT e.id, e.kind, p.user_id AS owner FROM evidence_files e JOIN provider_profiles p ON p.id = e.provider_id WHERE e.id = ?', intParam(ctx.params.id)));
    if (!ev) throw notFound();
    if (!(hasRole(ctx, 'document_reviewer') || (hasRole(ctx, 'provider') && ev.owner === u.id))) throw forbidden();
    if (ev.kind !== 'file') throw badRequest('Esta evidencia es una declaración, no un archivo.');
    const exp = Date.now() + SIGNED_URL_TTL_MS;
    const payload = `${ev.id}.${exp}.${u.id}`;
    await audit(ctx.db, u.id, 'evidence.url_issued', 'evidence_file', ev.id);
    return { url: `/api/files/${Buffer.from(payload).toString('base64url')}.${signValue(ctx.config.signingSecret, payload)}`, expires_at: new Date(exp).toISOString() };
  });

  router.get('/api/files/:token', async (ctx) => {
    const u = requireUser(ctx);
    const [enc, sig] = String(ctx.params.token).split('.');
    let payload;
    try { payload = Buffer.from(enc || '', 'base64url').toString('utf8'); } catch { payload = ''; }
    if (!sig || !safeEqual(sig, signValue(ctx.config.signingSecret, payload))) throw forbidden('Enlace inválido.');
    const [id, exp, uid] = payload.split('.').map(Number);
    if (Date.now() > exp) throw new HttpError(410, 'El enlace expiró. Genera uno nuevo.');
    if (uid !== u.id) throw forbidden('Este enlace fue emitido para otra persona.');
    const ev = (await ctx.db.get('SELECT e.*, p.user_id AS owner FROM evidence_files e JOIN provider_profiles p ON p.id = e.provider_id WHERE e.id = ?', id));
    if (!ev || ev.kind !== 'file') throw notFound();
    if (!(hasRole(ctx, 'document_reviewer') || ev.owner === u.id)) throw forbidden();
    const blob = await ctx.db.get('SELECT data FROM evidence_blobs WHERE evidence_id = ?', ev.id);
    if (!blob) throw notFound('Archivo no disponible.');
    await audit(ctx.db, u.id, 'evidence.accessed', 'evidence_file', ev.id);
    ctx.res.writeHead(200, {
      'Content-Type': ev.mime,
      'Content-Disposition': `inline; filename="evidencia-${ev.id}${ev.mime === 'application/pdf' ? '.pdf' : ev.mime === 'image/png' ? '.png' : '.jpg'}"`,
      'Cache-Control': 'no-store, private',
      // Tipo real ya validado por firma binaria + nosniff: no puede interpretarse como HTML.
      'Content-Security-Policy': "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; object-src 'self'",
      'X-Robots-Tag': 'noindex',
    });
    ctx.res.end(Buffer.from(blob.data));
    return ctx.HANDLED;
  });

  router.post('/api/review/items/:itemId', async (ctx) => {
    const u = requireRole(ctx, 'document_reviewer');
    const body = validate(await readJson(ctx.req), {
      decision: { type: 'enum', enum: ['approved', 'rejected', 'corrections_required'], required: true },
      reason: { type: 'string', required: true, min: 5, max: 1000 },
      expires_at: { type: 'string', pattern: /^\d{4}-\d{2}-\d{2}$/, patternMessage: 'Fecha AAAA-MM-DD.' },
    });
    const item = (await ctx.db.get('SELECT * FROM provider_compliance_items WHERE id = ?', intParam(ctx.params.itemId)));
    if (!item) throw notFound();
    const p = (await ctx.db.get('SELECT id, user_id, business_name FROM provider_profiles WHERE id = ?', item.provider_id));
    if (p.user_id === u.id) throw forbidden('No puedes revisar las evidencias de tu propio perfil.');
    if (!['submitted', 'review_required'].includes(item.status)) throw conflict('Este requisito no está pendiente de revisión.');
    const ev = (await ctx.db.get('SELECT id FROM evidence_files WHERE compliance_item_id = ? ORDER BY version DESC LIMIT 1', item.id));
    if (!ev) throw conflict('No hay evidencia para revisar.');
    const rule = (await currentRules(ctx.db)).find((r) => r.rule_id === item.rule_id);
    let expires = null;
    if (body.decision === 'approved') {
      if (body.expires_at) {
        if (new Date(body.expires_at) <= new Date()) throw badRequest('La fecha de vencimiento debe ser futura.');
        expires = new Date(`${body.expires_at}T23:59:59Z`).toISOString();
      } else {
        expires = defaultExpiry(rule);
      }
    }
    await ctx.db.tx(async (t) => {
      (await t.run('INSERT INTO evidence_reviews (evidence_id, compliance_item_id, rule_version, reviewer_id, decision, reason) VALUES (?,?,?,?,?,?)', ev.id, item.id, rule.version, u.id, body.decision, body.reason));
      (await t.run('UPDATE provider_compliance_items SET status=?, expires_at=?, last_reason=?, rule_version=?, updated_at=? WHERE id=?', body.decision, expires, body.reason, rule.version, now(), item.id));
      await audit(t, u.id, 'evidence.reviewed', 'provider_compliance_item', item.id, { decision: body.decision, rule: rule.code, rule_version: rule.version });
      const label = { approved: 'aprobada', rejected: 'rechazada', corrections_required: 'requiere correcciones' }[body.decision];
      await notify(t, p.user_id, `Tu evidencia "${rule.name}" fue ${label}. ${body.decision === 'approved' ? '' : 'Motivo: ' + body.reason}`.trim(), '#/prestador/ruta');
      // Privacidad: la imagen del documento de identidad se borra apenas se revisa; solo queda el resultado
      if (rule.code === 'GEN-IDENT' && body.decision !== 'corrections_required') {
        await t.run('DELETE FROM evidence_blobs WHERE evidence_id IN (SELECT id FROM evidence_files WHERE compliance_item_id = ?)', item.id);
        await audit(t, u.id, 'evidence.id_image_deleted_after_review', 'provider_compliance_item', item.id);
      }
      await recomputeProvider(t, p.id, u.id);
    });
    return { ok: true };
  });
}
