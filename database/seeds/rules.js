// Reglas iniciales del motor de requisitos.
//
// Verificación en fuente oficial realizada el 2026-12-11 (ver docs/legal-compliance/legal-requirements-matrix.md).
// - 'legal_verified': texto leído en fuente oficial; se registra URL y fecha. NO es un concepto jurídico:
//   la interpretación final debe revisarla un abogado.
// - 'pending_legal_validation': no se pudo verificar en fuente oficial; la referencia indica dónde verificar.
// - 'internal_policy' / 'design_recommendation': decisiones de la plataforma, no obligaciones legales.

const PENDING = 'pending_legal_validation';
const POLICY = 'internal_policy';
const DESIGN = 'design_recommendation';
const VERIFIED = 'legal_verified';
const VERIFIED_ON = '2026-12-11';

export const SOURCES = {
  LEY_300: 'https://normograma.dian.gov.co/dian/compilacion/docs/ley_0300_1996.htm',
  LEY_2068: 'https://normograma.dian.gov.co/dian/compilacion/docs/ley_2068_2020.htm',
  DECRETO_1836: 'https://www.mincit.gov.co/getattachment/47dffac9-64fe-47bd-81d2-10aabc0a21cd/Decreto-1836-del-24-de-diciembre-de-2021.aspx',
  LEY_1480: 'https://normograma.dian.gov.co/dian/compilacion/docs/ley_1480_2011.htm',
  LEY_1581: 'https://normograma.dian.gov.co/dian/compilacion/docs/ley_1581_2012.htm',
};

const RNT_BASE = {
  evidence_type: 'file', expected_evidence: 'Certificado del Registro Nacional de Turismo vigente (descargado de la plataforma de la cámara de comercio).',
  verification_method: 'Revisión humana del certificado y consulta pública del RNT: estado activo y renovación del año en curso.',
  authority: 'MinCIT — RNT administrado por las cámaras de comercio',
  expiry_policy: 'rnt_annual', classification: VERIFIED, verified_on: VERIFIED_ON, official_url: SOURCES.DECRETO_1836,
};
const RNT_RENEWAL_NOTE = 'El RNT se renueva cada año entre el 1 de enero y el 31 de marzo; si no se renueva se suspende automáticamente.';

export const INITIAL_RULES = [
  // ── Generales ──
  {
    code: 'GEN-IDENT', activity_code: '*', level: 'mandatory', blocks_publication: 1, classification: POLICY,
    name: 'Identificación del responsable del servicio',
    description: 'Documento que identifique a la persona o empresa que responde por el servicio.',
    why_text: 'El turista necesita saber quién responde por la experiencia. Solo lo ven revisores autorizados; nunca se publica.',
    evidence_type: 'file', expected_evidence: 'Documento de identidad del responsable o certificado de existencia de la empresa (PDF o imagen).',
    verification_method: 'Revisión humana: legibilidad y coincidencia con el nombre del perfil.',
    legal_basis: null, article: null, authority: 'Plataforma (política interna)', official_url: null,
  },
  {
    code: 'GEN-TRANSPARENCIA', activity_code: '*', level: 'mandatory', blocks_publication: 1, classification: POLICY,
    name: 'Compromiso de transparencia de precios y condiciones',
    description: 'Declaración de que publicarás el precio total en pesos colombianos (con impuestos), los costos adicionales conocidos y las condiciones reales.',
    why_text: 'Es la base de la confianza, y la ley exige información clara, veraz y suficiente, y precios en pesos con impuestos incluidos.',
    evidence_type: 'declaration', expected_evidence: 'Declaración aceptada en la plataforma.',
    verification_method: 'Revisión humana de la declaración y de la coherencia de las fichas publicadas.',
    legal_basis: 'Ley 1480 de 2011 (Estatuto del Consumidor): información mínima, información pública de precios y prohibición de publicidad engañosa. Ley 300 de 1996: ajustar la publicidad a los servicios ofrecidos.',
    article: 'Ley 1480 arts. 23, 26 y 30; Ley 300 art. 77 num. 3',
    authority: 'Plataforma (política interna con fundamento legal verificado)', official_url: SOURCES.LEY_1480, verified_on: VERIFIED_ON,
  },
  {
    code: 'GEN-RUT', activity_code: '*', level: 'recommended', blocks_publication: 0, classification: PENDING,
    name: 'Registro Único Tributario (RUT)',
    description: 'Inscripción en el RUT de la DIAN. Para inscribirse en el RNT, los guías y los alojamientos que no son comerciantes se identifican con el NIT del RUT.',
    why_text: 'Es un paso previo para el RNT. La obligación tributaria general depende de tu actividad y régimen: un asesor la confirma.',
    evidence_type: 'file', expected_evidence: 'Copia del RUT (PDF).',
    verification_method: 'Revisión humana de vigencia y actividad económica registrada.',
    legal_basis: 'Decreto 1074 de 2015, mod. Decreto 1836 de 2021 (identificación ante el RNT con NIT). Obligación tributaria general: pendiente de validar en normativa DIAN.',
    article: 'Art. 2.2.4.1.1.8 par. 1', authority: 'DIAN', official_url: SOURCES.DECRETO_1836,
  },
  {
    code: 'GEN-MERCANTIL', activity_code: '*', level: 'conditional', blocks_publication: 0, classification: PENDING,
    condition: { question: 'operates_as_business', in: ['yes', 'unsure'] },
    name: 'Matrícula mercantil en la Cámara de Comercio',
    description: 'Registro del negocio o establecimiento de comercio cuando corresponda. Los guías y los alojamientos que no son comerciantes no están obligados a matricularse para el RNT.',
    why_text: 'Si operas como negocio, este registro suele ser requisito para otros trámites, como el RNT.',
    evidence_type: 'file', expected_evidence: 'Certificado de matrícula mercantil reciente (PDF).',
    verification_method: 'Revisión humana del certificado.',
    legal_basis: 'Código de Comercio (obligación general, pendiente de validar). Excepción para guías y alojamientos no comerciantes: Decreto 1074 de 2015, mod. Decreto 1836 de 2021.',
    article: 'Art. 2.2.4.1.1.8 par. 1', authority: 'Cámara de Comercio de Cartagena', official_url: SOURCES.DECRETO_1836,
    evidence_validity_days: 365,
  },
  {
    code: 'GEN-DATOS', activity_code: '*', level: 'informative', blocks_publication: 0, classification: VERIFIED,
    name: 'Tratamiento de datos de tus clientes',
    description: 'Si recoges datos personales de turistas, necesitas su autorización previa e informada, debes informarles la finalidad y respetar sus derechos.',
    why_text: 'Proteger los datos de tus clientes es una obligación legal y también genera confianza.',
    evidence_type: 'none', expected_evidence: 'No requiere evidencia en la plataforma.',
    verification_method: 'Informativo.',
    legal_basis: 'Ley 1581 de 2012: derechos del titular, autorización previa e informada y deber de informar la finalidad.',
    article: 'Arts. 8, 9 y 12', authority: 'Superintendencia de Industria y Comercio', official_url: SOURCES.LEY_1581, verified_on: VERIFIED_ON,
  },
  // ── Guianza ──
  {
    code: 'GUIA-TARJETA', activity_code: 'guianza', level: 'mandatory', blocks_publication: 1, classification: VERIFIED,
    name: 'Tarjeta profesional de guía de turismo',
    description: 'Tarjeta otorgada por el Ministerio de Comercio, Industria y Turismo, tras acreditar competencias (título tecnológico en guianza, cualificación reconocida o título afín con homologación del SENA).',
    why_text: 'Por ley, guía de turismo es quien está inscrito en el RNT con su tarjeta profesional. Puedes ofrecer tus recorridos mientras tanto; con ella subes de nivel y los turistas lo ven en tu carnet.',
    evidence_type: 'file', expected_evidence: 'Tarjeta profesional de guía de turismo (foto o PDF).',
    verification_method: 'Revisión humana y consulta en la plataforma de tarjetas profesionales de MinCIT.',
    legal_basis: 'Ley 300 de 1996, art. 94, modificado por el art. 23 de la Ley 2068 de 2020. Las cámaras de comercio solo inscriben en el RNT a guías con tarjeta (Decreto 1074 de 2015, mod. Decreto 1836 de 2021).',
    article: 'Ley 300 art. 94; Decreto 1074 art. 2.2.4.1.2.7', authority: 'Ministerio de Comercio, Industria y Turismo', official_url: SOURCES.LEY_300, verified_on: VERIFIED_ON,
  },
  {
    ...RNT_BASE, code: 'GUIA-RNT', activity_code: 'guianza', level: 'mandatory', blocks_publication: 1,
    name: 'Inscripción vigente en el Registro Nacional de Turismo (RNT)',
    description: `Los guías de turismo están obligados a inscribirse en el RNT; el registro es su documento único de identificación como guía. ${RNT_RENEWAL_NOTE}`,
    why_text: 'Es obligatorio para ejercer como guía. La plataforma no expide el RNT: solo revisa tu certificado.',
    legal_basis: 'Ley 300 de 1996 arts. 61 (registro previo y obligatorio) y 62 num. 4; Decreto 1074 de 2015 arts. 2.2.4.1.1.13 num. 4 y 2.2.4.1.3.1 (mod. Decreto 1836 de 2021).',
    article: 'Decreto 1074 arts. 2.2.4.1.1.13 num. 4, 2.2.4.1.3.1',
  },
  // ── Alojamiento ──
  {
    ...RNT_BASE, code: 'ALOJ-RNT', activity_code: 'alojamiento', level: 'mandatory', blocks_publication: 1,
    name: 'Inscripción vigente en el RNT (alojamiento)',
    description: `Hoteles, hostales, glamping, viviendas turísticas y demás hospedajes turísticos deben inscribirse en el RNT. ${RNT_RENEWAL_NOTE}`,
    why_text: 'El alojamiento turístico es una categoría obligada al RNT, incluida la vivienda turística.',
    legal_basis: 'Ley 300 de 1996 art. 62 num. 1; Decreto 1074 de 2015 art. 2.2.4.1.1.13 num. 1 (mod. Decreto 1836 de 2021).',
    article: 'Decreto 1074 art. 2.2.4.1.1.13 num. 1',
  },
  // ── Agencias ──
  {
    ...RNT_BASE, code: 'AGEN-RNT', activity_code: 'agencia', level: 'mandatory', blocks_publication: 1,
    name: 'Inscripción vigente en el RNT (agencia u operador)',
    description: `Las agencias de viajes, mayoristas y operadoras deben inscribirse en el RNT; si hacen turismo de aventura deben indicarlo en el formulario. ${RNT_RENEWAL_NOTE}`,
    why_text: 'Las agencias y operadores son una categoría obligada al RNT.',
    legal_basis: 'Ley 300 de 1996 art. 62 num. 2; Decreto 1074 de 2015 art. 2.2.4.1.1.13 num. 2 (mod. Decreto 1836 de 2021).',
    article: 'Decreto 1074 art. 2.2.4.1.1.13 num. 2',
  },
  // ── Náutica: no basta el RNT ──
  {
    code: 'NAUT-RNT', activity_code: 'nautica', level: 'mandatory', blocks_publication: 1, classification: PENDING,
    name: 'RNT del operador de la actividad náutica',
    description: 'Los operadores náuticos no aparecen como categoría propia en la lista de obligados al RNT; aplica si operan como agencia operadora o si MinCIT lo determina.',
    why_text: 'Mientras un abogado lo valida, la plataforma lo pide con criterio conservador para el nivel Formalizado, porque quien vende el paseo suele operar como agencia operadora.',
    evidence_type: 'file', expected_evidence: 'Certificado del RNT del operador o concepto de un asesor de que no aplica.',
    verification_method: 'Revisión humana y consulta pública del RNT.',
    legal_basis: 'Decreto 1074 de 2015 art. 2.2.4.1.1.13 nums. 2 y 17 (mod. Decreto 1836 de 2021). La Ley 2068 de 2020 art. 37 num. 2.2 incluye a los prestadores de deportes náuticos como aportantes de la contribución parafiscal. Aplicación a operadores náuticos: pendiente de validar.',
    article: null, authority: 'MinCIT — RNT', official_url: SOURCES.DECRETO_1836, expiry_policy: 'rnt_annual',
  },
  {
    code: 'NAUT-EMBARCACION', activity_code: 'nautica', level: 'conditional', blocks_publication: 1, classification: PENDING,
    condition: { question: 'own_vessel', in: ['yes', 'unsure'] },
    name: 'Documentos de la embarcación ante la autoridad marítima',
    description: 'Matrícula, certificados de navegación y permiso de operación de la embarcación para transportar turistas.',
    why_text: 'La seguridad en el mar depende de que la embarcación esté autorizada para transportar turistas.',
    evidence_type: 'file', expected_evidence: 'Documentos de la embarcación expedidos por la autoridad marítima (PDF o imagen).',
    verification_method: 'Revisión humana: tipo de servicio autorizado y vigencia.',
    legal_basis: 'Normativa marítima de DIMAR para transporte público de pasajeros en Cartagena (solo se encontró un proyecto de resolución de 2015) y Decreto 1079 de 2015 (no leído). Pendiente de validar.',
    article: null, authority: 'DIMAR — Capitanía de Puerto de Cartagena', official_url: null, evidence_validity_days: 365,
  },
  {
    code: 'NAUT-OPERADOR', activity_code: 'nautica', level: 'conditional', blocks_publication: 1, classification: POLICY,
    condition: { question: 'own_vessel', in: ['no'] },
    name: 'Acuerdo con el operador de la embarcación',
    description: 'Si la embarcación no es tuya, identifica quién la opera y adjunta su autorización.',
    why_text: 'El turista debe saber quién responde por el transporte en el mar.',
    evidence_type: 'file', expected_evidence: 'Acuerdo o carta del operador con copia de sus documentos marítimos.',
    verification_method: 'Revisión humana.',
    legal_basis: null, article: null, authority: 'Plataforma (política interna)', official_url: null,
  },
  {
    code: 'NAUT-TRIPULACION', activity_code: 'nautica', level: 'mandatory', blocks_publication: 1, classification: PENDING,
    name: 'Licencia o título de quien conduce la embarcación',
    description: 'Idoneidad del capitán, patrón o motorista que opera el servicio.',
    why_text: 'No basta con el registro del negocio: quien conduce también debe estar habilitado.',
    evidence_type: 'file', expected_evidence: 'Licencia o título de navegación vigente.',
    verification_method: 'Revisión humana de vigencia y categoría.',
    legal_basis: 'Normativa marítima de DIMAR (pendiente de validar).', article: null,
    authority: 'DIMAR', official_url: null, evidence_validity_days: 365,
  },
  {
    code: 'NAUT-SEGURIDAD', activity_code: 'nautica', level: 'recommended', blocks_publication: 0, classification: PENDING,
    name: 'Equipos y protocolo de seguridad a bordo',
    description: 'Chalecos salvavidas para todos, medios de comunicación y protocolo de emergencia.',
    why_text: 'Puede ser una obligación según la autoridad marítima; mientras se valida, lo pedimos como buena práctica.',
    evidence_type: 'declaration', expected_evidence: 'Declaración de equipos y protocolo.',
    verification_method: 'Revisión humana.',
    legal_basis: 'Normativa marítima de DIMAR (pendiente de validar).', article: null, authority: 'DIMAR', official_url: null,
  },
  // ── Gastronomía: el RNT es VOLUNTARIO ──
  {
    ...RNT_BASE, code: 'GAST-RNT', activity_code: 'gastronomia', level: 'recommended', blocks_publication: 0,
    name: 'RNT para restaurante o bar (voluntario)',
    description: `La inscripción de restaurantes y bares en el RNT es voluntaria. Si te inscribes, súbelo y lo mostraremos en tu perfil. ${RNT_RENEWAL_NOTE}`,
    why_text: 'No es obligatorio para publicar tu experiencia gastronómica, pero suma confianza.',
    expected_evidence: 'Certificado del RNT vigente, si te inscribiste.',
    legal_basis: 'Decreto 1074 de 2015 art. 2.2.4.1.1.13 num. 15 ("restaurantes y bares que voluntariamente se inscriban") y art. 2.2.4.1.2.13 (mod. Decreto 1836 de 2021). Ley 300 de 1996 art. 62 num. 9 y parágrafo.',
    article: 'Decreto 1074 art. 2.2.4.1.1.13 num. 15',
  },
  {
    code: 'GAST-MANIPULACION', activity_code: 'gastronomia', level: 'mandatory', blocks_publication: 1, classification: PENDING,
    name: 'Formación en manipulación de alimentos',
    description: 'Constancia de capacitación de quienes preparan y sirven alimentos.',
    why_text: 'Protege la salud del turista y de tu comunidad.',
    evidence_type: 'file', expected_evidence: 'Certificado de curso de manipulación de alimentos.',
    verification_method: 'Revisión humana de vigencia.',
    legal_basis: 'Normativa sanitaria de alimentos (MinSalud/INVIMA): pendiente de validar.', article: null,
    authority: 'Autoridad sanitaria distrital', official_url: null, evidence_validity_days: 365,
  },
  {
    code: 'GAST-SANITARIO', activity_code: 'gastronomia', level: 'recommended', blocks_publication: 0, classification: PENDING,
    name: 'Condiciones sanitarias del lugar donde se cocina',
    description: 'Concepto o visita sanitaria del lugar, según corresponda.',
    why_text: 'Puede ser obligatorio según tu tipo de establecimiento; un asesor te orienta.',
    evidence_type: 'file', expected_evidence: 'Concepto sanitario o acta de visita.',
    verification_method: 'Revisión humana.',
    legal_basis: 'Normativa sanitaria (pendiente de validar).', article: null, authority: 'Autoridad sanitaria distrital', official_url: null,
  },
  // ── Recreativas ──
  {
    code: 'RECR-RNT', activity_code: 'recreativa', level: 'conditional', blocks_publication: 1, classification: PENDING,
    condition: { question: 'operates_as_business', in: ['yes'] },
    name: 'RNT según la clasificación de tu actividad recreativa',
    description: 'Las actividades recreativas no son una categoría propia del RNT; aplica si operas como agencia operadora o como parque de ecoturismo o agroturismo.',
    why_text: 'Depende de cómo se clasifique tu actividad; el revisor lo confirma.',
    evidence_type: 'file', expected_evidence: 'Certificado del RNT o concepto de que no aplica.',
    verification_method: 'Revisión humana.',
    legal_basis: 'Decreto 1074 de 2015 art. 2.2.4.1.1.13 nums. 2, 13 y 17 (mod. Decreto 1836 de 2021). Aplicación a cada actividad: pendiente de validar.',
    article: null, authority: 'MinCIT — RNT', official_url: SOURCES.DECRETO_1836, expiry_policy: 'rnt_annual',
  },
  {
    code: 'RECR-SEGURIDAD', activity_code: 'recreativa', level: 'recommended', blocks_publication: 0, classification: DESIGN,
    name: 'Requisitos físicos y de seguridad informados',
    description: 'Declarar edad mínima, condición física necesaria y riesgos de la actividad.',
    why_text: 'Ayuda al turista a elegir bien y evita malentendidos.',
    evidence_type: 'declaration', expected_evidence: 'Declaración en la plataforma.',
    verification_method: 'Revisión humana de coherencia con las fichas.',
    legal_basis: null, article: null, authority: 'Plataforma (recomendación)', official_url: null,
  },
  // ── Artesanía ──
  {
    code: 'ART-INFO', activity_code: 'artesania', level: 'informative', blocks_publication: 0, classification: POLICY,
    name: 'Artesanía: sin requisito registral adicional en la plataforma',
    description: 'La venta de artesanías y los talleres no aparecen en la lista de prestadores obligados al RNT. Si además ofreces servicios turísticos (guianza, transporte, alojamiento), agrega esa actividad.',
    why_text: 'Evitamos pedirte trámites que no te aplican; si tu caso es distinto, un asesor te orienta.',
    evidence_type: 'none', expected_evidence: 'No requiere evidencia.',
    verification_method: 'Informativo.',
    legal_basis: 'Decreto 1074 de 2015 art. 2.2.4.1.1.13 (lista de prestadores; mod. Decreto 1836 de 2021).', article: null,
    authority: 'Plataforma (política interna)', official_url: SOURCES.DECRETO_1836,
  },
];
