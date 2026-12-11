// Salvaguardas de producción: sin modo de pruebas expuesto, envío real de códigos y base sin datos ficticios.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startApp } from './helpers.js';
import { loadConfig } from '../server/config.js';
import { openDb } from '../server/db.js';
import { seedReference } from '../database/seed.js';

test('en producción no se permite el modo de código en pantalla', () => {
  const saved = { ...process.env };
  try {
    Object.assign(process.env, { NODE_ENV: 'production', URL_SIGNING_SECRET: 'x'.repeat(40), OTP_MODE: 'demo' });
    delete process.env.ALLOW_DEMO_OTP;
    assert.throws(() => loadConfig(), /OTP_MODE=demo/);
    process.env.OTP_MODE = 'twilio';
    const c = loadConfig();
    assert.equal(c.otpMode, 'twilio');
    assert.equal(c.seedDemo, false, 'en producción la demo no se carga por defecto');
  } finally {
    for (const k of Object.keys(process.env)) if (!(k in saved)) delete process.env[k];
    Object.assign(process.env, saved);
  }
});

test('modo twilio: sin credenciales responde 503 y nunca devuelve el código', async () => {
  const t = await startApp({ otpMode: 'twilio', twilio: { sid: '', token: '', from: '' } });
  try {
    const r = await t.client().post('/api/auth/otp/request', { phone: '3001112233' });
    assert.equal(r.status, 503);
    assert.equal(r.data.demo_code, undefined);
  } finally { await t.close(); }
});

test('modo twilio: envía el SMS por la API y no expone el código en la respuesta', async () => {
  const t = await startApp({ otpMode: 'twilio', twilio: { sid: 'ACtest', token: 'tok', from: '+15005550006' } });
  const realFetch = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (url, opts) => {
    if (String(url).startsWith('https://api.twilio.com/')) { calls.push({ url: String(url), body: String(opts.body) }); return new Response('{}', { status: 201 }); }
    return realFetch(url, opts);
  };
  try {
    const r = await t.client().post('/api/auth/otp/request', { phone: '3001112233' });
    assert.equal(r.status, 200);
    assert.equal(r.data.demo_code, undefined);
    assert.equal(calls.length, 1);
    assert.match(calls[0].url, /Accounts\/ACtest\/Messages\.json$/);
    assert.match(decodeURIComponent(calls[0].body), /To=\+573001112233/);
  } finally { globalThis.fetch = realFetch; await t.close(); }
});

test('una base de producción solo trae datos de referencia: ni usuarios ni ofertas ficticias', async () => {
  const db = await openDb(loadConfig({ databaseUrl: '', pgliteDir: 'memory://' }));
  await db.tx((t) => seedReference(t));
  assert.ok((await db.get('SELECT COUNT(*) AS n FROM requirement_rules')).n > 0);
  assert.equal((await db.get('SELECT COUNT(*) AS n FROM users')).n, 0);
  assert.equal((await db.get('SELECT COUNT(*) AS n FROM experiences')).n, 0);
  await db.close();
});
