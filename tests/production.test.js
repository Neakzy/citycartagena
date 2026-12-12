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
    process.env.DATABASE_URL = ''; // vacío (no borrada): así loadDotEnv no la repone desde el .env local
    assert.throws(() => loadConfig(), /DATABASE_URL es obligatorio/, 'sin base de datos remota no arranca en producción');
    process.env.DATABASE_URL = 'postgresql://u:p@db.example.test:5432/postgres';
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

test('modo infobip: sin credenciales responde 503; con ellas envía el SMS y no expone el código', async () => {
  const sin = await startApp({ otpMode: 'infobip', infobip: { key: '', baseUrl: '', sender: '' } });
  try {
    const r = await sin.client().post('/api/auth/otp/request', { phone: '3001112233' });
    assert.equal(r.status, 503);
    assert.equal(r.data.demo_code, undefined);
  } finally { await sin.close(); }

  const t = await startApp({ otpMode: 'infobip', infobip: { key: 'k-test', baseUrl: 'abc123.api.infobip.com', sender: '' } });
  const realFetch = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (url, opts) => {
    if (String(url).includes('api.infobip.com')) { calls.push({ url: String(url), opts }); return new Response(JSON.stringify({ messages: [{ status: { groupId: 1 } }] }), { status: 200 }); }
    return realFetch(url, opts);
  };
  try {
    const r = await t.client().post('/api/auth/otp/request', { phone: '3001112233' });
    assert.equal(r.status, 200);
    assert.equal(r.data.demo_code, undefined);
    assert.equal(calls.length, 1);
    assert.equal(calls[0].url, 'https://abc123.api.infobip.com/sms/2/text/advanced');
    assert.equal(calls[0].opts.headers.Authorization, 'App k-test');
    assert.equal(JSON.parse(calls[0].opts.body).messages[0].destinations[0].to, '573001112233');
    // si Infobip rechaza el mensaje, el vendedor recibe un error claro (502) y el código se invalida
    globalThis.fetch = async (url, opts) => (String(url).includes('api.infobip.com') ? new Response(JSON.stringify({ messages: [{ status: { groupId: 5 } }] }), { status: 200 }) : realFetch(url, opts));
    const bad = await t.client().post('/api/auth/otp/request', { phone: '3001112244' });
    assert.equal(bad.status, 502);
  } finally { globalThis.fetch = realFetch; await t.close(); }
});

test('modo clicksend: sin credenciales 503; con ellas envía el SMS con autenticación básica y no expone el código', async () => {
  const sin = await startApp({ otpMode: 'clicksend', clicksend: { username: '', key: '', sender: '' } });
  try {
    const r = await sin.client().post('/api/auth/otp/request', { phone: '3001112233' });
    assert.equal(r.status, 503);
    assert.equal(r.data.demo_code, undefined);
  } finally { await sin.close(); }

  const t = await startApp({ otpMode: 'clicksend', clicksend: { username: 'u@test.local', key: 'k-test', sender: '' } });
  const realFetch = globalThis.fetch;
  const calls = [];
  const ok = { response_code: 'SUCCESS', data: { messages: [{ status: 'SUCCESS' }] } };
  globalThis.fetch = async (url, opts) => {
    if (String(url).startsWith('https://rest.clicksend.com/')) { calls.push({ url: String(url), opts }); return new Response(JSON.stringify(ok), { status: 200 }); }
    return realFetch(url, opts);
  };
  try {
    const r = await t.client().post('/api/auth/otp/request', { phone: '3001112233' });
    assert.equal(r.status, 200);
    assert.equal(r.data.demo_code, undefined);
    assert.equal(calls[0].url, 'https://rest.clicksend.com/v3/sms/send');
    assert.equal(calls[0].opts.headers.Authorization, `Basic ${Buffer.from('u@test.local:k-test').toString('base64')}`);
    assert.equal(JSON.parse(calls[0].opts.body).messages[0].to, '+573001112233');
    // rechazo del proveedor → error claro para el vendedor
    globalThis.fetch = async (url, opts) => (String(url).startsWith('https://rest.clicksend.com/') ? new Response(JSON.stringify({ response_code: 'SUCCESS', data: { messages: [{ status: 'INVALID_SENDER_ID' }] } }), { status: 200 }) : realFetch(url, opts));
    assert.equal((await t.client().post('/api/auth/otp/request', { phone: '3001112244' })).status, 502);
  } finally { globalThis.fetch = realFetch; await t.close(); }
});

test('modo inalambria: sin clave 503; con clave envía por Bearer a +57 y no expone el código', async () => {
  const sin = await startApp({ otpMode: 'inalambria', inalambria: { key: '' } });
  try {
    const r = await sin.client().post('/api/auth/otp/request', { phone: '3001112233' });
    assert.equal(r.status, 503);
    assert.equal(r.data.demo_code, undefined);
  } finally { await sin.close(); }

  const t = await startApp({ otpMode: 'inalambria', inalambria: { key: 'sk_test_abc' } });
  const realFetch = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (url, opts) => {
    if (String(url).startsWith('https://api.inalambria.express/')) { calls.push({ url: String(url), opts }); return new Response(JSON.stringify({ ok: true, consumptionId: 'x', amount: 1, messages: 1 }), { status: 200 }); }
    return realFetch(url, opts);
  };
  try {
    const r = await t.client().post('/api/auth/otp/request', { phone: '3001112233' });
    assert.equal(r.status, 200);
    assert.equal(r.data.demo_code, undefined);
    assert.equal(calls[0].url, 'https://api.inalambria.express/v1/messages/send');
    assert.equal(calls[0].opts.headers.Authorization, 'Bearer sk_test_abc');
    const body = JSON.parse(calls[0].opts.body);
    assert.deepEqual(body.recipients, ['+573001112233']);
    assert.equal(body.async, false);
    // sin saldo (402) → error claro para el vendedor
    globalThis.fetch = async (url, opts) => (String(url).startsWith('https://api.inalambria.express/') ? new Response('{"message":"Insufficient balance"}', { status: 402 }) : realFetch(url, opts));
    assert.equal((await t.client().post('/api/auth/otp/request', { phone: '3001112244' })).status, 502);
  } finally { globalThis.fetch = realFetch; await t.close(); }
});
