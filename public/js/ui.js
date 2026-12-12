// Utilidades de interfaz. Toda interpolación en `html` se escapa (prevención de XSS).
import { getLang } from './i18n.js';
import { iconSvg, facadePattern, sealSvg } from './art.js';
import { MEDIA, srcset, CATEGORY_LOOK, hasImage } from './media.js';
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

/** Ventana de confirmación propia (los prompt()/confirm() del navegador a veces se bloquean). Devuelve el texto (si hay campo), true, o null si se cancela. */
export function askDialog({ title, text = '', field = null, min = 0, ok = 'Confirmar', danger = false }) {
  return new Promise((resolve) => {
    const d = document.createElement('dialog');
    d.className = 'ask-dialog';
    d.innerHTML = String(html`<form method="dialog"><h2>${title}</h2>${text ? html`<p>${text}</p>` : ''}
      ${field ? html`<label class="field"><span>${field}</span><textarea name="v" rows="3" maxlength="500" required></textarea></label><p class="small err" hidden></p>` : ''}
      <div class="actions"><button type="button" class="btn btn-ghost" data-no>Cancelar</button><button class="btn${danger ? ' btn-danger' : ''}" value="ok">${ok}</button></div></form>`);
    document.body.appendChild(d);
    const done = (v) => { d.close(); d.remove(); resolve(v); };
    d.querySelector('[data-no]').addEventListener('click', () => done(null));
    d.addEventListener('cancel', (ev) => { ev.preventDefault(); done(null); });
    d.querySelector('form').addEventListener('submit', (ev) => {
      ev.preventDefault();
      if (!field) return done(true);
      const v = d.querySelector('textarea').value.trim();
      if (v.length < min) { const e = d.querySelector('.err'); e.textContent = `Escribe al menos ${min} caracteres.`; e.hidden = false; return; }
      done(v);
    });
    d.showModal();
    d.querySelector('textarea')?.focus();
  });
}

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

export const icon = (name, size = 24, cls = '') => raw(iconSvg(name, size, cls));
export const seal = () => raw(sealSvg());

/** Foto optimizada con respaldo: si el archivo no existe, se oculta y se ve la ilustración de fondo. */
export function photo(base, alt = '', cls = '', sizes = '(max-width: 700px) 100vw, 50vw') {
  if (!hasImage(base)) return raw('');
  return html`<img class="ph ${cls}" src="${base}-960.webp" srcset="${srcset(base)}" sizes="${sizes}" alt="${alt}" loading="lazy" decoding="async">`;
}

/** Portada de una oferta: foto de la categoría (si existe) sobre un fondo ilustrado de la misma categoría. */
/** Portada de una oferta: la foto que subió el vendedor o, si no hay, una ilustración propia (nunca fotos ajenas). */
export function cover(code, label, { photoUrl = null, alt = '' } = {}) {
  const look = CATEGORY_LOOK[code] || CATEGORY_LOOK.gastronomia;
  return html`<div class="cover" data-cat="${code}"><span class="cover-art" aria-hidden="true">${raw(facadePattern(code.length))}${icon(look.icon, 56, 'cover-icon')}</span>${photoUrl ? html`<img class="ph cover-photo" src="${photoUrl}" alt="${alt}" loading="lazy" decoding="async">` : ''}<span class="cover-shade" aria-hidden="true"></span><span class="cover-chip">${label}</span></div>`;
}

/** Insignia de nivel de confianza con ícono. */
export const LEVEL_ICON = { registered: 'dot', verified: 'shield', on_the_way: 'flag', formalized: 'seal' };
export const levelBadge = (level) => html`<span class="lvl lvl-${level}">${icon(LEVEL_ICON[level] || 'dot', 14)}${(TRUST_LEVEL[level] || [level])[0]}</span>`;

// ── Formas de pago (informativo: la plataforma no procesa pagos) ──
export const PAYMENT_LABEL = { cash: 'Efectivo', transfer: 'Transferencia', card: 'Datáfono' };
const asList = (v) => (Array.isArray(v) ? v : String(v || '').split(',')).filter((c) => PAYMENT_LABEL[c]);
/** Texto claro para la ficha: "Efectivo y transferencia", "Todas: efectivo, transferencia y datáfono"… */
export function paymentText(v) {
  const l = asList(v);
  if (!l.length) return 'A confirmar con el vendedor';
  if (l.length === 3) return 'Todas: efectivo, transferencia y datáfono';
  if (l.length === 1) return `Solo ${PAYMENT_LABEL[l[0]].toLowerCase()}`;
  return l.map((c, i) => (i ? PAYMENT_LABEL[c].toLowerCase() : PAYMENT_LABEL[c])).join(' y ');
}
export const payChips = (v) => (asList(v).length ? html`<span class="pay-chips" aria-label="Formas de pago">${asList(v).map((c) => html`<span class="pay-chip">${PAYMENT_LABEL[c]}</span>`)}</span>` : '');
/** Casillas para que el vendedor marque cómo le pueden pagar. */
export const paymentFields = (selected = '') => html`<fieldset class="field"><legend>¿Cómo te pueden pagar?</legend>
  <div class="radio-row">${Object.entries(PAYMENT_LABEL).map(([c, l]) => html`<label class="pill"><input type="checkbox" name="payments" value="${c}" data-group="1" ${asList(selected).includes(c) ? raw('checked') : ''}> ${l}</label>`)}</div>
  <p class="small muted">Es solo información para el turista: la plataforma no cobra ni procesa pagos.</p></fieldset>`;
/** Convierte las casillas marcadas en el campo que espera el servidor. */
export const withPayments = (d) => { const { payments, ...rest } = d; return { ...rest, payment_methods: (payments || []).join(',') }; };

/** Estado de carga: esqueletos con brillo (se siente más rápido que un "Cargando…"). */
export function loading(target) {
  render(target, html`<div class="skeleton-page" role="status" aria-label="Cargando"><div class="sk sk-hero"></div><div class="sk-row"><div class="sk sk-card"></div><div class="sk sk-card"></div><div class="sk sk-card"></div></div></div>`);
}

/** Confeti ligero (24 piezas CSS) para momentos de logro. Respeta "reducir movimiento". */
export function celebrate(origin = document.body) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const colors = ['#ef6a4c', '#f5b83d', '#17b3a6', '#e0457b', '#2b8fb3', '#ffffff'];
  const box = document.createElement('div');
  box.className = 'confetti';
  box.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < 28; i += 1) {
    const p = document.createElement('i');
    p.style.setProperty('--x', `${Math.round((Math.random() - 0.5) * 520)}px`);
    p.style.setProperty('--y', `${-Math.round(180 + Math.random() * 280)}px`);
    p.style.setProperty('--r', `${Math.round(Math.random() * 720 - 360)}deg`);
    p.style.setProperty('--d', `${(0.9 + Math.random() * 0.9).toFixed(2)}s`);
    p.style.background = colors[i % colors.length];
    box.appendChild(p);
  }
  origin.appendChild(box);
  setTimeout(() => box.remove(), 2200);
}

/** Aparición al hacer scroll y contadores animados, para todo lo que se renderice dentro de `root`. */
export function startEffects(root) {
  document.documentElement.classList.add('js-fx');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const pending = new Set();
  // Revisa la posición al deslizar (no un "detector de entrada"): así, aunque un deslizamiento rápido se salte una tarjeta,
  // todo lo que está a la vista o ya quedó por encima se revela y nada se queda invisible.
  let queued = false;
  const check = () => {
    queued = false;
    const limit = innerHeight * 0.94;
    for (const el of pending) {
      if (el.getBoundingClientRect().top < limit) {
        pending.delete(el);
        el.classList.add('in');
        if (el.dataset.count !== undefined) countUp(el, reduce);
      }
    }
  };
  const later = () => { if (!queued) { queued = true; requestAnimationFrame(check); } };
  const scan = (node) => {
    if (node.nodeType !== 1) return;
    const list = node.matches?.('.reveal,[data-count]') ? [node] : [];
    list.push(...node.querySelectorAll('.reveal,[data-count]'));
    list.forEach((el, i) => {
      if (el.dataset.fx) return;
      el.dataset.fx = '1';
      if (reduce) { el.classList.add('in'); if (el.dataset.count !== undefined) el.textContent = el.dataset.count; return; }
      el.style.setProperty('--i', String(i % 8));
      pending.add(el);
    });
    later();
  };
  scan(root);
  setInterval(() => { if (pending.size) check(); }, 400); // respaldo: nada se queda invisible aunque el navegador retrase los eventos de scroll
  addEventListener('scroll', later, { passive: true });
  addEventListener('resize', later);
  new MutationObserver((ms) => ms.forEach((m) => m.addedNodes.forEach(scan))).observe(root, { childList: true, subtree: true });
}

function countUp(el, reduce) {
  const end = Number(el.dataset.count) || 0;
  if (reduce || end === 0) { el.textContent = String(end); return; }
  const t0 = performance.now();
  const dur = 1100;
  const tick = (t) => {
    const k = Math.min(1, (t - t0) / dur);
    el.textContent = String(Math.round(end * (1 - (1 - k) ** 3)));
    if (k < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

// Una foto que no existe se oculta y deja ver la ilustración (captura global: los eventos "error" no burbujean)
document.addEventListener('error', (e) => {
  const t = e.target;
  if (t && t.tagName === 'IMG' && t.classList.contains('ph')) t.classList.add('ph-missing');
}, true);

export function errorBox(target, e) { render(target, html`<div class="card empty"><h2>No pudimos cargar esta página</h2><p>${e.message}</p><a class="btn" href="#/">Volver al inicio</a></div>`); }
