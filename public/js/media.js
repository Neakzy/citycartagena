// Fotos y videos de la interfaz. Las rutas apuntan a archivos optimizados en /img y /media.
// Si un archivo no existe (por ejemplo, antes de aprobar las descargas), la interfaz muestra
// automáticamente la ilustración SVG equivalente: nada se ve roto.
// Las fotos son de bancos libres (ver /creditos) y se rotulan como "imagen ilustrativa" cuando no
// son del propio vendedor.

// El manifiesto /img/manifest.json (lo genera scripts/optimize-media.mjs) lista lo que realmente existe,
// así la interfaz nunca pide archivos que faltan.
let AVAILABLE = new Set();
let VIDEOS = new Set();
export async function loadMedia() {
  try {
    const j = await (await fetch('/img/manifest.json', { cache: 'no-cache' })).json();
    AVAILABLE = new Set(j.images || []);
    VIDEOS = new Set(j.videos || []);
  } catch { /* sin manifiesto: solo ilustraciones */ }
}
export const hasImage = (base) => AVAILABLE.has(base);
export const hasVideo = (path) => VIDEOS.has(path);

export const MEDIA = {
  hero: { image: '/img/hero', video: '/media/hero.mp4' },
  // Una imagen por categoría de oferta
  category: {
    gastronomia: '/img/cat/gastronomia',
    cultura_historia: '/img/cat/cultura',
    naturaleza: '/img/cat/naturaleza',
    nautica: '/img/cat/nautica',
    playas_islas: '/img/cat/playa',
    comunitarias: '/img/cat/comunidad',
    artesania: '/img/cat/artesania',
    deportes_aventura: '/img/cat/naturaleza',
    eventos: '/img/cat/comunidad',
  },
  // Una imagen por barrio o zona
  zone: {
    'Centro Histórico': '/img/zone/centro-historico',
    'Getsemaní': '/img/zone/getsemani',
    'San Diego': '/img/zone/centro-historico',
    'Bocagrande': '/img/zone/bocagrande',
    'La Boquilla': '/img/zone/la-boquilla',
    'Marbella': '/img/zone/marbella',
    'Crespo': '/img/zone/crespo',
    'Manga': '/img/zone/manga',
    'Tierra Bomba': '/img/zone/tierra-bomba',
    'Barú': '/img/zone/baru',
    'Islas del Rosario': '/img/zone/islas',
  },
  band: '/img/band',
};

/** Ancho de las variantes generadas por scripts/optimize-media.mjs */
export const WIDTHS = [480, 960, 1600];

/** srcset para una base como '/img/cat/gastronomia' (genera -480.webp, -960.webp, -1600.webp). */
export function srcset(base) {
  return WIDTHS.map((w) => `${base}-${w}.webp ${w}w`).join(', ');
}

/** Paleta de respaldo por categoría (cuando no hay foto). */
export const CATEGORY_LOOK = {
  playas_islas: { a: '#0f7c8c', b: '#35c3b4', icon: 'beach' },
  gastronomia: { a: '#d9482f', b: '#f5a04a', icon: 'fish' },
  cultura_historia: { a: '#8a4b2b', b: '#e8b45c', icon: 'walk' },
  naturaleza: { a: '#136f4a', b: '#5ecf93', icon: 'leaf' },
  deportes_aventura: { a: '#0b5a83', b: '#47b5e0', icon: 'sun' },
  nautica: { a: '#0b4f8a', b: '#2ec4d6', icon: 'boat' },
  comunitarias: { a: '#7c2d6e', b: '#ee6a8c', icon: 'drum' },
  eventos: { a: '#a52c58', b: '#f08a5d', icon: 'star' },
  artesania: { a: '#9a5b17', b: '#f2c14e', icon: 'bag' },
};
export const ZONE_LOOK = { a: '#0e5a66', b: '#e9774f' };
