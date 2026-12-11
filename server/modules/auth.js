// auth + users: registro, sesión, cambio de modo turista/prestador, consentimientos, derechos del titular.
import { badRequest, HttpError, readJson } from '../lib/http.js';
import { validate } from '../lib/validate.js';
import { hashPassword, verifyPassword } from '../lib/security.js';
import { createSession, destroySession, requireUser } from '../lib/auth.js';
import { audit } from '../lib/audit.js';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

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
