// Ilustraciones y los íconos de CartagenaConecta, dibujados en SVG desde código (sin imágenes externas).
// Todo es decorativo (aria-hidden) salvo donde se indique. Sin dependencias ni imports.

// ───────────── Íconos (trazo, 24×24) ─────────────
const ICONS = {
  home: '<path d="M3 11l9-7.5L21 11v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  compass: '<circle cx="12" cy="12" r="9"/><path d="M15.6 8.4l-2.1 5.1-5.1 2.1 2.1-5.1z"/>',
  pin: '<path d="M12 21s7-6.2 7-11.5a7 7 0 1 0-14 0C5 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
  spark: '<path d="M11 3l1.9 5.6L18.5 10.5l-5.6 1.9L11 18l-1.9-5.6L3.5 10.5l5.6-1.9z"/><path d="M19 15l.8 2.2 2.2.8-2.2.8L19 21l-.8-2.2-2.2-.8 2.2-.8z"/>',
  store: '<path d="M4 9l1.6-5h12.8L20 9"/><path d="M4 9a2.67 2.67 0 0 0 5.33 0 2.67 2.67 0 0 0 5.34 0A2.67 2.67 0 0 0 20 9"/><path d="M5.5 12v8.5h13V12"/><path d="M10 20.5V15h4v5.5"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.6-3.6"/>',
  check: '<path d="M5 12.5l4.6 4.6L19 7.5"/>',
  qr: '<rect x="3" y="3" width="7" height="7" rx="1.2"/><rect x="14" y="3" width="7" height="7" rx="1.2"/><rect x="3" y="14" width="7" height="7" rx="1.2"/><path d="M14 14h3v3h-3zM20 14v3M14 20h3M20 20v1M17 17v3"/>',
  shield: '<path d="M12 3l8 3v6c0 4.5-3.2 8-8 9-4.8-1-8-4.5-8-9V6z"/><path d="M8.5 12l2.5 2.5 4.5-5"/>',
  star: '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>',
  bell: '<path d="M6 17v-6a6 6 0 1 1 12 0v6l1.5 2h-15z"/><path d="M10 21a2 2 0 0 0 4 0"/>',
  chat: '<path d="M4 20l1.3-4.2A8 8 0 1 1 8.2 18.8z"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  flag: '<path d="M5 21V4"/><path d="M5 4h11l-2 4 2 4H5"/>',
  seal: '<path d="M12 2.5l2.3 2 3-.2 1 2.9 2.6 1.7-1 3 1 3-2.6 1.7-1 2.9-3-.2-2.3 2-2.3-2-3 .2-1-2.9-2.6-1.7 1-3-1-3 2.6-1.7 1-2.9 3 .2z"/><path d="M8.6 12.2l2.4 2.4 4.4-4.8"/>',
  dot: '<circle cx="12" cy="12" r="6"/>',
  fish: '<path d="M3 12c2.8-4.6 8.6-5.6 13-2.6l4.5-2.4v10l-4.5-2.4C11.6 17.6 5.8 16.6 3 12z"/><circle cx="8" cy="11.3" r=".9"/>',
  boat: '<path d="M3 15h18l-2.6 4.5H5.6z"/><path d="M12 15V3.5l6.5 9.5"/><path d="M12 7.5L7 13"/>',
  beach: '<path d="M3 12a9 9 0 0 1 18 0z"/><path d="M12 12v8.5M8.5 20.5h7"/>',
  bag: '<path d="M5 8h14l-1 12.5H6z"/><path d="M9 8V6.5a3 3 0 0 1 6 0V8"/>',
  walk: '<circle cx="13" cy="4.5" r="1.8"/><path d="M10 21l2-6-2.5-2.5L11 8l3.5 2.5 2.5.5M10.5 9l-3 1.5M12 15l3.5 1.5L16 21"/>',
  drum: '<ellipse cx="12" cy="7" rx="7.5" ry="3"/><path d="M4.5 7v8c0 1.7 3.4 3 7.5 3s7.5-1.3 7.5-3V7"/><path d="M9 20.5l-1 1.5M15 20.5l1 1.5"/>',
  leaf: '<path d="M5 19c0-9 5-14 15-14 0 9-5 14-13 14"/><path d="M5 19c3-5 6-7.5 10-9.5"/>',
  camera: '<path d="M4 8h3l1.5-2.5h7L17 8h3v11H4z"/><circle cx="12" cy="13.5" r="3.5"/>',
  share: '<circle cx="6" cy="12" r="2.3"/><circle cx="17.5" cy="6" r="2.3"/><circle cx="17.5" cy="18" r="2.3"/><path d="M8 11l7.5-4M8 13l7.5 4"/>',
  print: '<path d="M7 9V3.5h10V9"/><rect x="4" y="9" width="16" height="8" rx="1.5"/><path d="M7 14h10v6.5H7z"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  login: '<path d="M14 4h5a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-5"/><path d="M10 8l-4 4 4 4M6 12h11"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8"/>',
  heart: '<path d="M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.2 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z"/>',
};

export function iconSvg(name, size = 24, cls = '') {
  const body = ICONS[name] || ICONS.dot;
  return `<svg class="i i-${name} ${cls}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${body}</svg>`;
}
export const ICON_NAMES = Object.keys(ICONS);

// ───────────── Paisaje ─────────────
const FACADES = ['#ef7a57', '#f5bf4f', '#22b5a8', '#e2557d', '#f7e4c4', '#3a97c2', '#ee9b70', '#86d1c2', '#f2a29c', '#f09b3d'];

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shade(hex, k) {
  const n = parseInt(hex.slice(1), 16);
  const f = (v) => Math.max(0, Math.min(255, Math.round(v * k)));
  return `#${[(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => f(v).toString(16).padStart(2, '0')).join('')}`;
}

function building(x, base, w, h, color, r) {
  const dark = shade(color, 0.72);
  const roof = shade(color, 0.82);
  let s = `<rect x="${x}" y="${base - h}" width="${w}" height="${h}" fill="${color}"/>`;
  s += `<rect x="${x - 2}" y="${base - h - 7}" width="${w + 4}" height="9" rx="2" fill="${roof}"/>`;
  const cols = Math.max(2, Math.floor((w - 12) / 26));
  const gap = (w - cols * 14) / (cols + 1);
  const rows = Math.max(1, Math.floor((h - 34) / 38));
  for (let ry = 0; ry < rows; ry += 1) {
    const wy = base - h + 16 + ry * 38;
    for (let c = 0; c < cols; c += 1) {
      const wx = x + gap + c * (14 + gap);
      s += `<path d="M${wx.toFixed(1)} ${wy + 22}v-14a7 7 0 0 1 14 0v14z" fill="${dark}" opacity=".62"/>`;
    }
    if (ry === 0 && r() < 0.8) s += `<rect x="${x + 3}" y="${wy + 22}" width="${w - 6}" height="4" rx="1.5" fill="${shade(color, 0.55)}"/><path d="M${x + 6} ${wy + 26}v6m${Math.floor((w - 12) / 3)} 0v-6m${Math.floor((w - 12) / 3)} 0v6m${Math.floor((w - 12) / 3)} 0v-6" stroke="${shade(color, 0.55)}" stroke-width="2"/>`;
  }
  s += `<path d="M${x + w / 2 - 9} ${base}v-22a9 9 0 0 1 18 0v22z" fill="${shade(color, 0.5)}" opacity=".78"/>`;
  return s;
}

function clockTower(x, base) {
  const cream = '#f6e6c6';
  return `<g>
    <rect x="${x - 40}" y="${base - 86}" width="80" height="86" fill="#f0cf9a"/>
    <path d="M${x - 15} ${base}v-40a15 15 0 0 1 30 0v40z" fill="#5a3a2a"/>
    <rect x="${x - 22}" y="${base - 190}" width="44" height="106" fill="${cream}"/>
    <rect x="${x - 26}" y="${base - 196}" width="52" height="10" rx="2" fill="#e8c88f"/>
    <circle cx="${x}" cy="${base - 150}" r="13" fill="#fffaf0" stroke="#7a5230" stroke-width="3"/>
    <path d="M${x} ${base - 150}v-8M${x} ${base - 150}l6 4" stroke="#7a5230" stroke-width="2.4" stroke-linecap="round"/>
    <path d="M${x - 8} ${base - 100}v-14a8 8 0 0 1 16 0v14z" fill="#9a7048" opacity=".7"/>
    <path d="M${x - 20} ${base - 196}a20 20 0 0 1 40 0z" fill="#d1573a"/>
    <path d="M${x} ${base - 216}v-14" stroke="#7a5230" stroke-width="2.5"/><path d="M${x} ${base - 230}l12 4-12 4z" fill="#e2557d"/>
  </g>`;
}

function palm(x, base, h, lean, id) {
  const tx = x + lean * 1.4;
  const ty = base - h;
  const leaves = [[-46, -4], [-36, -26], [-12, -38], [14, -38], [38, -26], [48, -4], [-26, 12], [28, 12]];
  return `<g class="palm palm-${id}">
    <path d="M${x} ${base}Q${x + lean * 0.2} ${base - h * 0.55} ${tx} ${ty}" stroke="#7a5230" stroke-width="6" stroke-linecap="round" fill="none"/>
    ${leaves.map(([dx, dy]) => `<path d="M${tx} ${ty}q${dx * 0.5} ${dy - 16} ${dx} ${dy + 6}" stroke="#1f9a66" stroke-width="5" stroke-linecap="round" fill="none"/>`).join('')}
    <circle cx="${tx - 3}" cy="${ty + 5}" r="3.2" fill="#6b4423"/><circle cx="${tx + 4}" cy="${ty + 6}" r="3.2" fill="#6b4423"/>
  </g>`;
}

function wall(width, base) {
  let s = `<rect x="0" y="${base}" width="${width}" height="40" fill="#caa56c"/><rect x="0" y="${base}" width="${width}" height="5" fill="#b78d52"/>`;
  for (let x = 4; x < width; x += 30) s += `<rect x="${x}" y="${base - 11}" width="18" height="12" rx="2" fill="#caa56c"/>`;
  for (let x = 0; x < width; x += 54) s += `<path d="M${x} ${base + 22}h26M${x + 26} ${base + 12}h26" stroke="#b78d52" stroke-width="2"/>`;
  return s;
}

/** Panorama de Cartagena: fachadas coloniales, Torre del Reloj, palmeras y murallas. */
export function skyline(seed = 7, { width = 1440, height = 300 } = {}) {
  const r = rng(seed);
  const base = height - 40;
  let x = -30;
  let body = '';
  while (x < width + 30) {
    const w = 80 + Math.floor(r() * 64);
    body += building(x, base, w, 96 + Math.floor(r() * 84), FACADES[Math.floor(r() * FACADES.length)], r);
    x += w + (r() < 0.25 ? 8 : 0);
  }
  const tower = Math.round(width * 0.64);
  const palms = [0.08, 0.31, 0.5, 0.82, 0.95].map((p, i) => palm(Math.round(width * p), base + 6, 118 + Math.floor(r() * 36), (i % 2 ? -1 : 1) * (10 + Math.floor(r() * 14)), i)).join('');
  return `<svg class="skyline" viewBox="0 0 ${width} ${height}" preserveAspectRatio="xMidYMax slice" aria-hidden="true" focusable="false">
    ${body}${clockTower(tower, base)}${palms}${wall(width, base)}
  </svg>`;
}

/** Siluetas lejanas (una sola tinta), para dar profundidad detrás del panorama. */
export function farCity(seed = 3, { width = 1440, height = 220 } = {}) {
  const r = rng(seed);
  let d = `M0 ${height}`;
  let x = 0;
  while (x < width) {
    const w = 40 + Math.floor(r() * 70);
    const h = 40 + Math.floor(r() * 90);
    d += `V${height - h}h${w}`;
    x += w;
  }
  d += `V${height}z`;
  return `<svg class="far-city" viewBox="0 0 ${width} ${height}" preserveAspectRatio="none" aria-hidden="true" focusable="false"><path d="${d}" fill="currentColor"/></svg>`;
}

function wavePath(width, height, amp, period, phase = 0) {
  const pts = [];
  for (let x = 0; x <= width; x += 20) pts.push(`${x} ${(height / 2 + Math.sin(((x + phase) / period) * Math.PI * 2) * amp).toFixed(1)}`);
  return `M${pts.join('L')}V${height}H0z`;
}

/** Dos capas de olas que se mueven (CSS), listas para repetirse sin cortes. */
export function waves() {
  const w = 1440;
  const layer = (cls, amp, per, ph, fill, h) => `<svg class="wave ${cls}" viewBox="0 0 ${w * 2} ${h}" preserveAspectRatio="none" aria-hidden="true" focusable="false"><path d="${wavePath(w * 2, h, amp, per, ph)}" fill="${fill}"/></svg>`;
  return `<div class="waves">${layer('wave-a', 9, w / 2, 0, 'rgba(255,255,255,.18)', 90)}${layer('wave-b', 12, w / 3, 120, 'rgba(255,255,255,.28)', 90)}${layer('wave-c', 8, w / 2.5, 60, 'var(--wave-front, #fbf5ea)', 90)}</div>`;
}

export function sun() {
  return '<div class="sun" aria-hidden="true"><span class="sun-core"></span><span class="sun-glow"></span></div>';
}

export function clouds() {
  const c = (cls) => `<svg class="cloud ${cls}" viewBox="0 0 120 40" aria-hidden="true" focusable="false"><path d="M12 32a10 10 0 0 1 2-19.8A16 16 0 0 1 44 8a13 13 0 0 1 22 4 11 11 0 0 1 4 20z" fill="currentColor"/></svg>`;
  return `<div class="clouds" aria-hidden="true">${c('c1')}${c('c2')}${c('c3')}</div>`;
}

export function boat() {
  return `<svg class="boat" viewBox="0 0 120 80" aria-hidden="true" focusable="false">
    <path d="M60 6v46" stroke="#5a3a2a" stroke-width="3"/><path d="M62 8c18 8 28 24 30 40H62z" fill="#fff6e4"/><path d="M58 14c-14 8-22 20-24 34h24z" fill="#f5bf4f"/>
    <path d="M14 52h92l-12 18H28z" fill="#e2557d"/><path d="M14 52h92" stroke="#fff" stroke-width="3"/>
  </svg>`;
}

/** Escena completa de la portada cuando no hay foto: cielo, sol, nubes, ciudad y mar. */
export function heroScene() {
  return `<div class="scene" aria-hidden="true">
    ${sun()}${clouds()}
    <div class="city-far">${farCity(5)}</div>
    <div class="city-near">${skyline(11)}</div>
    ${boat()}${waves()}
  </div>`;
}

/** Patrón sutil de fachadas para fondos de tarjetas sin foto. */
export function facadePattern(seed = 1) {
  const r = rng(seed);
  let s = '';
  for (let i = 0; i < 9; i += 1) {
    const c = FACADES[Math.floor(r() * FACADES.length)];
    s += `<rect x="${i * 44}" y="${60 - Math.floor(r() * 36)}" width="40" height="120" rx="3" fill="${c}"/><path d="M${i * 44 + 12} 92v-12a8 8 0 0 1 16 0v12z" fill="${shade(c, 0.6)}" opacity=".7"/>`;
  }
  return `<svg class="pattern" viewBox="0 0 400 140" preserveAspectRatio="xMidYMax slice" aria-hidden="true" focusable="false">${s}</svg>`;
}

/** Sello animado (se dibuja solo): lo ve el turista al verificar un carnet. */
export function sealSvg() {
  return `<svg class="seal" viewBox="0 0 64 64" aria-hidden="true" focusable="false">
    <path class="seal-ring" d="M32 4l6.4 5.4 8.3-.6 2.7 7.9 7 4.6-2.6 8 2.6 8-7 4.6-2.7 7.9-8.3-.6L32 60l-6.4-5.4-8.3.6-2.7-7.9-7-4.6 2.6-8-2.6-8 7-4.6 2.7-7.9 8.3.6z" fill="currentColor" opacity=".22"/>
    <path class="seal-check" d="M20 33l8 8 17-18" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>`;
}
