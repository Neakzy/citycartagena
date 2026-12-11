// Utilidades de interfaz. Toda interpolación en `html` se escapa (prevención de XSS).
import { getLang } from './i18n.js';
const LOCALE = () => (getLang() === 'en' ? 'en-US' : 'es-CO');
const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ESC[c]);

class Raw { constructor(s) { this.s = s; } toString() { return this.s; } }
export const raw = (s) => new Raw(s);

/** Plantilla segura: los valores se escapan salvo que sean raw() o arrays de raw. */
export function html(strings, ...values) {
  let out = '';
  strings.forEach((s, i) => {
    out += s;
    if (i < values.length) {
      const v = values[i];
      if (v instanceof Raw) out += v.s;
      else if (Array.isArray(v)) out += v.map((x) => (x instanceof Raw ? x.s : esc(x))).join('');
      else if (v === false || v === null || v === undefined) out += '';
      else out += esc(v);
    }
  });
  return raw(out);
}

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

export function render(target, tpl) { target.innerHTML = String(tpl); }

export const cop = (n) => `$${Number(n).toLocaleString('es-CO')}`;
export const hours = (m) => (m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}` : `${m} min`);
export const date = (iso) => (iso ? new Date(iso).toLocaleDateString(LOCALE(), { day: 'numeric', month: 'short', year: 'numeric' }) : '—');
export const dateTime = (iso) => (iso ? new Date(iso).toLocaleString(LOCALE(), { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—');

export function toast(message, kind = 'ok') {
  const el = document.createElement('div');
  el.className = `toast toast-${kind}`;
  el.setAttribute('role', kind === 'error' ? 'alert' : 'status');
  el.textContent = message;
  document.body.appendChild(el);
  setTimeout(() => el.classList.add('show'), 10);
  setTimeout(() => { el.classList.remove('show'); setTimeout(() => el.remove(), 300); }, 4200);
}

/** Lee un formulario a objeto. data-type="int|bool" convierte tipos. */
export function formData(form) {
  const out = {};
  for (const el of form.elements) {
    if (!el.name || el.disabled) continue;
    if (el.type === 'checkbox' && el.dataset.group) { (out[el.name] ||= []); if (el.checked) out[el.name].push(el.value); continue; }
    if (el.type === 'checkbox') { out[el.name] = el.checked; continue; }
    if (el.type === 'radio') { if (el.checked) out[el.name] = el.value; continue; }
    if (el.type === 'file') continue;
    let v = el.value;
    if (el.dataset.type === 'int') v = v === '' ? undefined : Number(v);
    if (v === '') v = undefined;
    out[el.name] = v;
  }
  return out;
}

/** Muestra errores de validación del servidor junto a cada campo. */
export function showErrors(form, err) {
  $$('.field-error', form).forEach((e) => e.remove());
  $$('[aria-invalid]', form).forEach((e) => e.removeAttribute('aria-invalid'));
  const box = $('.form-error', form);
  if (box) { box.textContent = err.message; box.hidden = false; box.focus?.(); }
  for (const [k, msg] of Object.entries(err.details || {})) {
    const input = form.elements[k];
    const el = input instanceof RadioNodeList ? input[0] : input;
    if (!el) continue;
    el.setAttribute('aria-invalid', 'true');
    const p = document.createElement('p');
    p.className = 'field-error';
    p.textContent = msg;
    (el.closest('.field') || el.parentElement).appendChild(p);
  }
}

export async function submitting(form, fn) {
  const btn = $('button[type=submit]', form);
  const box = $('.form-error', form);
  if (box) box.hidden = true;
  if (btn) { btn.disabled = true; btn.dataset.label = btn.textContent; btn.textContent = 'Enviando…'; }
  try { return await fn(); } catch (e) { showErrors(form, e); return undefined; } finally {
    if (btn) { btn.disabled = false; btn.textContent = btn.dataset.label; }
  }
}

// ── Etiquetas con significado preciso ──
export const PROVIDER_STATUS = {
  draft: ['Sin diagnóstico', 'muted'],
  diagnosis_completed: ['Diagnóstico completado', 'info'],
  in_progress: ['Avanzando', 'info'],
  under_review: ['Evidencias en revisión', 'warn'],
  corrections_required: ['Requiere correcciones', 'danger'],
  eligible: ['Cumple lo obligatorio', 'ok'],
  published: ['Cumple lo obligatorio', 'ok'],
  suspended: ['Suspendido', 'danger'],
};
// Niveles de confianza del vendedor (lo que la plataforma revisó; no es una certificación del Estado)
export const TRUST_LEVEL = {
  registered: ['Registrado', 'muted'],
  verified: ['Verificado', 'info'],
  on_the_way: ['En camino', 'warn'],
  formalized: ['Formalizado', 'ok'],
};
export const TRUST_DESC = {
  registered: 'Vendedor registrado, aún sin verificar su identidad: confirma precios y condiciones directamente con él.',
  verified: 'La plataforma revisó su identidad.',
  on_the_way: 'Identidad verificada y avanzando en sus registros.',
  formalized: 'Tiene los registros que aplican a su actividad, revisados por la plataforma.',
};
export const ITEM_STATUS = {
  pending: ['Pendiente', 'muted'],
  submitted: ['Enviado · en revisión', 'warn'],
  approved: ['Revisado y aprobado por la plataforma', 'ok'],
  rejected: ['Rechazado', 'danger'],
  corrections_required: ['Requiere corrección', 'danger'],
  expired: ['Vencido', 'danger'],
  review_required: ['Revisión adicional (regla cambió)', 'warn'],
  not_applicable: ['No aplica', 'muted'],
  informative: ['Informativo', 'muted'],
};
export const LEVEL = { mandatory: 'Obligatorio para ser Formalizado', conditional: 'Condicional', recommended: 'Recomendado', informative: 'Informativo' };
export const CLASSIFICATION = {
  legal_verified: ['Obligación legal verificada en fuente oficial', 'ok'],
  internal_policy: ['Política interna de la plataforma', 'info'],
  design_recommendation: ['Recomendación', 'muted'],
  pending_legal_validation: ['Pendiente de validación jurídica', 'warn'],
};
export const REQUEST_STATUS_TONE = { sent: 'warn', responded: 'info', accepted: 'ok', rejected: 'danger', cancelled: 'muted', closed: 'ok' };

export const badge = (label, tone = 'muted') => html`<span class="badge badge-${tone}">${label}</span>`;
export const statusBadge = (map, key) => badge(...(map[key] || [key, 'muted']));

export function stars(avg, count) {
  if (!count) return html`<span class="rating muted">Sin reseñas aún</span>`;
  return html`<span class="rating" aria-label="${avg} de 5, ${count} reseñas">★ ${avg} <span class="muted">(${count} ${count === 1 ? 'reseña' : 'reseñas'})</span></span>`;
}

export const CATEGORY_TONE = { playas_islas: 'sea', gastronomia: 'coral', cultura_historia: 'ochre', naturaleza: 'green', deportes_aventura: 'sea', nautica: 'sea', comunitarias: 'purple', eventos: 'coral', artesania: 'ochre' };
export const cover = (code, label) => html`<div class="cover cover-${CATEGORY_TONE[code] || 'sea'}" aria-hidden="true"><span>${label}</span></div>`;

export function loading(target) { render(target, html`<div class="loading" role="status">Cargando…</div>`); }
export function errorBox(target, e) { render(target, html`<div class="card empty"><h2>No pudimos cargar esta página</h2><p>${e.message}</p><a class="btn" href="#/">Volver al inicio</a></div>`); }
