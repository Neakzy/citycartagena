// MVP de vendedores informales: acceso por celular, publicación libre, puntaje, carnet con QR y verificación pública.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startApp, PNG, PDF } from './helpers.js';
import { normalizePhone } from '../server/modules/auth.js';
import { computeTrust, THRESHOLDS } from '../server/modules/trust.js';
import { evaluate } from '../server/modules/requirements.js';

let t;
before(async () => { t = await startApp(); });
after(async () => { await t.close(); });

async function joinAsVendor(phone = '3001234567', name = 'Doña Rosa') {
  const c = t.client();
  const req = await c.post('/api/auth/otp/request', { phone });
  assert.equal(req.status, 200);
  const need = await c.post('/api/auth/otp/verify', { phone, code: req.data.demo_code, intent: 'vendor' });
  assert.equal(need.data.needs_profile, true);
  const ok = await c.post('/api/auth/otp/verify', { phone, code: req.data.demo_code, intent: 'vendor', display_name: name, accept_privacy: true });
  assert.equal(ok.status, 200);
  assert.equal(ok.data.ok, true);
  await c.refresh();
  return c;
}

test('normalización de celulares', () => {
  assert.equal(normalizePhone('300 123 4567'), '573001234567');
  assert.equal(normalizePhone('+57 300 123 4567'), '573001234567');
  assert.equal(normalizePhone('abc'), null);
  assert.equal(normalizePhone('12'), null);
});

test('un vendedor se registra con el celular y vende SIN un solo documento', async () => {
  const c = await joinAsVendor();
  const me = await c.get('/api/auth/me');
  assert.ok(me.data.user.roles.includes('provider'));
  assert.equal(me.data.mode, 'provider');
  assert.equal((await c.post('/api/vendor/onboard', { kind: 'food', zone: 'Bocagrande' })).status, 200);
  assert.equal((await c.post('/api/vendor/onboard', { kind: 'food', zone: 'Bocagrande' })).status, 409, 'solo un perfil por cuenta');
  const offer = await c.post('/api/provider/me/quick-offer', { title: 'Pescado frito con patacón', price_amount: 25000, price_unit: 'per_unit' });
  assert.equal(offer.status, 200);
  // Aparece en el catálogo al instante, con su precio y marcado como "sin verificar"
  const list = (await t.client().get('/api/experiences?q=patacon')).data.items;
  const mine = list.find((e) => e.id === offer.data.id);
  assert.ok(mine, 'visible sin documentos');
  assert.equal(mine.price_amount, 25000);
  assert.equal(mine.trust_level, 'registered');
  const detail = (await t.client().get(`/api/experiences/${offer.data.id}`)).data.experience;
  assert.match(detail.extra_costs, /Consúltalo con el vendedor/);
  assert.equal(detail.provider.trust_level, 'registered');
  // Puntaje: celular verificado (5) + lista de precios (5)
  const trust = (await c.get('/api/provider/me')).data.trust;
  assert.equal(trust.level, 'registered');
  assert.equal(trust.score, 10 + 5, 'celular 5 + oferta 5 + buen historial 5');
});

test('código incorrecto, vencido y límite de intentos', async () => {
  const c = t.client();
  const { data } = await c.post('/api/auth/otp/request', { phone: '3109998877' });
  assert.equal((await c.post('/api/auth/otp/verify', { phone: '3109998877', code: '000000' })).status, 401);
  await t.db.run("UPDATE otp_codes SET expires_at = ? WHERE phone = '573109998877'", new Date(Date.now() - 1000).toISOString());
  const exp = await c.post('/api/auth/otp/verify', { phone: '3109998877', code: data.demo_code });
  assert.equal(exp.status, 400);
  assert.match(exp.data.error, /venció/);
  assert.equal((await c.post('/api/auth/otp/request', { phone: '123' })).status, 400);
  // 5 intentos fallidos bloquean ese código
  const fresh = await c.post('/api/auth/otp/request', { phone: '3109998877' });
  for (let i = 0; i < 5; i += 1) await c.post('/api/auth/otp/verify', { phone: '3109998877', code: '111111' });
  assert.equal((await c.post('/api/auth/otp/verify', { phone: '3109998877', code: fresh.data.demo_code })).status, 429);
  // Los códigos no se guardan en claro
  assert.doesNotMatch(JSON.stringify(await t.db.all('SELECT * FROM otp_codes')), new RegExp(fresh.data.demo_code));
});

test('el código solo sirve una vez y no crea cuentas sin consentimiento', async () => {
  const c = t.client();
  const { data } = await c.post('/api/auth/otp/request', { phone: '3205556677' });
  const no = await c.post('/api/auth/otp/verify', { phone: '3205556677', code: data.demo_code, display_name: 'Pedro', accept_privacy: false });
  assert.equal(no.data.needs_profile, true);
  assert.equal((await t.db.get("SELECT COUNT(*) n FROM users WHERE phone = '573205556677'")).n, 0);
  assert.equal((await c.post('/api/auth/otp/verify', { phone: '3205556677', code: data.demo_code, display_name: 'Pedro', accept_privacy: true })).data.ok, true);
  assert.equal((await t.client().post('/api/auth/otp/verify', { phone: '3205556677', code: data.demo_code })).status, 400, 'ya consumido');
});

test('carnet: el QR abre una verificación pública sin datos personales y cuenta los escaneos', async () => {
  const c = await joinAsVendor('3011112222', 'Don Carlos');
  await c.post('/api/vendor/onboard', { kind: 'boat', zone: 'La Boquilla', business_name: 'Canoas de Carlos' });
  await c.post('/api/provider/me/quick-offer', { title: 'Paseo en canoa', price_amount: 60000, price_unit: 'per_person' });
  const { carnet } = (await c.get('/api/vendor/me/carnet')).data;
  assert.match(carnet.url, /\/v\/[a-f0-9]{32}$/);
  const token = carnet.url.split('/v/')[1];
  const anon = t.client();
  const before = (await c.get('/api/provider/me')).data.stats.carnet_scans;
  const page = await anon.get(`/api/verify/${token}`);
  assert.equal(page.status, 200);
  assert.equal(page.data.valid, true);
  assert.equal(page.data.vendor.business_name, 'Canoas de Carlos');
  assert.equal(page.data.vendor.trust_level, 'registered');
  assert.equal(page.data.vendor.experiences[0].price_amount, 60000, 'la lista de precios queda a la vista');
  assert.doesNotMatch(JSON.stringify(page.data), /3011112222|573011112222|phone|email|password|cédula|qr_token|user_id/i);
  assert.equal((await c.get('/api/provider/me')).data.stats.carnet_scans, before + 1);
  // QR y enlace corto
  const qr = await anon.get(`/api/verify/${token}/qr.svg`);
  assert.equal(qr.status, 200);
  assert.match(qr.headers.get('content-type'), /image\/svg\+xml/);
  const short = await fetch(`${t.base}/v/${token}`, { redirect: 'manual' });
  assert.equal(short.status, 302);
  assert.equal(short.headers.get('location'), `/#/v/${token}`);
  // Tokens inválidos
  assert.equal((await anon.get('/api/verify/zzz')).status, 404);
  assert.equal((await anon.get(`/api/verify/${'0'.repeat(32)}`)).status, 404);
  // Si pierde el carnet, el QR anterior deja de funcionar
  assert.equal((await c.post('/api/vendor/me/carnet/rotate')).status, 200);
  assert.equal((await anon.get(`/api/verify/${token}`)).status, 404);
  const fresh = (await c.get('/api/vendor/me/carnet')).data.carnet.url.split('/v/')[1];
  assert.notEqual(fresh, token);
  assert.equal((await anon.get(`/api/verify/${fresh}`)).status, 200);
});

test('reportes del turista desde el QR llegan a moderación', async () => {
  const token = (await t.db.get("SELECT qr_token FROM provider_profiles WHERE business_name = 'Canoas de Carlos'")).qr_token;
  const anon = t.client();
  assert.equal((await anon.post(`/api/verify/${token}/report`, { reason: 'x' })).status, 400);
  assert.equal((await anon.post(`/api/verify/${token}/report`, { reason: 'Me cobró el doble de lo publicado.' })).status, 200);
  assert.equal((await anon.get('/api/moderation/vendor-reports')).status, 401);
  assert.equal((await (await t.login('turista@demo.local')).get('/api/moderation/vendor-reports')).status, 403);
  const mod = await t.login('moderador@demo.local');
  const { items } = (await mod.get('/api/moderation/vendor-reports')).data;
  assert.equal(items[0].business_name, 'Canoas de Carlos');
  assert.equal((await mod.post(`/api/moderation/vendor-reports/${items[0].id}`, { resolution: 'Se contactó al vendedor.' })).status, 200);
});

test('foto del carnet: solo imágenes y suma puntos', async () => {
  const c = await joinAsVendor('3022223333', 'Marta');
  await c.post('/api/vendor/onboard', { kind: 'crafts', zone: 'Getsemaní' });
  assert.equal((await c.post('/api/vendor/me/photo', PDF, { 'Content-Type': 'application/pdf' })).status, 415);
  assert.equal((await c.post('/api/vendor/me/photo', Buffer.from('<html>'), { 'Content-Type': 'image/png' })).status, 415);
  const before = (await c.get('/api/provider/me')).data.trust.score;
  assert.equal((await c.post('/api/vendor/me/photo', PNG, { 'Content-Type': 'image/png' })).status, 200);
  assert.equal((await c.get('/api/provider/me')).data.trust.score, before + 3);
  const id = (await c.get('/api/provider/me')).data.provider.id;
  const img = await t.client().get(`/api/vendors/${id}/photo`);
  assert.equal(img.status, 200);
  assert.equal(img.headers.get('content-type'), 'image/png');
});

test('verificar identidad sube a "Verificado" y borra la imagen de la cédula tras la revisión', async () => {
  const c = await joinAsVendor('3033334444', 'Jaime');
  await c.post('/api/vendor/onboard', { kind: 'beach', zone: 'Bocagrande' });
  const rm = (await c.get('/api/provider/me/roadmap')).data.roadmap;
  const ident = rm.steps.find((s) => s.code === 'GEN-IDENT');
  const up = await c.post(`/api/provider/me/items/${ident.item_id}/evidence`, PDF, { 'Content-Type': 'application/pdf', 'X-Filename': 'cedula.pdf' });
  assert.equal(up.status, 200);
  const reviewer = await t.login('revisor@demo.local');
  const detail = (await reviewer.get(`/api/review/items/${ident.item_id}`)).data;
  assert.ok('photo_url' in detail.provider);
  assert.equal((await reviewer.post(`/api/review/items/${ident.item_id}`, { decision: 'approved', reason: 'La foto coincide con el documento.' })).status, 200);
  const trust = (await c.get('/api/provider/me')).data.trust;
  assert.equal(trust.level, 'verified');
  assert.equal(trust.identityApproved, true);
  assert.equal((await t.db.get('SELECT COUNT(*) n FROM evidence_blobs WHERE evidence_id = ?', up.data.id)).n, 0, 'la imagen de la cédula ya no se conserva');
  assert.ok((await t.db.get("SELECT 1 FROM audit_logs WHERE action = 'evidence.id_image_deleted_after_review'")));
});

// ── Puntaje: pruebas puras ──
const RULES = [
  { rule_id: 1, code: 'GEN-IDENT', activity_code: '*', level: 'mandatory', blocks_publication: 1, evidence_type: 'file', name: 'Identidad', condition: null, version: 1 },
  { rule_id: 2, code: 'GEN-TRANSPARENCIA', activity_code: '*', level: 'mandatory', blocks_publication: 1, evidence_type: 'declaration', name: 'Transparencia', condition: null, version: 1 },
  { rule_id: 3, code: 'GEN-RUT', activity_code: '*', level: 'recommended', blocks_publication: 0, evidence_type: 'file', name: 'RUT', condition: null, version: 1 },
  { rule_id: 4, code: 'GUIA-RNT', activity_code: 'guianza', level: 'mandatory', blocks_publication: 1, evidence_type: 'file', name: 'RNT', condition: null, version: 1 },
];
const ap = (id) => ({ rule_id: id, status: 'approved', expires_at: null });
const run = (items, facts = {}) => computeTrust({
  facts: { phoneVerified: true, hasPhoto: true, offers: 1, descriptionLength: 40, reviews: 0, hiddenReviews: 0, responded: 0, ...facts },
  evaluation: evaluate({ rules: RULES, activities: ['guianza'], answers: {}, items }),
});

test('puntaje: sin documentos es "Registrado"; nunca supera 100; no se compra con presencia', () => {
  const r = run([]);
  assert.equal(r.level, 'registered');
  assert.equal(r.score, 15 + 5, 'presencia completa + buen historial');
  const max = run([ap(1), ap(2), ap(3), ap(4)], { reviews: 9, responded: 3 });
  assert.equal(max.score, 100);
});

test('niveles: Verificado por identidad; En camino por puntaje; Formalizado exige lo obligatorio', () => {
  assert.equal(run([ap(1)]).level, 'verified');
  const camino = run([ap(1), ap(2)]);
  assert.equal(camino.level, 'on_the_way');
  assert.ok(camino.score >= THRESHOLDS.on_the_way && camino.score < THRESHOLDS.formalized);
  // Puntaje alto pero falta un obligatorio de su actividad (RNT de guía): NO es Formalizado
  const sinRnt = run([ap(1), ap(2), ap(3)], { reviews: 4, responded: 1 });
  assert.ok(sinRnt.score >= THRESHOLDS.formalized, `score ${sinRnt.score}`);
  assert.equal(sinRnt.gateOk, false);
  assert.equal(sinRnt.level, 'on_the_way');
  assert.equal(run([ap(1), ap(2), ap(3), ap(4)]).level, 'formalized');
});

test('puntaje: los próximos pasos priorizan lo que más puntos da', () => {
  const r = run([], { phoneVerified: false, hasPhoto: false });
  assert.equal(r.next[0].code, 'identity');
  assert.equal(r.next[0].gain, 20);
  assert.ok(r.next.length <= 3);
});

test('un documento vencido no cuenta para el puntaje', () => {
  const past = new Date(Date.now() - 86400_000).toISOString();
  const r = run([{ rule_id: 1, status: 'approved', expires_at: past }]);
  assert.equal(r.identityApproved, false);
  assert.equal(r.level, 'registered');
});

test('la foto de una oferta solo la sube su dueño, solo acepta imágenes y se ve en el catálogo', async () => {
  const a = await joinAsVendor('3009990001', 'Vendedor A');
  await a.post('/api/vendor/onboard', { kind: 'food', zone: 'Crespo' });
  const offer = await a.post('/api/provider/me/quick-offer', { title: 'Arepa de huevo', price_amount: 5000 });
  const id = offer.data.id;
  const b = await joinAsVendor('3009990002', 'Vendedor B');
  await b.post('/api/vendor/onboard', { kind: 'food', zone: 'Manga' });
  assert.equal((await b.post(`/api/provider/me/experiences/${id}/photo`, PNG, { 'Content-Type': 'image/png' })).status, 404, 'otro vendedor no puede');
  assert.equal((await a.post(`/api/provider/me/experiences/${id}/photo`, PDF, { 'Content-Type': 'application/pdf' })).status, 415);
  assert.equal((await a.post(`/api/provider/me/experiences/${id}/photo`, PNG, { 'Content-Type': 'image/png' })).status, 200);
  const img = await t.client().get(`/api/experiences/${id}/photo`);
  assert.equal(img.status, 200);
  const list = await t.client().get('/api/experiences');
  assert.ok(list.data.items.find((e) => e.id === id).photo_url);
});

test('formas de pago: el vendedor las declara, se validan, se muestran y se pueden filtrar', async () => {
  const c = await joinAsVendor('3009990003', 'Vendedor Pagos');
  await c.post('/api/vendor/onboard', { kind: 'food', zone: 'Manga' });
  const bad = await c.post('/api/provider/me/quick-offer', { title: 'Jugo de lulo', price_amount: 4000, payment_methods: 'cash,bitcoin' });
  assert.equal(bad.status, 400, 'solo efectivo, transferencia y datáfono');
  const ok = await c.post('/api/provider/me/quick-offer', { title: 'Jugo de lulo', price_amount: 4000, payment_methods: 'cash,card' });
  assert.equal(ok.status, 200);
  const sinDato = await c.post('/api/provider/me/quick-offer', { title: 'Agua fría', price_amount: 2000 });
  const detail = await t.client().get(`/api/experiences/${ok.data.id}`);
  assert.deepEqual(detail.data.experience.payment_methods, ['cash', 'card']);
  const list = await t.client().get('/api/experiences?payment=card');
  assert.ok(list.data.items.find((e) => e.id === ok.data.id));
  assert.ok(!list.data.items.find((e) => e.id === sinDato.data.id), 'sin dato no aparece al filtrar por datáfono');
  const none = await t.client().get(`/api/experiences/${sinDato.data.id}`);
  assert.deepEqual(none.data.experience.payment_methods, [], 'vacío = a confirmar con el vendedor');
});
