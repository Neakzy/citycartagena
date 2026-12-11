// Pruebas unitarias del motor de requisitos y elegibilidad de publicación (funciones puras).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ruleApplies, evaluate, canPublishCategory, effectiveStatus } from '../server/modules/requirements.js';

const R = (o) => ({ rule_id: o.id, code: o.code, activity_code: '*', level: 'mandatory', blocks_publication: 1, condition: null, version: 1, ...o });
const rules = [
  R({ id: 1, code: 'GEN-A' }),
  R({ id: 2, code: 'GEN-REC', level: 'recommended', blocks_publication: 0 }),
  R({ id: 3, code: 'GEN-INFO', level: 'informative', blocks_publication: 0 }),
  R({ id: 4, code: 'GAST-RNT', activity_code: 'gastronomia', level: 'conditional', condition: { question: 'gastro_rnt_threshold', in: ['yes', 'unsure'] } }),
  R({ id: 5, code: 'GAST-MAN', activity_code: 'gastronomia' }),
  R({ id: 6, code: 'NAUT-X', activity_code: 'nautica' }),
];
const approved = (rule_id, expires_at = null) => ({ rule_id, status: 'approved', expires_at });

test('un requisito obligatorio pendiente bloquea la publicación', async () => {
  const ev = evaluate({ rules, activities: ['gastronomia'], answers: { gastro_rnt_threshold: 'no' }, items: [] });
  assert.deepEqual(ev.generalBlockers, ['GEN-A']);
  assert.equal(ev.byActivity.gastronomia.eligible, false);
  assert.equal(canPublishCategory(ev, 'gastronomia').ok, false);
});

test('un requisito que no aplica no bloquea indebidamente', async () => {
  const ev = evaluate({ rules, activities: ['gastronomia'], answers: { gastro_rnt_threshold: 'no' }, items: [approved(1), approved(5)] });
  const gastRnt = ev.results.find((r) => r.code === 'GAST-RNT');
  const naut = ev.results.find((r) => r.code === 'NAUT-X');
  assert.equal(gastRnt.applies, false);
  assert.equal(gastRnt.blocking, false);
  assert.equal(naut.status, 'not_applicable');
  assert.equal(ev.byActivity.gastronomia.eligible, true);
  assert.equal(canPublishCategory(ev, 'gastronomia').ok, true);
});

test('recomendados e informativos nunca bloquean', async () => {
  const ev = evaluate({ rules, activities: [], answers: {}, items: [approved(1)] });
  assert.equal(ev.results.find((r) => r.code === 'GEN-REC').blocking, false);
  assert.equal(ev.results.find((r) => r.code === 'GEN-INFO').blocking, false);
  assert.deepEqual(ev.generalBlockers, []);
});

test('respuesta "no estoy seguro" aplica la regla y la marca para asesoría', async () => {
  const r = ruleApplies(rules[3], ['gastronomia'], { gastro_rnt_threshold: 'unsure' });
  assert.equal(r.applies, true);
  assert.equal(r.needsAdvice, true);
});

test('sin respuesta, la regla condicional aplica (criterio conservador)', async () => {
  assert.equal(ruleApplies(rules[3], ['gastronomia'], {}).applies, true);
});

test('una evidencia aprobada pero vencida bloquea', async () => {
  const past = new Date(Date.now() - 86400_000).toISOString();
  assert.equal(effectiveStatus({ status: 'approved', expires_at: past }), 'expired');
  const ev = evaluate({ rules, activities: ['gastronomia'], answers: { gastro_rnt_threshold: 'no' }, items: [approved(1, past), approved(5)] });
  assert.deepEqual(ev.generalBlockers, ['GEN-A']);
  assert.equal(canPublishCategory(ev, 'gastronomia').ok, false);
});

test('rechazo o corrección también bloquean', async () => {
  for (const status of ['rejected', 'corrections_required', 'submitted', 'review_required']) {
    const ev = evaluate({ rules, activities: [], answers: {}, items: [{ rule_id: 1, status }] });
    assert.deepEqual(ev.generalBlockers, ['GEN-A'], status);
  }
});

test('la habilitación es por actividad: cumplir gastronomía no habilita náutica', async () => {
  const ev = evaluate({ rules, activities: ['gastronomia', 'nautica'], answers: { gastro_rnt_threshold: 'no' }, items: [approved(1), approved(5)] });
  assert.equal(canPublishCategory(ev, 'gastronomia').ok, true);
  assert.equal(canPublishCategory(ev, 'nautica').ok, false);
  assert.equal(canPublishCategory(ev, 'guianza').ok, false, 'actividad no registrada');
});
