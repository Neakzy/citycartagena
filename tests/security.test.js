// Rate limiting y cabeceras de seguridad (con límites reales, sin escalar).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startApp } from './helpers.js';

let t;
before(async () => { t = await startApp({ rateLimitScale: 1 }); });
after(async () => { await t.close(); });

test('el inicio de sesión tiene límite de intentos', async () => {
  const c = t.client();
  const codes = [];
  for (let i = 0; i < 12; i += 1) codes.push((await c.post('/api/auth/login', { email: 'turista@demo.local', password: 'mala' })).status);
  assert.deepEqual(codes.slice(0, 10), Array(10).fill(401));
  assert.equal(codes[11], 429);
});

test('el asistente tiene límite de consultas', async () => {
  const c = t.client();
  let last;
  for (let i = 0; i < 21; i += 1) last = await c.post('/api/assistant', { messages: [{ role: 'user', content: 'hola' }] });
  assert.equal(last.status, 429);
});

test('cabeceras de seguridad y sin stack traces', async () => {
  const r = await t.client().get('/');
  assert.match(r.headers.get('content-security-policy'), /default-src 'self'/);
  assert.equal(r.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(r.headers.get('x-frame-options'), 'DENY');
  assert.equal(r.headers.get('access-control-allow-origin'), null, 'sin CORS abierto');
  const bad = await t.client().get('/api/experiences/0');
  assert.equal(bad.status, 400);
  assert.doesNotMatch(JSON.stringify(bad.data), /at .*\.js/);
  assert.equal((await t.client().get('/../server/config.js')).status, 404, 'sin path traversal');
  assert.equal((await t.client().get('/data/app.sqlite')).status, 404);
});
