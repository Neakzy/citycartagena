// Catálogos estáticos: zonas, actividades, categorías y preguntas del diagnóstico.
// Las zonas son texto (barrio/sector). Decisión de producto: sin geolocalización ni mapas.

export const ZONES = [
  'Centro Histórico', 'Getsemaní', 'San Diego', 'Manga', 'Bocagrande', 'Crespo', 'Marbella',
  'La Boquilla', 'Tierra Bomba', 'Barú', 'Islas del Rosario', 'Pasacaballos', 'Otra zona de Cartagena',
];

// Zonas tradicionalmente concentradoras de gasto (usadas solo para el impulso territorial explicable).
export const TRADITIONAL_ZONES = ['Centro Histórico', 'Getsemaní', 'San Diego', 'Bocagrande'];

export const ACTIVITIES = [
  { code: 'guianza', name: 'Guianza turística', description: 'Recorridos guiados e interpretación del patrimonio.' },
  { code: 'alojamiento', name: 'Alojamiento', description: 'Hospedaje, posadas y vivienda turística.' },
  { code: 'agencia', name: 'Agencia u operador de viajes', description: 'Venta u operación de planes y paquetes.' },
  { code: 'nautica', name: 'Actividades náuticas', description: 'Paseos, transporte o actividades en embarcación.' },
  { code: 'gastronomia', name: 'Gastronomía', description: 'Cocina local, restaurantes, experiencias culinarias.' },
  { code: 'recreativa', name: 'Actividades recreativas y culturales', description: 'Talleres, actividades de naturaleza, cultura y comunidad sin embarcación.' },
  { code: 'artesania', name: 'Artesanía y productos locales', description: 'Venta o talleres de productos hechos en el barrio.' },
];

export const PRICE_UNITS = { per_person: 'por persona', per_group: 'por grupo', per_hour: 'por hora', per_activity: 'por actividad', per_unit: 'por unidad' };

// ¿Qué vendes? Cada opción define la actividad y la categoría por defecto del vendedor.
/** Formas de pago que un vendedor puede declarar (informativo: la plataforma no procesa pagos). */
export const PAYMENT_CODES = ['cash', 'transfer', 'card'];

export const VENDOR_KINDS = [
  { code: 'food', icon: 'fish', label: 'Comida y bebidas', activity: 'gastronomia', category: 'gastronomia', example: 'Pescado frito con arroz de coco' },
  { code: 'crafts', icon: 'bag', label: 'Artesanías y productos', activity: 'artesania', category: 'artesania', example: 'Manilla tejida' },
  { code: 'boat', icon: 'boat', label: 'Paseos en bote o canoa', activity: 'nautica', category: 'nautica', example: 'Paseo en canoa por el manglar' },
  { code: 'guide', icon: 'walk', label: 'Guía o recorridos a pie', activity: 'guianza', category: 'cultura_historia', example: 'Recorrido por el barrio' },
  { code: 'beach', icon: 'beach', label: 'Servicios en la playa', activity: 'recreativa', category: 'playas_islas', example: 'Alquiler de silla y sombrilla' },
];

export const CATEGORIES = [
  { code: 'playas_islas', name: 'Playas e islas (sin embarcación)', required_activity: 'recreativa' },
  { code: 'gastronomia', name: 'Gastronomía', required_activity: 'gastronomia' },
  { code: 'cultura_historia', name: 'Cultura e historia (recorridos guiados)', required_activity: 'guianza' },
  { code: 'naturaleza', name: 'Naturaleza y ecoturismo', required_activity: 'recreativa' },
  { code: 'deportes_aventura', name: 'Deportes y aventura', required_activity: 'recreativa' },
  { code: 'nautica', name: 'Actividades náuticas', required_activity: 'nautica' },
  { code: 'comunitarias', name: 'Experiencias comunitarias', required_activity: 'recreativa' },
  { code: 'eventos', name: 'Eventos y agenda local', required_activity: 'recreativa' },
  { code: 'artesania', name: 'Artesanía y talleres', required_activity: 'artesania' },
];

const YNU = [
  { value: 'yes', label: 'Sí' },
  { value: 'no', label: 'No' },
  { value: 'unsure', label: 'No estoy seguro/a' },
];

// Preguntas adaptativas: `activity` indica a quién se le pregunta ('*' = a todos).
export const DIAGNOSIS_QUESTIONS = [
  { code: 'operates_as_business', activity: '*', options: YNU,
    text: '¿Tu actividad está registrada como negocio en la Cámara de Comercio, o planeas registrarla?',
    help: 'Esto nos ayuda a saber qué registros pueden aplicarte. No es una decisión legal.' },
  { code: 'has_rnt', activity: '*', options: YNU,
    text: '¿Ya tienes inscripción en el Registro Nacional de Turismo (RNT)?',
    help: 'Si lo tienes, podrás subirlo como evidencia. Si no, te mostramos el paso.' },
  { code: 'own_vessel', activity: 'nautica', options: YNU,
    text: '¿La embarcación que usas es tuya o de tu empresa?',
    help: 'Si trabajas con la embarcación de otra persona, también necesitamos saber quién la opera.' },
];
