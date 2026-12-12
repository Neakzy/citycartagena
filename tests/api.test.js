// Pruebas de integración de API: permisos, aislamiento de archivos, publicación, solicitudes, reseñas y ausencia de pagos.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startApp, newProvider, roadmap, PDF, PNG, EXPERIENCE } from './helpers.js';

let t;
before(async () => { t = await startApp(); });
after(async () => { await t.close(); });

const itemByCode = (rm, code) => rm.steps.find((s) => s.code === code);

async function approveAll(reviewer, rm, codes) {
  for (const code of codes) {
    const s = itemByCode(rm, code);
    const r = await reviewer.post(`/api/review/items/${s.item_id}`, { decision: 'approved', reason: 'Documento legible y vigente.' });
    assert.equal(r.status, 200, `${code}: ${JSON.stringify(r.data)}`);
  }
}

async function submitEvidence(c, rm, code) {
  const s = itemByCode(rm, code);
  if (s.evidence_type === 'declaration') return c.post(`/api/provider/me/items/${s.item_id}/declaration`, { accept: true });
  return c.post(`/api/provider/me/items/${s.item_id}/evidence`, PDF, { 'Content-Type': 'application/pdf', 'X-Filename': 'doc.pdf' });
}

test('flujo completo: registro → diagnóstico → evidencia → revisión → publicación → búsqueda → solicitud → reseña', async () => {
  const prov = await newProvider(t, { email: 'flujo@test.local', activities: ['gastronomia'], answers: { operates_as_business: 'no', has_rnt: 'no', gastro_rnt_threshold: 'no' }, name: 'Cocina Flujo' });
  let rm = await roadmap(prov);
  assert.equal(rm.status, 'diagnosis_completed');
  const blocking = rm.steps.filter((s) => s.blocking).map((s) => s.code).sort();
  assert.deepEqual(blocking, ['GAST-MANIPULACION', 'GEN-IDENT', 'GEN-TRANSPARENCIA']);
  assert.equal(itemByCode(rm, 'GAST-RNT').blocking, false, 'el RNT de restaurantes es voluntario: no bloquea');

  const exp = await prov.post('/api/provider/me/experiences', EXPERIENCE);
  assert.equal(exp.status, 200);
  let pub = await prov.post(`/api/provider/me/experiences/${exp.data.id}/publish`);
  assert.equal(pub.status, 200, 'cualquier vendedor publica sin documentos');
  assert.ok((await t.client().get('/api/experiences?q=prueba')).data.items.some((e) => e.id === exp.data.id), 'aparece de inmediato');
  assert.equal((await prov.get('/api/provider/me')).data.trust.level, 'registered');

  for (const code of blocking) assert.equal((await submitEvidence(prov, rm, code)).status, 200, code);
  rm = await roadmap(prov);
  assert.equal(rm.status, 'under_review');

  const reviewer = await t.login('revisor@demo.local');
  // Corrección primero, luego reenvío y aprobación
  const ident = itemByCode(rm, 'GEN-IDENT');
  let r = await reviewer.post(`/api/review/items/${ident.item_id}`, { decision: 'corrections_required', reason: 'La foto está borrosa.' });
  assert.equal(r.status, 200);
  rm = await roadmap(prov);
  assert.equal(rm.status, 'corrections_required');
  assert.equal(itemByCode(rm, 'GEN-IDENT').last_reason, 'La foto está borrosa.');
  assert.equal((await submitEvidence(prov, rm, 'GEN-IDENT')).status, 200);
  rm = await roadmap(prov);
  await approveAll(reviewer, rm, blocking);
  rm = await roadmap(prov);
  assert.equal(rm.status, 'published');
  const lvl = (await prov.get('/api/provider/me')).data.trust;
  assert.ok(['verified', 'on_the_way', 'formalized'].includes(lvl.level), `nivel ${lvl.level}`);
  assert.equal(itemByCode(rm, 'GEN-IDENT').evidence.length, 2, 'historial de versiones');
  assert.equal(itemByCode(rm, 'GEN-IDENT').reviews.length, 2, 'historial de revisiones');

  pub = await prov.post(`/api/provider/me/experiences/${exp.data.id}/publish`);
  assert.equal(pub.status, 200);
  const search = await t.client().get('/api/experiences?q=prueba');
  assert.ok(search.data.items.some((e) => e.id === exp.data.id), 'el turista la encuentra');

  const tourist = await t.login('turista@demo.local');
  const detail = await tourist.get(`/api/experiences/${exp.data.id}`);
  assert.equal(detail.data.experience.price_amount, 40000);
  assert.match(detail.data.experience.price_disclaimer, /informativo/);
  assert.equal(JSON.stringify(detail.data).includes('stored_name'), false, 'sin datos de evidencias en lo público');

  const req = await tourist.post(`/api/experiences/${exp.data.id}/requests`, { group_size: 2, message: 'Hola, ¿hay cupo?', accept_contact_policy: true });
  assert.equal(req.status, 200);
  assert.equal(req.data.request.status, 'sent');
  assert.match(req.data.request.disclaimer, /NO pagada/);
  const id = req.data.request.id;

  // Reseña bloqueada hasta confirmación de ambas partes
  assert.equal((await tourist.post(`/api/requests/${id}/review`, { rating: 5, comment: 'Excelente experiencia local' })).status, 409);
  assert.equal((await prov.post(`/api/requests/${id}/action`, { action: 'accept' })).status, 200);
  assert.equal((await tourist.post(`/api/requests/${id}/action`, { action: 'confirm_done' })).status, 409, 'el prestador aún no la marcó');
  assert.equal((await tourist.post(`/api/requests/${id}/review`, { rating: 5, comment: 'Excelente experiencia local' })).status, 409);
  assert.equal((await prov.post(`/api/requests/${id}/action`, { action: 'mark_done' })).status, 200);
  assert.equal((await prov.post(`/api/requests/${id}/review`, { rating: 5, comment: 'Me reseño a mí mismo' })).status, 403, 'el prestador no reseña');
  assert.equal((await tourist.post(`/api/requests/${id}/action`, { action: 'confirm_done' })).status, 200);
  r = await tourist.post(`/api/requests/${id}/review`, { rating: 5, comment: 'Excelente experiencia local' });
  assert.equal(r.status, 200);
  assert.equal((await tourist.post(`/api/requests/${id}/review`, { rating: 4, comment: 'Otra reseña duplicada' })).status, 409, 'una reseña por solicitud');
  const after = await t.client().get(`/api/experiences/${exp.data.id}`);
  assert.equal(after.data.experience.reviews[0].verification, 'interaction_confirmed_by_both');
});

test('un turista no puede ver documentos privados de un prestador', async () => {
  const prov = await newProvider(t, { email: 'privado@test.local', activities: ['artesania'], answers: { operates_as_business: 'no', has_rnt: 'no' } });
  const rm = await roadmap(prov);
  const up = await submitEvidence(prov, rm, 'GEN-IDENT');
  assert.equal(up.status, 200);
  const evidenceId = up.data.id;
  const tourist = await t.login('turista@demo.local');
  assert.equal((await tourist.get('/api/review/queue')).status, 403);
  assert.equal((await tourist.get(`/api/review/items/${itemByCode(rm, 'GEN-IDENT').item_id}`)).status, 403);
  assert.equal((await tourist.post(`/api/evidence/${evidenceId}/signed-url`)).status, 403);
  // Un enlace firmado emitido a un revisor no sirve para otra persona
  const reviewer = await t.login('revisor@demo.local');
  const signed = await reviewer.post(`/api/evidence/${evidenceId}/signed-url`);
  assert.equal(signed.status, 200);
  assert.equal((await tourist.get(signed.data.url)).status, 403);
  assert.equal((await t.client().get(signed.data.url)).status, 401);
  const ok = await reviewer.get(signed.data.url);
  assert.equal(ok.status, 200);
  assert.equal(ok.headers.get('content-type'), 'application/pdf');
  // Token manipulado
  assert.equal((await reviewer.get(signed.data.url.replace(/.$/, (c) => (c === 'A' ? 'B' : 'A')))).status, 403);
  // El almacenamiento privado no se sirve como estático y el perfil no es público
  assert.equal((await t.client().get('/storage/private/x')).status, 404);
  const pid = (await t.db.get("SELECT id FROM provider_profiles WHERE business_name = 'Prestador de prueba' ORDER BY id DESC")).id;
  // El perfil público existe (todo vendedor aparece), pero nunca expone evidencias
  const pub = await t.client().get(`/api/providers/${pid}`);
  assert.equal(pub.status, 200);
  assert.doesNotMatch(JSON.stringify(pub.data), /sha256|stored_name|evidence|declaration/i);
  // Auditoría de acceso
  assert.ok((await t.db.get("SELECT COUNT(*) n FROM audit_logs WHERE action = 'evidence.accessed'")).n >= 1);
});

test('un prestador no puede aprobar sus propias evidencias (ni teniendo rol de revisor)', async () => {
  const prov = await newProvider(t, { email: 'auto@test.local', activities: ['artesania'], answers: { operates_as_business: 'no', has_rnt: 'no' }, name: 'Auto aprobación' });
  const rm = await roadmap(prov);
  await submitEvidence(prov, rm, 'GEN-IDENT');
  const itemId = itemByCode(rm, 'GEN-IDENT').item_id;
  assert.equal((await prov.post(`/api/review/items/${itemId}`, { decision: 'approved', reason: 'Me apruebo yo mismo' })).status, 403);
  const admin = await t.login('admin@test.local', 'admin-password-123');
  const uid = (await t.db.get("SELECT id FROM users WHERE email = 'auto@test.local'")).id;
  assert.equal((await admin.post(`/api/admin/users/${uid}/roles`, { role: 'document_reviewer', grant: true })).status, 200);
  await prov.refresh();
  const r = await prov.post(`/api/review/items/${itemId}`, { decision: 'approved', reason: 'Me apruebo yo mismo' });
  assert.equal(r.status, 403);
  assert.match(r.data.error, /propio perfil/);
});

test('un editor no puede cambiar estados de cumplimiento ni reglas', async () => {
  const editor = await t.login('editor@demo.local');
  const item = (await t.db.get("SELECT id FROM provider_compliance_items WHERE status = 'submitted' LIMIT 1"));
  assert.equal((await editor.post(`/api/review/items/${item.id}`, { decision: 'approved', reason: 'Intento indebido' })).status, 403);
  assert.equal((await editor.post('/api/admin/rules/GEN-IDENT/versions', { reason: 'Intento indebido de cambio', changes: { level: 'recommended' } })).status, 403);
  assert.equal((await editor.post('/api/admin/providers/1/suspension', { suspend: true, reason: 'Intento indebido de suspensión' })).status, 403);
  // Sí puede gestionar contenido editorial
  const ok = await editor.post('/api/editor/places', { kind: 'news', title: 'Novedad de prueba', zone: 'Crespo', summary: 'Resumen de prueba suficiente', body: 'Cuerpo de la novedad de prueba con texto suficiente.' });
  assert.equal(ok.status, 200);
  // El revisor no puede moderar reseñas ni editar reglas
  const reviewer = await t.login('revisor@demo.local');
  assert.equal((await reviewer.get('/api/moderation/reports')).status, 403);
  assert.equal((await reviewer.post('/api/admin/rules/GEN-IDENT/versions', { reason: 'Intento indebido de cambio', changes: { level: 'recommended' } })).status, 403);
});

test('lo que no aplica no cuenta: artesanía llega a "En camino" solo con requisitos generales', async () => {
  const prov = await newProvider(t, { email: 'artesano@test.local', activities: ['artesania'], answers: { operates_as_business: 'no', has_rnt: 'no' }, name: 'Taller Artesano' });
  let rm = await roadmap(prov);
  const blocking = rm.steps.filter((s) => s.blocking).map((s) => s.code).sort();
  assert.deepEqual(blocking, ['GEN-IDENT', 'GEN-TRANSPARENCIA']);
  // Publica antes de tener un solo documento
  const e = await prov.post('/api/provider/me/experiences', { ...EXPERIENCE, category_code: 'artesania', title: 'Taller de tejido' });
  assert.equal((await prov.post(`/api/provider/me/experiences/${e.data.id}/publish`)).status, 200);
  for (const code of blocking) await submitEvidence(prov, rm, code);
  rm = await roadmap(prov);
  await approveAll(await t.login('revisor@demo.local'), rm, blocking);
  const trust = (await prov.get('/api/provider/me')).data.trust;
  assert.equal(trust.level, 'on_the_way');
  assert.equal(trust.gateOk, true, 'cumple lo obligatorio de su actividad');
  assert.ok(trust.score < 75, 'pero le falta puntaje para ser Formalizado');
  // Tampoco hay restricción por categoría
  const e2 = await prov.post('/api/provider/me/experiences', { ...EXPERIENCE, category_code: 'nautica', title: 'Paseo en lancha' });
  assert.equal((await prov.post(`/api/provider/me/experiences/${e2.data.id}/publish`)).status, 200);
});

test('un documento vencido baja el nivel pero NO retira al vendedor del catálogo', async () => {
  const pid = (await t.db.get("SELECT id FROM provider_profiles WHERE business_name = 'Caminantes de Crespo (demo)'")).id;
  assert.equal((await t.db.get('SELECT trust_level FROM provider_profiles WHERE id = ?', pid)).trust_level, 'formalized');
  const rule = (await t.db.get("SELECT id FROM requirement_rules WHERE code = 'GUIA-RNT'")).id;
  await t.db.run('UPDATE provider_compliance_items SET expires_at = ? WHERE provider_id = ? AND rule_id = ?', new Date(Date.now() - 1000).toISOString(), pid, rule);
  const { recomputeProvider } = await import('../server/modules/requirements.js');
  await recomputeProvider(t.db, pid, null);
  const exp = await t.db.get('SELECT status FROM experiences WHERE provider_id = ?', pid);
  assert.equal(exp.status, 'published');
  assert.notEqual((await t.db.get('SELECT trust_level FROM provider_profiles WHERE id = ?', pid)).trust_level, 'formalized');
  assert.ok((await t.client().get('/api/experiences?zone=Crespo')).data.items.length > 0);
  assert.equal((await t.client().get(`/api/providers/${pid}`)).status, 200);
});

test('la suspensión administrativa sí retira al vendedor del catálogo y del QR', async () => {
  const admin = await t.login('admin@test.local', 'admin-password-123');
  const p = await t.db.get("SELECT id, qr_token FROM provider_profiles WHERE business_name = 'Muros que Hablan Getsemaní (demo)'");
  assert.equal((await admin.post(`/api/admin/providers/${p.id}/suspension`, { suspend: true, reason: 'Denuncia confirmada por la Secretaría.' })).status, 200);
  assert.equal((await t.client().get('/api/experiences?zone=Getsemaní')).data.items.length, 0);
  assert.equal((await t.client().get(`/api/providers/${p.id}`)).status, 404);
  const v = await t.client().get(`/api/verify/${p.qr_token}`);
  assert.equal(v.data.valid, false);
  assert.equal((await admin.post(`/api/admin/providers/${p.id}/suspension`, { suspend: false, reason: 'Resuelto tras revisión de la denuncia.' })).status, 200);
  assert.equal((await t.client().get(`/api/providers/${p.id}`)).status, 200);
});

test('un cambio de regla queda versionado, auditado y exige nueva revisión (el nivel baja, el catálogo no)', async () => {
  const admin = await t.login('admin@test.local', 'admin-password-123');
  const r = await admin.post('/api/admin/rules/GEN-TRANSPARENCIA/versions', { reason: 'Se agrega exigencia de detallar costos adicionales.', requires_rereview: true, changes: { description: 'Nueva descripción de la declaración de transparencia.' } });
  assert.equal(r.status, 200);
  assert.equal(r.data.version, 2);
  const versions = (await t.db.all("SELECT version FROM requirement_rule_versions rv JOIN requirement_rules r ON r.id = rv.rule_id WHERE r.code = 'GEN-TRANSPARENCIA' ORDER BY version")).map((x) => x.version);
  assert.deepEqual(versions, [1, 2]);
  assert.ok((await t.db.get("SELECT 1 FROM audit_logs WHERE action = 'rule.version_created' AND entity_id = 'GEN-TRANSPARENCIA'")));
  const approvedLeft = (await t.db.get("SELECT COUNT(*) n FROM provider_compliance_items i JOIN requirement_rules r ON r.id = i.rule_id WHERE r.code = 'GEN-TRANSPARENCIA' AND i.status = 'approved'")).n;
  assert.equal(approvedLeft, 0);
  assert.equal((await t.db.get("SELECT COUNT(*) n FROM provider_profiles WHERE trust_level = 'formalized'")).n, 0, 'nadie sigue Formalizado hasta la nueva revisión');
  assert.ok((await t.client().get('/api/experiences')).data.items.length > 0, 'el catálogo no se vacía');
  // Historial inmutable
  await assert.rejects(() => t.db.run('UPDATE requirement_rule_versions SET name = ? WHERE version = 1', 'x'), /solo inserción/);
  await assert.rejects(() => t.db.run('DELETE FROM audit_logs'), /solo inserción/);
  await assert.rejects(() => t.db.run('DELETE FROM evidence_reviews'), /solo inserción/);
  // Marcar como legal verificada exige URL oficial
  const bad = await admin.post('/api/admin/rules/NAUT-TRIPULACION/versions', { reason: 'Intento de marcar verificada sin fuente', changes: { classification: 'legal_verified' } });
  assert.equal(bad.status, 400);
});

test('ninguna ruta de API permite pagos ni captura de datos financieros', async () => {
  const routes = t.app.routes().join('\n');
  assert.doesNotMatch(routes, /pay|checkout|cart|card|wallet|balance|refund|bank|tarjeta|pago/i);
  for (const url of ['/api/payments', '/api/checkout', '/api/cart']) assert.equal((await t.client().post(url, {})).status, 404);
  const cols = await t.db.all("SELECT table_name, column_name FROM information_schema.columns WHERE table_schema = current_schema()");
  // Única excepción: experiences.payment_methods, que solo guarda códigos informativos (cash, transfer, card) de cómo
  // acepta el vendedor que le paguen. No hay datos financieros ni se procesa ningún pago.
  assert.doesNotMatch(cols.map((x) => `${x.table_name}.${x.column_name}`).filter((c) => c !== 'experiences.payment_methods').join('\n'), /card|cvv|iban|account_number|wallet|balance|payment|pago/i);
  // Campos financieros enviados se descartan
  const c = t.client();
  const r = await c.post('/api/auth/register', { email: 'pago@test.local', password: 'clave-segura-1', display_name: 'Pago', accept_privacy: true, card_number: '4111111111111111' });
  assert.equal(r.status, 200);
  assert.doesNotMatch(JSON.stringify((await t.db.get("SELECT * FROM users WHERE email = 'pago@test.local'"))), /4111/);
});

test('una solicitud nunca se presenta como reserva confirmada ni pago', async () => {
  const { REQUEST_STATUS_LABELS, REQUEST_DISCLAIMER } = await import('../server/modules/contact-requests.js');
  const all = Object.values(REQUEST_STATUS_LABELS).join(' ').toLowerCase();
  assert.doesNotMatch(all, /pago exitoso|compra confirmada|reserva pagada|reserva confirmada/);
  assert.match(REQUEST_DISCLAIMER, /No es una reserva confirmada/);
  const check = (await t.db.all("SELECT pg_get_constraintdef(oid) AS def FROM pg_constraint WHERE conrelid = 'contact_requests'::regclass AND contype = 'c'")).map((r) => r.def).join(' ');
  assert.match(check, /sent/);
  assert.doesNotMatch(check, /'paid'|'confirmed'/);
});

test('validaciones, sesión, CSRF, archivos y estados inconsistentes', async () => {
  const anon = t.client();
  assert.equal((await anon.get('/api/provider/me')).status, 401);
  assert.equal((await anon.post('/api/auth/register', { email: 'malo', password: '1', display_name: '', accept_privacy: true })).status, 400);
  assert.equal((await anon.post('/api/auth/register', { email: 'turista@demo.local', password: 'clave-segura-1', display_name: 'Duplicado', accept_privacy: true })).status, 409);
  assert.equal((await anon.post('/api/auth/register', { email: 'x@test.local', password: 'clave-segura-1', display_name: 'Sin consentimiento', accept_privacy: false })).status, 400);
  assert.equal((await anon.post('/api/auth/login', { email: 'turista@demo.local', password: 'incorrecta' })).status, 401);
  // JSON inválido
  assert.equal((await anon.req('POST', '/api/auth/login', Buffer.from('{malo'), { 'Content-Type': 'application/json' })).status, 400);

  const tourist = await t.login('turista@demo.local');
  // CSRF obligatorio con sesión
  assert.equal((await tourist.req('POST', '/api/notifications/read', {}, { 'X-CSRF-Token': '' })).status, 403);
  assert.equal((await tourist.req('POST', '/api/notifications/read', {}, { Origin: 'https://evil.example' })).status, 403);
  // Sesión expirada
  (await t.db.run('UPDATE sessions SET expires_at = ? WHERE user_id = (SELECT id FROM users WHERE email = ?)', new Date(Date.now() - 1000).toISOString(), 'turista@demo.local'));
  const exp = await tourist.get('/api/me/requests');
  assert.equal(exp.status, 401);
  assert.match(exp.data.error, /expiró/);

  // Archivos: tipo falso, tamaño excesivo, vacío
  const prov = await newProvider(t, { email: 'archivos@test.local', activities: ['artesania'], answers: { operates_as_business: 'no', has_rnt: 'no' } });
  const rm = await roadmap(prov);
  const item = itemByCode(rm, 'GEN-IDENT').item_id;
  const html = Buffer.from('<html><script>alert(1)</script></html>');
  assert.equal((await prov.post(`/api/provider/me/items/${item}/evidence`, html, { 'Content-Type': 'application/pdf' })).status, 415);
  assert.equal((await prov.post(`/api/provider/me/items/${item}/evidence`, PNG, { 'Content-Type': 'application/pdf' })).status, 415, 'tipo declarado no coincide');
  const big = Buffer.concat([PDF, Buffer.alloc(5 * 1024 * 1024 + 10)]);
  assert.equal((await prov.post(`/api/provider/me/items/${item}/evidence`, big, { 'Content-Type': 'application/pdf' })).status, 413);
  assert.equal((await prov.post(`/api/provider/me/items/${item}/evidence`, Buffer.alloc(0), { 'Content-Type': 'application/pdf' })).status, 400);
  assert.equal((await prov.post(`/api/provider/me/items/${item}/evidence`, PNG, { 'Content-Type': 'image/png' })).status, 200);
  assert.equal((await prov.post(`/api/provider/me/items/${item}/evidence`, PNG, { 'Content-Type': 'image/png' })).status, 409, 'ya está en revisión');
  // Declaración en un requisito de archivo
  assert.equal((await prov.post(`/api/provider/me/items/${item}/declaration`, { accept: true })).status, 409);
  // Ítem de otro prestador
  const other = (await t.db.get('SELECT id FROM provider_compliance_items WHERE provider_id = 1 LIMIT 1')).id;
  assert.equal((await prov.post(`/api/provider/me/items/${other}/declaration`, { accept: true })).status, 404);

  // Solicitudes duplicadas y transiciones inválidas
  const t2 = await t.login('turista@demo.local');
  const anyPublished = (await t.db.get("SELECT e.id FROM experiences e JOIN provider_profiles p ON p.id = e.provider_id WHERE e.status = 'published' AND p.status IN ('eligible','published') LIMIT 1"));
  if (anyPublished) {
    const a = await t2.post(`/api/experiences/${anyPublished.id}/requests`, { group_size: 2, message: 'Primera', accept_contact_policy: true });
    assert.equal(a.status, 200);
    assert.equal((await t2.post(`/api/experiences/${anyPublished.id}/requests`, { group_size: 2, message: 'Duplicada', accept_contact_policy: true })).status, 409);
    assert.equal((await t2.post(`/api/requests/${a.data.request.id}/action`, { action: 'accept' })).status, 403, 'el turista no acepta');
    assert.equal((await t2.post(`/api/requests/${a.data.request.id}/action`, { action: 'cancel' })).status, 200);
    assert.equal((await t2.post(`/api/requests/${a.data.request.id}/action`, { action: 'cancel' })).status, 409, 'estado inconsistente');
  }
  // Solicitud ajena no se revela
  const foreign = (await t.db.get('SELECT id FROM contact_requests WHERE tourist_id <> (SELECT id FROM users WHERE email = ?) LIMIT 1', 'turista@demo.local'));
  assert.equal((await t2.get(`/api/requests/${foreign.id}`)).status, 404);
  // Experiencia inexistente
  assert.equal((await t.client().get('/api/experiences/99999')).status, 404);
  assert.equal((await t.client().get('/api/experiences/abc')).status, 400);
});

test('el administrador elimina experiencias: se borra la que no tiene historial y se archiva la que sí', async () => {
  const admin = await t.login('admin@test.local', 'admin-password-123');
  const free = await t.db.get('SELECT id FROM experiences e WHERE NOT EXISTS (SELECT 1 FROM contact_requests c WHERE c.experience_id = e.id) AND NOT EXISTS (SELECT 1 FROM reviews r WHERE r.experience_id = e.id) ORDER BY id LIMIT 1');
  const used = await t.db.get('SELECT DISTINCT experience_id AS id FROM contact_requests ORDER BY experience_id LIMIT 1');
  assert.equal((await t.client().post(`/api/admin/experiences/${free.id}/delete`, {})).status === 200, false, 'sin sesión no puede');
  const r1 = await admin.post(`/api/admin/experiences/${free.id}/delete`, {});
  assert.equal(r1.status, 200);
  assert.equal(r1.data.archived, false);
  assert.equal(await t.db.get('SELECT 1 FROM experiences WHERE id = ?', free.id), undefined);
  const r2 = await admin.post(`/api/admin/experiences/${used.id}/delete`, {});
  assert.equal(r2.status, 200);
  assert.equal(r2.data.archived, true);
  assert.equal((await t.db.get('SELECT status FROM experiences WHERE id = ?', used.id)).status, 'archived');
});
