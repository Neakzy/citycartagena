// Internacionalización ES/EN elegida por el usuario.
// - Español es el idioma base: las vistas se escriben en español.
// - En inglés, un observador traduce textos, placeholders y etiquetas accesibles usando el diccionario
//   (frases exactas) y patrones (frases con datos variables). Lo que no esté en el diccionario se deja
//   en español: el contenido escrito por prestadores (fichas, reseñas) se muestra en su idioma original.
import { EN } from './i18n-en.js';
import { EN_PATTERNS } from './i18n-patterns-en.js';

const KEY = 'cc_lang';
const SUPPORTED = ['es', 'en'];
let lang = SUPPORTED.includes(localStorage.getItem(KEY)) ? localStorage.getItem(KEY) : 'es';

export const getLang = () => lang;

export function setLang(next) {
  if (!SUPPORTED.includes(next) || next === lang) return;
  localStorage.setItem(KEY, next);
  location.reload(); // recarga para reconstruir todo en el idioma elegido
}

/** Traduce una cadena completa (con soporte de {variables}). */
export function t(text, vars) {
  let out = text;
  if (lang === 'en') out = translateString(text) ?? text;
  if (vars) out = out.replace(/\{(\w+)\}/g, (_, k) => (vars[k] ?? `{${k}}`));
  return out;
}

function translateString(s) {
  if (Object.prototype.hasOwnProperty.call(EN, s)) return EN[s];
  for (const [re, rep] of EN_PATTERNS) {
    if (!re.test(s)) continue;
    // Patrones anclados reemplazan; los no anclados (frases compuestas) reciben la frase completa
    const out = re.source.startsWith('^') ? s.replace(re, rep) : rep(s);
    if (out !== s) return out;
  }
  return null;
}

/** Traduce un texto preservando espacios al inicio y al final. */
function translateRaw(raw) {
  const trimmed = raw.trim();
  if (!trimmed || !/[A-Za-zÁÉÍÓÚáéíóúñÑ]/.test(trimmed)) return null;
  const tr = translateString(trimmed.replace(/\s+/g, ' '));
  if (tr == null) return null;
  const lead = raw.match(/^\s*/)[0];
  const trail = raw.match(/\s*$/)[0];
  return lead + tr + trail;
}

const ATTRS = ['placeholder', 'aria-label', 'title', 'alt'];

export function translateTree(root) {
  if (lang === 'es' || !root) return;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode: (n) => (n.parentElement && !n.parentElement.closest('script,style,[data-no-i18n]') ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT),
  });
  const nodes = [];
  while (walker.nextNode()) nodes.push(walker.currentNode);
  for (const n of nodes) {
    const tr = translateRaw(n.nodeValue);
    if (tr != null && tr !== n.nodeValue) n.nodeValue = tr;
  }
  const els = root.nodeType === 1 ? [root, ...root.querySelectorAll('*')] : [];
  for (const el of els) {
    for (const a of ATTRS) {
      const v = el.getAttribute(a);
      if (!v) continue;
      const tr = translateRaw(v);
      if (tr != null && tr !== v) el.setAttribute(a, tr);
    }
  }
}

/** Activa la traducción automática de todo lo que se renderice en la página. */
export function startI18n() {
  document.documentElement.lang = lang;
  if (lang === 'es') return;
  document.title = t(document.title);
  const meta = document.querySelector('meta[name=description]');
  if (meta) meta.setAttribute('content', t(meta.getAttribute('content')));
  translateTree(document.body);
  let pending = false;
  const obs = new MutationObserver(() => {
    if (pending) return;
    pending = true;
    queueMicrotask(() => { pending = false; obs.disconnect(); translateTree(document.body); obs.observe(document.body, OPTS); });
  });
  const OPTS = { childList: true, subtree: true, characterData: true };
  obs.observe(document.body, OPTS);
}

/** Cabecera Accept-Language para la API (el asistente responde en el idioma elegido). */
export const langHeader = () => ({ 'Accept-Language': lang });
