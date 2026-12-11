// Monolito modular: compone módulos, seguridad, estáticos y manejo de errores.
import { URL } from 'node:url';
import { Router, HttpError, sendJson, serveStatic, setSecurityHeaders } from './lib/http.js';
import { loadSession, checkCsrf } from './lib/auth.js';
import { createRateLimiter, sha256 } from './lib/security.js';
import { log } from './lib/audit.js';
import * as auth from './modules/auth.js';
import * as providers from './modules/providers.js';
import * as evidence from './modules/evidence.js';
import * as experiences from './modules/experiences.js';
import * as contactRequests from './modules/contact-requests.js';
import * as admin from './modules/admin.js';
import * as vendor from './modules/vendor.js';
import * as assistant from './modules/assistant/index.js';

const HANDLED = Symbol('handled');

export function createApp({ db, config }) {
  const router = new Router();
  for (const m of [auth, providers, evidence, experiences, contactRequests, vendor, admin, assistant]) m.register(router);
  router.get('/api/health', () => ({ ok: true }));
  const hit = createRateLimiter();
  const scale = config.rateLimitScale || 1; // solo las pruebas lo cambian
  const rateLimit = (key, limit, windowMs) => hit(key, limit * scale, windowMs);

  const handler = async (req, res) => {
    const started = Date.now();
    const url = new URL(req.url, 'http://localhost');
    setSecurityHeaders(res, config.isProd);
    const ip = (config.trustProxy && String(req.headers['x-forwarded-for'] || '').split(',')[0].trim()) || req.socket.remoteAddress || 'unknown';
    const ctx = {
      req, res, db, config, query: url.searchParams, ip, rateLimit, HANDLED,
      // Analítica agregada sin datos personales
      track: (event, f = {}) => db.run('INSERT INTO analytics_events (event, experience_id, provider_id, zone) VALUES (?,?,?,?)',
        event, f.experience_id ?? null, f.provider_id ?? null, f.zone ?? null),
    };
    try {
      // Enlace corto del QR: /v/<token> abre la verificación en la app
      const short = url.pathname.match(/^\/v\/([a-f0-9]{32})$/);
      if (short && req.method === 'GET') { res.writeHead(302, { Location: `/#/v/${short[1]}`, 'Cache-Control': 'no-store' }); res.end(); return; }
      if (!url.pathname.startsWith('/api/')) {
        if (req.method !== 'GET' && req.method !== 'HEAD') throw new HttpError(405, 'Método no permitido.');
        if (!serveStatic(config.publicDir, url.pathname, res)) throw new HttpError(404, 'No encontrado.');
        return;
      }
      const match = router.match(req.method, url.pathname);
      if (!match) throw new HttpError(404, 'Ruta no encontrada.');
      if (match.methodNotAllowed) throw new HttpError(405, 'Método no permitido.');
      ctx.params = match.params;
      await loadSession(ctx);
      checkCsrf(ctx);
      const result = await match.handler(ctx);
      if (result !== HANDLED && !res.headersSent) sendJson(res, 200, result ?? { ok: true });
    } catch (err) {
      if (err instanceof HttpError) {
        if (!res.headersSent) sendJson(res, err.status, { error: err.message, details: err.details });
      } else {
        // Nunca exponer stack traces ni datos del cuerpo
        log('error', 'unhandled_error', { path: url.pathname, name: err?.name, message: config.isProd ? undefined : err?.message, stack: config.isProd ? undefined : err?.stack });
        if (!res.headersSent) sendJson(res, 500, { error: 'Ocurrió un error inesperado. Intenta de nuevo.' });
      }
    } finally {
      res.on('finish', () => log('info', 'request', { method: req.method, path: url.pathname, status: res.statusCode, ms: Date.now() - started, ip: sha256(ip).slice(0, 12) }));
    }
  };
  handler.routes = () => router.list();
  return handler;
}
