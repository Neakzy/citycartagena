// Patrones ES→EN para frases con datos variables (mensajes del servidor, contadores, avisos).
import { EN } from './i18n-en.js';

// Traduce una frase: diccionario, luego patrones anclados (sin recursión en compuestos).
function tr(s) {
  const k = s.trim();
  if (Object.prototype.hasOwnProperty.call(EN, k)) return EN[k];
  for (const [re, rep] of EN_PATTERNS) {
    if (!re.source.startsWith('^') || !re.test(k)) continue;
    const out = k.replace(re, rep);
    if (out !== k) return out;
  }
  // "Nombre (Estado)" y listas separadas por comas
  const m = k.match(/^(.+) \(([^()]+)\)$/);
  if (m && (EN[m[1]] || EN[m[2]])) return `${EN[m[1]] || m[1]} (${EN[m[2]] || m[2]})`;
  if (k.includes(', ')) { const ps = k.split(', '); if (ps.some((x) => EN[x])) return ps.map((x) => EN[x] || x).join(', '); }
  return s;
}
// Traduce cada parte de una frase compuesta con separadores (" · ", " — ", "; ").
const parts = (s, sep) => s.split(sep).map((p) => { const lead = p.match(/^\s*/)[0]; return lead + tr(p); }).join(sep);
const STATUS_WORD = { aprobada: 'approved', rechazada: 'rejected', 'requiere correcciones': 'needs corrections' };

export const EN_PATTERNS = [
  // ── Validación y errores del servidor ──
  [/^Mínimo (\d+) caracteres\.$/, 'At least $1 characters.'],
  [/^Máximo (\d+) caracteres\.$/, 'At most $1 characters.'],
  [/^Debe ser al menos (\d+)\.$/, 'Must be at least $1.'],
  [/^Debe ser como máximo (\d+)\.$/, 'Must be at most $1.'],
  [/^Selecciona al menos (\d+)\.$/, 'Select at least $1.'],
  [/^Demasiados intentos\. Intenta de nuevo en (\d+) s\.$/, 'Too many attempts. Try again in $1 s.'],
  [/^El contenido supera el límite de ([\d.]+) MB\.$/, 'The content exceeds the $1 MB limit.'],
  [/^Faltan requisitos obligatorios de la actividad: (.+)\.$/, 'Missing mandatory requirements for the activity: $1.'],
  [/^No se puede publicar: (.+)$/, (_, r) => `Can't publish: ${tr(r)}`],
  [/^No publicable aún: (.+)$/, (_, r) => `Not publishable yet: ${tr(r)}`],
  [/^No puedes cambiar a esta categoría mientras esté publicada: (.+)$/, (_, r) => `You can't switch to this category while it's published: ${tr(r)}`],
  [/^Suspensión automática: (.+)$/, (_, r) => `Automatic suspension: ${tr(r)}`],
  [/^Suspendida por administración: (.+)$/, 'Suspended by the administration: $1'],
  [/^La regla cambió \(v(\d+)\): (.+)$/, 'The rule changed (v$1): $2'],
  // ── Avisos (notificaciones) ──
  [/^Nueva solicitud de contacto para "(.+)"\.$/, 'New contact request for "$1".'],
  [/^Actualización en la solicitud "(.+)": (.+)$/, (_, a, b) => `Update on the request "${a}": ${tr(b)}`],
  [/^Recibiste una reseña para "(.+)"\.$/, 'You received a review for "$1".'],
  [/^Tu evidencia "(.+)" fue (aprobada|rechazada|requiere correcciones)\.(?: Motivo: (.+))?$/, (_, n, st, m) => `Your evidence "${tr(n)}" was ${STATUS_WORD[st]}.${m ? ` Reason: ${m}` : ''}`],
  [/^Tu evidencia "(.+)" venció\. Súbela de nuevo para mantener tus publicaciones\.$/, (_, n) => `Your evidence "${tr(n)}" expired. Upload it again to keep your listings.`],
  [/^Tu experiencia "(.+)" se suspendió: (.+)$/, (_, n, r) => `Your experience "${n}" was suspended: ${tr(r)}`],
  [/^Tu experiencia "(.+)" fue suspendida: (.+)$/, 'Your experience "$1" was suspended: $2'],
  [/^Nueva evidencia por revisar: (.+)$/, 'New evidence to review: $1'],
  [/^Un requisito cambió y tu evidencia debe revisarse de nuevo: (.+)$/, (_, n) => `A requirement changed and your evidence must be reviewed again: ${tr(n)}`],
  [/^Tu perfil fue suspendido: (.+)$/, 'Your profile was suspended: $1'],
  // ── Interfaz ──
  [/^Hola, (.+)\.$/, 'Hi, $1.'],
  [/^(\d+) experiencias? publicadas?$/, (_, n) => `${n} published experience${n === '1' ? '' : 's'}`],
  [/^experiencia publicada$/, 'published experience'],
  [/^experiencias publicadas$/, 'published experiences'],
  [/^\((\d+) (reseña|reseñas)\)$/, (_, n) => `(${n} review${n === '1' ? '' : 's'})`],
  [/^([\d.]+) de 5, (\d+) reseñas$/, '$1 out of 5, $2 reviews'],
  [/^\((\d+) demo\)$/, '($1 demo)'],
  [/^\((\d+) comunitarias\)$/, '($1 community)'],
  [/^\((\d+) sin responder\)$/, '($1 unanswered)'],
  [/^\(([\d—]+)% respondidas\)$/, '($1% answered)'],
  [/^Calificación \((\d+) reseñas\)$/, 'Rating ($1 reviews)'],
  [/^(\d+) de (\d+) requisitos aplicables aprobados\.$/, '$1 of $2 applicable requirements approved.'],
  [/^— faltan: (.+)$/, '— missing: $1'],
  [/^Por qué aparece aquí: (.+)$/, (_, r) => `Why it appears here: ${parts(r, ' · ')}`],
  [/^Por qué: (.+)$/, (_, r) => `Why: ${parts(r, '; ')}`],
  [/^Revisado el (.+?)(?: · vigente según evidencia hasta (.+?))?(?: · Autoridad\/fuente: (.+))?$/, (_, d, v, a) => `Reviewed on ${d}${v ? ` · valid per evidence until ${v}` : ''}${a ? ` · Authority/source: ${tr(a)}` : ''}`],
  [/^Historial \((\d+) envíos?, (\d+) revisi(?:ón|ones)\)$/, (_, a, b) => `History (${a} submission${a === '1' ? '' : 's'}, ${b} review${b === '1' ? '' : 's'})`],
  [/^Revisión: (.+)$/, (_, r) => `Review: ${parts(r, ' · ')}`],
  [/^(\d+) persona\(s\)$/, '$1 person(s)'],
  [/^(\d+) personas$/, '$1 people'],
  [/^(\d+) (experiencia|experiencias)$/, (_, n) => `${n} experience${n === '1' ? '' : 's'}`],
  [/^(\d+) (experiencia|experiencias) · (\d+) comunitaria\(s\)$/, (_, n, __, c) => `${n} experience${n === '1' ? '' : 's'} · ${c} community`],
  [/^Prestadores \((\d+) demo\)$/, 'Providers ($1 demo)'],
  [/^Solicitudes \(([\d—]+)% respondidas\)$/, 'Requests ($1% answered)'],
  [/^Regla actualizada a v(\d+)\. Prestadores afectados: (\d+)\.$/, 'Rule updated to v$1. Affected providers: $2.'],
  [/^Listo: enviaste la solicitud #(\d+)\. (.+)$/, (_, n, d) => `Done: you sent request #${n}. ${tr(d)}`],
  [/^Solicitud #(\d+)$/, 'Request #$1'],
  [/^Esperando desde (.+)$/, 'Waiting since $1'],
  [/^(.+) · actualizada (.+)$/, '$1 · updated $2'],
  [/^Siguiente paso: (.+)$/, (_, r) => `Next step: ${tr(r)}`],
  [/^— (.+)$/, (_, r) => `— ${tr(r)}`],
  [/^Última actualización de la ficha: (.+)$/, 'Listing last updated: $1'],
  [/^Fuente \/ nota editorial: (.+)$/, 'Source / editorial note: $1'],
  [/^Actualizado: (.+)$/, 'Updated: $1'],
  [/^Vigente según la evidencia hasta (.+)\. Te avisaremos antes de que venza\.$/, 'Valid according to the evidence until $1. We will notify you before it expires.'],
  [/^Requisitos que no te aplican \((\d+)\)$/, "Requirements that don't apply to you ($1)"],
  [/^esperando desde (.+)$/, 'waiting since $1'],
  [/^(\d+)\/(\d+) requisitos aprobados$/, '$1/$2 requirements approved'],
  [/^Requieren orientación \(respondió "no estoy seguro\/a"\): (.+)$/, (_, r) => `Need guidance (answered "not sure"): ${parts(r, '; ')}`],
  [/^versión (.+)$/, 'version $1'],
  [/^(\$[\d.]+) (por persona|por grupo|por hora|por actividad)$/, (_, p, u) => `${p} ${EN[u]}`],
  [/^Paso (\d+) de (\d+)$/, 'Step $1 of $2'],
  [/^Tu puntaje: (\d+)\/100$/, 'Your score: $1/100'],
  [/^Puntaje (\d+)\/100$/, 'Score $1/100'],
  [/^· nivel desde (.+)$/, '· level since $1'],
  [/^· vigente hasta (.+)$/, '· valid until $1'],
  [/^siguiente nivel: (.+)$/, (_, l) => `next level: ${tr(l)}`],
  [/^(.+)\. A confirmar directamente con el vendedor\.$/, '$1. To be confirmed directly with the vendor.'],
  [/^¡Subiste al nivel (.+)! Tu carnet ya lo muestra\.$/, (_, l) => `You moved up to level ${tr(l)}! Your badge already shows it.`],
  [/^Tu evidencia "(.+)" venció\. Renuévala para recuperar tus puntos\.$/, (_, n) => `Your evidence "${tr(n)}" expired. Renew it to recover your points.`],
  [/^Nuevo reporte sobre un vendedor: (.+)$/, 'New report about a vendor: $1'],
  [/^(.+) \(\+(\d+) puntos\)$/, (_, l, n) => `${tr(l)} (+${n} points)`],
  // ── Frases compuestas (cada parte se traduce si está en el diccionario o en un patrón) ──
  [/ · /, (s) => parts(s, ' · ')],
  [/ — /, (s) => parts(s, ' — ')],
  [/; /, (s) => parts(s, '; ')],
];
