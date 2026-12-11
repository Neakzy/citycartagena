// Pruebas del asistente: no inventa, no crea solicitudes sin confirmación explícita.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startApp } from './helpers.js';
import { sanitizeReply, guidedReply, parseIntent } from '../server/modules/assistant/index.js';
import { runTool } from '../server/modules/assistant/tools.js';

let t;
before(async () => { t = await startApp(); });
after(async () => { await t.close(); });

const published = async () => new Set((await t.db.all("SELECT id FROM experiences WHERE status = 'published'")).map((r) => r.id));

test('las referencias a experiencias inexistentes se eliminan de la respuesta', async () => {
  const out = await sanitizeReply(t.db, 'Te recomiendo [exp:1] y también [exp:9999].');
  assert.match(out.text, /\[exp:1\]/);
  assert.doesNotMatch(out.text, /9999/);
  assert.deepEqual(out.invalid, [9999]);
});

test('el modo guiado solo cita experiencias publicadas y usa el precio real de la ficha', async () => {
  const reply = await guidedReply(t.db, 'Quiero comer pescado en La Boquilla por menos de 50 mil');
  const ids = [...reply.text.matchAll(/\[exp:(\d+)\]/g)].map((m) => Number(m[1]));
  assert.ok(ids.length > 0);
  for (const id of ids) assert.ok((await published()).has(id), `exp ${id} publicada`);
  const e1 = (await t.db.get('SELECT price_amount FROM experiences WHERE id = ?', ids[0]));
  assert.ok(reply.text.includes(Number(e1.price_amount).toLocaleString('es-CO')), 'precio coincide con la ficha');
  assert.ok(e1.price_amount <= 50000);
});

test('sin resultados, el asistente lo dice en lugar de inventar', async () => {
  const reply = await guidedReply(t.db, 'canoa en Bocagrande por menos de 1000');
  assert.doesNotMatch(reply.text, /\[exp:/);
  assert.match(reply.text, /No encontré/);
});

test('las herramientas no inventan: ids inexistentes devuelven error explícito', async () => {
  const r = await runTool(t.db, 'get_experience_details', { experience_id: 4242 }, { userId: null });
  assert.ok(r.result.error);
  await t.db.run('UPDATE provider_profiles SET manually_suspended = 1 WHERE id = 6');
  const p = await runTool(t.db, 'get_provider_public_profile', { provider_id: 6 }, { userId: null });
  assert.ok(p.result.error, 'no expone perfiles suspendidos');
  assert.equal((await runTool(t.db, 'get_provider_public_profile', { provider_id: 8 }, { userId: null })).result.business_name, 'Coco frío de Don Luis (demo)', 'un vendedor sin documentos sí es público');
  const s = await runTool(t.db, 'search_experiences', { query: 'pescado' }, { userId: null });
  for (const e of s.result.experiences) {
    const db = (await t.db.get('SELECT price_amount, status FROM experiences WHERE id = ?', e.experience_id));
    assert.equal(db.status, 'published');
    assert.equal(e.price_cop, db.price_amount);
  }
  await assert.rejects(() => runTool(t.db, 'process_payment', {}, { userId: 1 }), /desconocida/);
});

test('la detección de intención reconoce zona, categoría y presupuesto', async () => {
  const i = parseIntent('Algo de historia en Crespo por 40 mil');
  assert.equal(i.zone, 'Crespo');
  assert.ok(i.categories.includes('cultura_historia'));
  assert.equal(i.maxPrice, 40000);
});

test('el asistente no crea solicitudes sin confirmación explícita del turista', async () => {
  const tourist = await t.login('turista@demo.local');
  const count = async () => (await t.db.get('SELECT COUNT(*) AS n FROM contact_requests')).n;
  const before = await count();
  const uid = (await t.db.get("SELECT id FROM users WHERE email = 'turista@demo.local'")).id;
  const tool = await runTool(t.db, 'create_contact_request', { experience_id: 1, group_size: 2, message: 'Hola, ¿tienen cupo?' }, { userId: uid });
  assert.equal(tool.result.status, 'pending_user_confirmation');
  assert.equal(await count(), before, 'la herramienta no crea nada');
  // Sin sesión, la herramienta no prepara nada
  assert.ok((await runTool(t.db, 'create_contact_request', { experience_id: 1, group_size: 2, message: 'Hola' }, { userId: null })).result.error);
  // Otra persona no puede confirmar la acción
  const other = await t.login('prestador2@demo.local');
  assert.equal((await other.post('/api/assistant/confirm', { action_id: tool.pendingAction.id, confirm: true })).status, 404);
  // Cancelar no crea nada
  const prop = await tourist.post('/api/assistant/propose-request', { experience_id: 1, group_size: 2, message: 'Hola, otra consulta' });
  assert.equal((await tourist.post('/api/assistant/confirm', { action_id: prop.data.pending_action.id, confirm: false })).data.cancelled, true);
  assert.equal(await count(), before);
  // Confirmación explícita
  const ok = await tourist.post('/api/assistant/confirm', { action_id: tool.pendingAction.id, confirm: true });
  assert.equal(ok.status, 200);
  assert.equal(ok.data.request.status, 'sent');
  assert.equal(await count(), before + 1);
  assert.equal((await t.db.get('SELECT created_via FROM contact_requests ORDER BY id DESC LIMIT 1')).created_via, 'assistant');
  // La acción no se puede reutilizar
  assert.equal((await tourist.post('/api/assistant/confirm', { action_id: tool.pendingAction.id, confirm: true })).status, 404);
});

test('endpoint del asistente en modo guiado responde con fuentes reales', async () => {
  const c = t.client();
  const r = await c.post('/api/assistant', { messages: [{ role: 'user', content: 'Organiza un día en La Boquilla con algo comunitario' }] });
  assert.equal(r.status, 200);
  assert.equal(r.data.mode, 'guided');
  assert.ok(r.data.sources.length > 0);
  for (const s of r.data.sources) assert.ok((await published()).has(s.id));
  assert.match(r.data.reply, /no calcula rutas|traslado/i);
  assert.equal((await c.post('/api/assistant', { messages: [] })).status, 400);
});
