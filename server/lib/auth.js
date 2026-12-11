// Sesiones por cookie HttpOnly + token CSRF, y control de acceso por rol en backend.
import { parseCookies, unauthorized, forbidden, HttpError } from './http.js';
import { randomToken, sha256, safeEqual } from './security.js';

export const COOKIE = 'cc_sid';

export async function createSession(ctx, userId, mode = 'tourist') {
  const token = randomToken();
  const csrf = randomToken(24);
  const expires = new Date(Date.now() + ctx.config.sessionTtlHours * 3600_000).toISOString();
  await ctx.db.run('INSERT INTO sessions (id_hash, user_id, csrf_token, active_mode, expires_at) VALUES (?,?,?,?,?)',
    sha256(token), userId, csrf, mode, expires);
  const secure = ctx.config.isProd ? '; Secure' : '';
  ctx.res.setHeader('Set-Cookie', `${COOKIE}=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${ctx.config.sessionTtlHours * 3600}${secure}`);
  return { csrf };
}

export async function destroySession(ctx) {
  const token = parseCookies(ctx.req)[COOKIE];
  if (token) await ctx.db.run('DELETE FROM sessions WHERE id_hash = ?', sha256(token));
  ctx.res.setHeader('Set-Cookie', `${COOKIE}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0`);
}

/** Carga sesión y usuario. Marca ctx.sessionExpired si la cookie existe pero venció. */
export async function loadSession(ctx) {
  ctx.user = null;
  ctx.session = null;
  const token = parseCookies(ctx.req)[COOKIE];
  if (!token) return;
  const s = await ctx.db.get('SELECT * FROM sessions WHERE id_hash = ?', sha256(token));
  if (!s) { ctx.sessionExpired = true; return; }
  if (new Date(s.expires_at) < new Date()) {
    await ctx.db.run('DELETE FROM sessions WHERE id_hash = ?', s.id_hash);
    ctx.sessionExpired = true;
    return;
  }
  const u = await ctx.db.get('SELECT id, email, display_name, is_demo, disabled_at FROM users WHERE id = ?', s.user_id);
  if (!u || u.disabled_at) return;
  u.roles = (await ctx.db.all('SELECT role FROM user_roles WHERE user_id = ?', u.id)).map((r) => r.role);
  ctx.user = u;
  ctx.session = s;
}

/** Protección CSRF: toda petición que modifica estado con sesión exige el token del encabezado. */
export function checkCsrf(ctx) {
  const m = ctx.req.method;
  if (m === 'GET' || m === 'HEAD') return;
  const origin = ctx.req.headers.origin;
  if (origin) {
    const host = ctx.req.headers.host;
    try {
      if (new URL(origin).host !== host) throw new HttpError(403, 'Origen no permitido.');
    } catch (e) {
      if (e instanceof HttpError) throw e;
      throw new HttpError(403, 'Origen no permitido.');
    }
  }
  if (ctx.session) {
    const header = ctx.req.headers['x-csrf-token'];
    if (!header || !safeEqual(header, ctx.session.csrf_token)) throw new HttpError(403, 'Token CSRF inválido. Recarga la página.');
  }
}

export function requireUser(ctx) {
  if (!ctx.user) {
    throw ctx.sessionExpired ? new HttpError(401, 'Tu sesión expiró. Inicia sesión de nuevo.') : unauthorized();
  }
  return ctx.user;
}

/** Exige al menos uno de los roles. El administrador NO hereda roles implícitamente (mínimo privilegio). */
export function requireRole(ctx, ...roles) {
  const u = requireUser(ctx);
  if (!roles.some((r) => u.roles.includes(r))) throw forbidden();
  return u;
}

export const hasRole = (ctx, role) => !!ctx.user?.roles.includes(role);
