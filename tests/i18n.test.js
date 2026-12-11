// Cobertura del diccionario EN: textos del servidor que la interfaz muestra deben tener traducción.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EN } from '../public/js/i18n-en.js';
import { EN_PATTERNS } from '../public/js/i18n-patterns-en.js';
import { REQUEST_STATUS_LABELS, REQUEST_DISCLAIMER } from '../server/modules/contact-requests.js';
import { INITIAL_RULES } from '../database/seeds/rules.js';
import { ACTIVITIES, CATEGORIES, DIAGNOSIS_QUESTIONS } from '../server/modules/catalog.js';

function translate(s) {
  if (EN[s]) return EN[s];
  for (const [re, rep] of EN_PATTERNS) {
    if (!re.test(s)) continue;
    const out = re.source.startsWith('^') ? s.replace(re, rep) : rep(s);
    if (out !== s) return out;
  }
  return null;
}

test('estados y avisos de solicitudes tienen traducción', async () => {
  for (const label of Object.values(REQUEST_STATUS_LABELS)) assert.ok(EN[label], label);
  assert.ok(EN[REQUEST_DISCLAIMER]);
});

test('reglas, actividades, categorías y preguntas tienen traducción', async () => {
  for (const r of INITIAL_RULES) {
    assert.ok(EN[r.name.replace(/\s+/g, ' ').trim()], `${r.code}.name`);
    assert.ok(EN[r.why_text.replace(/\s+/g, ' ').trim()], `${r.code}.why_text`);
  }
  for (const a of ACTIVITIES) { assert.ok(EN[a.name], a.name); assert.ok(EN[a.description], a.description); }
  for (const c of CATEGORIES) assert.ok(EN[c.name], c.name);
  for (const q of DIAGNOSIS_QUESTIONS) { assert.ok(EN[q.text], q.text); assert.ok(EN[q.help], q.help); }
});

test('los patrones traducen frases con datos variables', async () => {
  assert.equal(translate('Mínimo 8 caracteres.'), 'At least 8 characters.');
  assert.equal(translate('Faltan requisitos obligatorios de la actividad: GUIA-RNT.'), 'Missing mandatory requirements for the activity: GUIA-RNT.');
  assert.equal(translate('— Explora, solicita y reseña'), '— Explores, requests and reviews');
  assert.equal(translate('$45.000 por persona · 2 h · La Boquilla'), '$45.000 per person · 2 h · La Boquilla');
  assert.equal(translate('Tu evidencia "Tarjeta profesional de guía de turismo" fue aprobada.'), 'Your evidence "Professional tour guide card" was approved.');
  assert.match(translate('No se puede publicar: Faltan requisitos generales obligatorios.'), /^Can't publish: General mandatory requirements are missing\.$/);
});
