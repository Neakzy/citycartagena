// auth + users: registro, sesión, cambio de modo turista/prestador, consentimientos, derechos del titular.
import { badRequest, HttpError, readJson } from '../lib/http.js';
import { validate } from '../lib/validate.js';
import crypto from 'node:crypto';
import { hashPassword, verifyPassword, sha256, safeEqual } from '../lib/security.js';
import { createSession, destroySession, requireUser } from '../lib/auth.js';
import { audit, log } from '../lib/audit.js';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Celular colombiano (10 dígitos que empiezan por 3, con o sin 57) o número internacional de 8–15 dígitos. */
/** Envía el código por SMS con Inalambria Express (API REST, token Bearer). Proveedor colombiano. */
async function sendInalambria({ key }, phone, code) {
  const res = await fetch('https://api.inalambria.express/v1/messages/send', {
    method: 'POST', signal: AbortSignal.timeout(15_000),
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ content: `CartagenaConecta: tu código es ${code}. Vence en 10 minutos. No lo compartas.`, recipients: [`+${phone}`], async: false }),
  });
  if (!res.ok) throw new Error(`inalambria ${res.status}: ${(await res.text().catch(() => '')).slice(0, 200)}`);
  const j = await res.json().catch(() => ({}));
  if (j?.ok === false || j?.status === 'rejected') throw new Error(`inalambria rechazó el mensaje (${j?.status || 'ok=false'})`);
}

/** Envía el código por SMS con ClickSend (API REST v3, autenticación básica usuario + API key). */
async function sendClickSend({ username, key, sender }, phone, code) {
  const msg = { to: `+${phone}`, body: `CartagenaConecta: tu código es ${code}. Vence en 10 minutos. No lo compartas.` };
  if (sender) msg.from = sender;
  const res = await fetch('https://rest.clicksend.com/v3/sms/send', {
    method: 'POST', body: JSON.stringify({ messages: [msg] }), signal: AbortSignal.timeout(10_000),
    headers: { Authorization: `Basic ${Buffer.from(`${username}:${key}`).toString('base64')}`, 'Content-Type': 'application/json', Accept: 'application/json' },
  });
  if (!res.ok) throw new Error(`clicksend ${res.status}: ${(await res.text().catch(() => '')).slice(0, 200)}`);
  const j = await res.json().catch(() => ({}));
  const st = j?.data?.messages?.[0]?.status;
  if (j?.response_code !== 'SUCCESS' || (st && st !== 'SUCCESS')) throw new Error(`clicksend rechazó el mensaje (${st || j?.response_code})`);
}

/** Envía el código por SMS con Infobip (API REST, sin SDK). `baseUrl` es el dominio de tu cuenta, p. ej. xxxxx.api.infobip.com. */
async function sendInfobip({ key, baseUrl, sender }, phone, code) {
  const msg = { destinations: [{ to: phone }], text: `CartagenaConecta: tu código es ${code}. Vence en 10 minutos. No lo compartas.` };
  if (sender) msg.from = sender;
  const res = await fetch(`https://${baseUrl}/sms/2/text/advanced`, {
    method: 'POST', body: JSON.stringify({ messages: [msg] }), signal: AbortSignal.timeout(10_000),
    headers: { Authorization: `App ${key}`, 'Content-Type': 'application/json', Accept: 'application/json' },
  });
  if (!res.ok) throw new Error(`infobip ${res.status}: ${(await res.text().catch(() => '')).slice(0, 200)}`);
  const group = (await res.json().catch(() => ({})))?.messages?.[0]?.status?.groupId;
  if ([2, 4, 5].includes(group)) throw new Error(`infobip rechazó el mensaje (grupo ${group})`); // 2 no entregable, 4 expirado, 5 rechazado
}

/** Envía el código por SMS o WhatsApp con Twilio (API REST, sin SDK). `from` puede ser un número o `whatsapp:+14155238886`. */
async function sendOtp({ sid, token, from }, phone, code) {
  const wa = from.startsWith('whatsapp:');
  const body = new URLSearchParams({ To: `${wa ? 'whatsapp:' : ''}+${phone}`, From: from, Body: `CartagenaConecta: tu código es ${code}. Vence en 10 minutos. No lo compartas.` });
  const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(sid)}/Messages.json`, {
    method: 'POST', body, signal: AbortSignal.timeout(10_000),
    headers: { Authorization: `Basic ${Buffer.from(`${sid}:${token}`).toString('base64')}`, 'Content-Type': 'application/x-www-form-urlencoded' },
  });
  if (!res.ok) throw new Error(`twilio ${res.status}: ${(await res.text().catch(() => '')).slice(0, 200)}`);
}

export function normalizePhone(input) {
  const d = String(input || '').replace(/\D/g, '');
  if (/^3\d{9}$/.test(d)) return `57${d}`;
  if (/^57\d{10}$/.test(d)) return d;
  if (/^[1-9]\d{7,14}$/.test(d)) return d;
  return null;
}
const otpHash = (phone, code) => sha256(`${phone}:${code}`);

function rate(ctx, name, limit, ms) {
  const r = ctx.rateLimit(`${name}:${ctx.ip}`, limit, ms);
  if (!r.allowed) throw new HttpError(429, `Demasiados intentos. Intenta de nuevo en ${r.retryAfter} s.`);
}

async function me(ctx) {
  const u = ctx.user;
  if (!u) return { user: null };
  const provider = (await ctx.db.get('SELECT id, business_name, status FROM provider_profiles WHERE user_id = ?', u.id)) || null;
  const unread = (await ctx.db.get('SELECT COUNT(*) n FROM notifications WHERE user_id = ? AND read_at IS NULL', u.id)).n;
  return {
    user: { id: u.id, email: u.email, display_name: u.display_name, roles: u.roles, is_demo: !!u.is_demo },
    mode: ctx.session.active_mode,
    csrf: ctx.session.csrf_token,
    provider,
    unread,
  };
}

export function register(router) {
  router.get('/api/auth/me', async (ctx) => await me(ctx));

  router.post('/api/auth/register', async (ctx) => {
    rate(ctx, 'register', 10, 10 * 60_000);
    const body = validate(await readJson(ctx.req), {
      email: { type: 'string', required: true, max: 120, pattern: EMAIL, patternMessage: 'Correo inválido.' },
      password: { type: 'string', required: true, min: 8, max: 200 },
      display_name: { type: 'string', required: true, min: 2, max: 80 },
      accept_privacy: { type: 'bool', required: true },
      as_provider: { type: 'bool', default: false },
    });
    if (!body.accept_privacy) throw badRequest('Debes aceptar la política de tratamiento de datos para crear la cuenta.', { accept_privacy: 'Obligatorio.' });
    if ((await ctx.db.get('SELECT 1 FROM users WHERE email = ?', body.email))) {
      throw new HttpError(409, 'Ya existe una cuenta con ese correo.');
    }
    const userId = await ctx.db.tx(async (t) => {
      const id = Number((await t.run('INSERT INTO users (email, password_hash, display_name) VALUES (?,?,?) RETURNING id', body.email.toLowerCase(), hashPassword(body.password), body.display_name)).id);
      (await t.run("INSERT INTO user_roles (user_id, role) VALUES (?, 'tourist')", id));
      (await t.run("INSERT INTO consents (user_id, purpose, policy_version, granted) VALUES (?, 'account', ?, 1)", id, ctx.config.policyVersion));
      if (body.as_provider) {
        (await t.run("INSERT INTO user_roles (user_id, role) VALUES (?, 'provider')", id));
        (await t.run("INSERT INTO consents (user_id, purpose, policy_version, granted) VALUES (?, 'provider_formalization', ?, 1)", id, ctx.config.policyVersion));
      }
      await audit(t, id, 'user.registered', 'user', id, { provider: body.as_provider });
      return id;
    });
    await createSession(ctx, userId, body.as_provider ? 'provider' : 'tourist');
    return { ok: true };
  });

  router.post('/api/auth/login', async (ctx) => {
    rate(ctx, 'login', 10, 5 * 60_000);
    const body = validate(await readJson(ctx.req), {
      email: { type: 'string', required: true, max: 120 },
      password: { type: 'string', required: true, max: 200 },
    });
    const u = (await ctx.db.get('SELECT id, password_hash, disabled_at FROM users WHERE email = ?', body.email.toLowerCase()));
    if (!u || u.disabled_at || !verifyPassword(body.password, u.password_hash)) {
      throw new HttpError(401, 'Correo o contraseña incorrectos.');
    }
    const roles = (await ctx.db.all('SELECT role FROM user_roles WHERE user_id = ?', u.id)).map((r) => r.role);
    await createSession(ctx, u.id, roles.includes('provider') && !roles.includes('tourist') ? 'provider' : 'tourist');
    await audit(ctx.db, u.id, 'user.login', 'user', u.id);
    return { ok: true };
  });

  // ── Acceso por celular con código de un solo uso (sin correo ni contraseña) ──
  router.post('/api/auth/otp/request', async (ctx) => {
    rate(ctx, 'otp-ip', 15, 10 * 60_000);
    const { phone: raw } = validate(await readJson(ctx.req), { phone: { type: 'string', required: true, max: 25 } });
    const phone = normalizePhone(raw);
    if (!phone) throw badRequest('Escribe tu celular con 10 dígitos (por ejemplo 3001234567).', { phone: 'Celular inválido.' });
    rate(ctx, `otp-phone:${phone}`, 4, 10 * 60_000);
    const mode = ctx.config.otpMode;
    if (!['demo', 'twilio', 'infobip', 'clicksend', 'inalambria'].includes(mode)) throw new HttpError(501, 'El envío de códigos aún no está configurado.');
    const ib = ctx.config.infobip;
    const cs = ctx.config.clicksend;
    const ia = ctx.config.inalambria;
    const configured = mode === 'inalambria' ? !!ia.key : mode === 'clicksend' ? !!(cs.username && cs.key) : mode === 'infobip' ? !!(ib.key && ib.baseUrl) : mode === 'twilio' ? !!(ctx.config.twilio.sid && ctx.config.twilio.token && ctx.config.twilio.from) : true;
    if (!configured) throw new HttpError(503, 'El envío de códigos no está disponible en este momento. Intenta más tarde.');
    const code = String(crypto.randomInt(100000, 1000000));
    await ctx.db.run("UPDATE otp_codes SET consumed_at = ? WHERE phone = ? AND consumed_at IS NULL", new Date().toISOString(), phone);
    await ctx.db.run('INSERT INTO otp_codes (phone, code_hash, expires_at) VALUES (?,?,?)', phone, otpHash(phone, code), new Date(Date.now() + 10 * 60_000).toISOString());
    if (mode !== 'demo') {
      try { await (mode === 'inalambria' ? sendInalambria(ia, phone, code) : mode === 'clicksend' ? sendClickSend(cs, phone, code) : mode === 'infobip' ? sendInfobip(ib, phone, code) : sendOtp(ctx.config.twilio, phone, code)); } catch (e) {
        // Queda en los registros del servidor (Render → Logs) el motivo que devolvió el proveedor. Nunca incluye claves ni el código.
        log('warn', 'otp_send_failed', { provider: mode, phone_tail: phone.slice(-4), reason: String(e?.message || e).slice(0, 300) });
        await ctx.db.run('UPDATE otp_codes SET consumed_at = ? WHERE phone = ? AND consumed_at IS NULL', new Date().toISOString(), phone);
        throw new HttpError(502, 'No pudimos enviar el código. Revisa tu número e intenta de nuevo.');
      }
      return { ok: true, expires_in_minutes: 10 };
    }
    // Modo de pruebas (solo desarrollo): el código se devuelve para poder probar sin proveedor de mensajería.
    return { ok: true, demo_code: code, expires_in_minutes: 10 };
  });

  router.post('/api/auth/otp/verify', async (ctx) => {
    rate(ctx, 'otp-verify', 30, 10 * 60_000);
    const b = validate(await readJson(ctx.req), {
      phone: { type: 'string', required: true, max: 25 },
      code: { type: 'string', required: true, max: 10 },
      intent: { type: 'enum', enum: ['vendor', 'tourist'], default: 'tourist' },
      display_name: { type: 'string', min: 2, max: 80 },
      accept_privacy: { type: 'bool', default: false },
    });
    const phone = normalizePhone(b.phone);
    if (!phone) throw badRequest('Celular inválido.');
    const otp = await ctx.db.get('SELECT * FROM otp_codes WHERE phone = ? AND consumed_at IS NULL ORDER BY id DESC LIMIT 1', phone);
    if (!otp || new Date(otp.expires_at) < new Date()) throw new HttpError(400, 'El código venció. Pide uno nuevo.');
    if (otp.attempts >= 5) throw new HttpError(429, 'Demasiados intentos con este código. Pide uno nuevo.');
    if (!safeEqual(otp.code_hash, otpHash(phone, b.code.trim()))) {
      await ctx.db.run('UPDATE otp_codes SET attempts = attempts + 1 WHERE id = ?', otp.id);
      throw new HttpError(401, 'Código incorrecto.');
    }
    const vendor = b.intent === 'vendor';
    let user = await ctx.db.get('SELECT id, disabled_at FROM users WHERE phone = ?', phone);
    if (user?.disabled_at) throw new HttpError(403, 'Esta cuenta está deshabilitada.');
    const roles = user ? (await ctx.db.all('SELECT role FROM user_roles WHERE user_id = ?', user.id)).map((r) => r.role) : [];
    const needsName = !user;
    const needsConsent = !user || (vendor && !roles.includes('provider'));
    // Un código correcto no se consume hasta tener lo necesario para crear la cuenta
    if ((needsName && !b.display_name) || (needsConsent && !b.accept_privacy)) return { ok: false, needs_profile: true, need_name: needsName, need_consent: needsConsent };
    await ctx.db.run('UPDATE otp_codes SET consumed_at = ? WHERE id = ?', new Date().toISOString(), otp.id);
    const ts = new Date().toISOString();
    const userId = await ctx.db.tx(async (t) => {
      let id = user?.id;
      if (!id) {
        id = Number((await t.run('INSERT INTO users (phone, phone_verified_at, display_name) VALUES (?,?,?) RETURNING id', phone, ts, b.display_name)).id);
        await t.run("INSERT INTO user_roles (user_id, role) VALUES (?, 'tourist')", id);
        await t.run("INSERT INTO consents (user_id, purpose, policy_version, granted) VALUES (?, 'account', ?, 1)", id, ctx.config.policyVersion);
        await audit(t, id, 'user.registered', 'user', id, { via: 'phone', vendor });
      } else {
        await t.run('UPDATE users SET phone_verified_at = ? WHERE id = ?', ts, id);
      }
      if (vendor && !roles.includes('provider')) {
        await t.run("INSERT INTO user_roles (user_id, role) VALUES (?, 'provider') ON CONFLICT DO NOTHING", id);
        await t.run("INSERT INTO consents (user_id, purpose, policy_version, granted) VALUES (?, 'provider_formalization', ?, 1)", id, ctx.config.policyVersion);
      }
      return id;
    });
    await createSession(ctx, userId, vendor || roles.includes('provider') && !roles.includes('tourist') ? 'provider' : 'tourist');
    await audit(ctx.db, userId, 'user.login', 'user', userId, { via: 'phone' });
    return { ok: true };
  });

  router.post('/api/auth/logout', async (ctx) => { await destroySession(ctx); return { ok: true }; });

  // Activar el rol de prestador sobre la misma cuenta (sin cuentas duplicadas)
  router.post('/api/auth/become-provider', async (ctx) => {
    const u = requireUser(ctx);
    const body = validate(await readJson(ctx.req), { accept_formalization_policy: { type: 'bool', required: true } });
    if (!body.accept_formalization_policy) throw badRequest('Debes aceptar el tratamiento de datos para formalización.');
    await ctx.db.tx(async (t) => {
      (await t.run("INSERT INTO user_roles (user_id, role) VALUES (?, 'provider') ON CONFLICT DO NOTHING", u.id));
      (await t.run("INSERT INTO consents (user_id, purpose, policy_version, granted) VALUES (?, 'provider_formalization', ?, 1)", u.id, ctx.config.policyVersion));
      (await t.run("UPDATE sessions SET active_mode = 'provider' WHERE id_hash = ?", ctx.session.id_hash));
      await audit(t, u.id, 'user.role_self_granted', 'user', u.id, { role: 'provider' });
    });
    return { ok: true };
  });

  router.post('/api/auth/mode', async (ctx) => {
    const u = requireUser(ctx);
    const { mode } = validate(await readJson(ctx.req), { mode: { type: 'enum', enum: ['tourist', 'provider'], required: true } });
    if (mode === 'provider' && !u.roles.includes('provider')) throw new HttpError(403, 'Activa primero el modo prestador.');
    (await ctx.db.run('UPDATE sessions SET active_mode = ? WHERE id_hash = ?', mode, ctx.session.id_hash));
    return { ok: true, mode };
  });

  router.get('/api/notifications', async (ctx) => {
    const u = requireUser(ctx);
    return { items: (await ctx.db.all('SELECT id, message, link, read_at, created_at FROM notifications WHERE user_id = ? ORDER BY id DESC LIMIT 50', u.id)) };
  });
  router.post('/api/notifications/read', async (ctx) => {
    const u = requireUser(ctx);
    (await ctx.db.run('UPDATE notifications SET read_at = ? WHERE user_id = ? AND read_at IS NULL', new Date().toISOString(), u.id));
    return { ok: true };
  });

  // Derechos del titular (Ley 1581): consulta, actualización, supresión, revocatoria, reclamo
  router.get('/api/me/privacy', async (ctx) => {
    const u = requireUser(ctx);
    return {
      consents: (await ctx.db.all('SELECT purpose, policy_version, granted, created_at FROM consents WHERE user_id = ? ORDER BY id DESC', u.id)),
      requests: (await ctx.db.all('SELECT id, kind, message, status, created_at FROM data_rights_requests WHERE user_id = ? ORDER BY id DESC', u.id)),
    };
  });
  router.post('/api/me/privacy', async (ctx) => {
    const u = requireUser(ctx);
    const body = validate(await readJson(ctx.req), {
      kind: { type: 'enum', enum: ['access', 'update', 'delete', 'revoke', 'complaint'], required: true },
      message: { type: 'string', required: true, min: 5, max: 1000 },
    });
    const id = Number((await ctx.db.run('INSERT INTO data_rights_requests (user_id, kind, message) VALUES (?,?,?) RETURNING id', u.id, body.kind, body.message)).id);
    await audit(ctx.db, u.id, 'privacy.request_created', 'data_rights_request', id, { kind: body.kind });
    return { ok: true, id };
  });
}
