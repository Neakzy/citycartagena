// Herramientas del asistente: solo leen datos estructurados reales de la plataforma.
// Nunca acceden a documentos de formalización ni ejecutan pagos. La creación de
// solicitudes queda PENDIENTE de confirmación explícita del turista.
import { randomToken } from '../../lib/security.js';
import { searchExperiences, experienceDetail } from '../experiences.js';
import { publicProvider } from '../providers.js';
import { CATEGORIES, ZONES } from '../catalog.js';

const PENDING_TTL_MS = 15 * 60_000;
export const pendingActions = new Map(); // id → { userId, experienceId, input, expires }

export const TOOL_DEFINITIONS = [
  {
    name: 'search_experiences',
    description: 'Busca experiencias PUBLICADAS en la plataforma. Devuelve solo fichas reales con precio informativo vigente. Úsala antes de recomendar cualquier cosa.',
    input_schema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Palabras clave (p. ej. "pescado", "historia", "manglar").' },
        category: { type: 'string', enum: CATEGORIES.map((c) => c.code) },
        zone: { type: 'string', enum: ZONES },
        max_price_cop: { type: 'integer', description: 'Precio informativo máximo en COP.' },
        max_duration_minutes: { type: 'integer' },
        community_only: { type: 'boolean' },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'get_experience_details',
    description: 'Detalle completo de una experiencia publicada: qué incluye, qué no, costos adicionales, punto de encuentro, condiciones, reseñas y prestador responsable.',
    input_schema: { type: 'object', properties: { experience_id: { type: 'integer' } }, required: ['experience_id'], additionalProperties: false },
  },
  {
    name: 'get_provider_public_profile',
    description: 'Perfil público de un prestador y el resumen de requisitos revisados por la plataforma (no es certificación oficial).',
    input_schema: { type: 'object', properties: { provider_id: { type: 'integer' } }, required: ['provider_id'], additionalProperties: false },
  },
  {
    name: 'build_itinerary',
    description: 'Ordena experiencias publicadas en un itinerario agrupado por zona usando sus duraciones. No calcula rutas ni tiempos de traslado (la plataforma no usa geolocalización).',
    input_schema: {
      type: 'object',
      properties: {
        experience_ids: { type: 'array', items: { type: 'integer' }, minItems: 1, maxItems: 6 },
        start_time: { type: 'string', description: 'Hora de inicio HH:MM (opcional).' },
      },
      required: ['experience_ids'],
      additionalProperties: false,
    },
  },
  {
    name: 'create_contact_request',
    description: 'PREPARA una solicitud de información/reserva NO pagada para una experiencia. No la envía: el turista debe pulsar "Confirmar envío" en la interfaz. Úsala solo cuando el turista pida explícitamente contactar o solicitar, y con número de personas y mensaje claros.',
    input_schema: {
      type: 'object',
      properties: {
        experience_id: { type: 'integer' },
        group_size: { type: 'integer', minimum: 1, maximum: 50 },
        message: { type: 'string' },
        preferred_date: { type: 'string', description: 'AAAA-MM-DD (opcional).' },
      },
      required: ['experience_id', 'group_size', 'message'],
      additionalProperties: false,
    },
  },
];

const isInt = (v) => Number.isInteger(v) && v > 0;

function compactExperience(e) {
  return { trust_level: e.trust_level, experience_id: e.id, title: e.title, category: e.category_name, zone: e.zone, price_cop: e.price_amount, price_unit: e.price_unit_label, duration_minutes: e.duration_minutes, community_based: e.community_based, provider_id: e.provider_id, provider: e.provider_name, rating: e.rating, demo_data: e.is_demo };
}

export async function buildItinerary(db, ids, startTime) {
  const details = await Promise.all(ids.map((id) => experienceDetail(db, id)));
  const missing = ids.filter((_, i) => !details[i]);
  const found = details.filter(Boolean);
  // Agrupar por zona preservando el orden de primera aparición
  const zones = [...new Set(found.map((d) => d.zone))];
  const ordered = zones.flatMap((z) => found.filter((d) => d.zone === z));
  let [h, m] = (startTime && /^\d{1,2}:\d{2}$/.test(startTime) ? startTime : '09:00').split(':').map(Number);
  let t = h * 60 + m;
  const fmt = (x) => `${String(Math.floor(x / 60) % 24).padStart(2, '0')}:${String(x % 60).padStart(2, '0')}`;
  const stops = ordered.map((d, i) => {
    if (i > 0 && ordered[i - 1].zone !== d.zone) t += 60; // margen fijo y explícito, no un cálculo de ruta
    const stop = { experience_id: d.id, title: d.title, zone: d.zone, start: fmt(t), end: fmt(t + d.duration_minutes), meeting_point: d.meeting_point, price_cop: d.price_amount, price_unit: d.price_unit_label, availability_note: d.availability_note || 'Sin disponibilidad registrada: confírmala con el prestador.' };
    t += d.duration_minutes;
    return stop;
  });
  return {
    stops, missing_ids: missing,
    notes: [
      'Horarios orientativos calculados solo con la duración de cada ficha.',
      'Entre zonas distintas se deja 1 hora de margen fijo: la plataforma no calcula rutas ni tiempos de traslado.',
      'La disponibilidad real y el precio final se confirman directamente con cada prestador.',
    ],
  };
}

/** Ejecuta una herramienta con validación. Devuelve { result, sources } o lanza Error con mensaje para el modelo. */
export async function runTool(db, name, input, { userId }) {
  input = input && typeof input === 'object' ? input : {};
  switch (name) {
    case 'search_experiences': {
      const items = (await searchExperiences(db, {
        q: typeof input.query === 'string' ? input.query.slice(0, 100) : '',
        category: CATEGORIES.some((c) => c.code === input.category) ? input.category : '',
        zone: ZONES.includes(input.zone) ? input.zone : '',
        max_price: isInt(input.max_price_cop) ? input.max_price_cop : null,
        max_duration: isInt(input.max_duration_minutes) ? input.max_duration_minutes : null,
        community: input.community_only === true,
      })).slice(0, 8);
      return { result: { count: items.length, experiences: items.map(compactExperience), note: items.length ? undefined : 'No hay experiencias publicadas que cumplan esos criterios.' }, sources: [] };
    }
    case 'get_experience_details': {
      if (!isInt(input.experience_id)) throw new Error('experience_id inválido.');
      const d = await experienceDetail(db, input.experience_id);
      if (!d) return { result: { error: 'No existe una experiencia publicada con ese id.' }, sources: [] };
      const { provider, reviews, ...rest } = d;
      return {
        result: { ...rest, provider: { id: provider.id, name: provider.business_name, zone: provider.zone, verification_items: provider.verification.items.map((i) => i.name), verification_note: provider.verification.note }, reviews: reviews.slice(0, 5).map((r) => ({ rating: r.rating, comment: r.comment })) },
        sources: [{ type: 'experience', id: d.id, title: d.title }],
      };
    }
    case 'get_provider_public_profile': {
      if (!isInt(input.provider_id)) throw new Error('provider_id inválido.');
      const p = (await db.get('SELECT * FROM provider_profiles WHERE id = ?', input.provider_id));
      if (!p || p.manually_suspended) return { result: { error: 'Ese prestador no tiene perfil público.' }, sources: [] };
      const pub = await publicProvider(db, p);
      return { result: pub, sources: [{ type: 'provider', id: pub.id, title: pub.business_name }] };
    }
    case 'build_itinerary': {
      const ids = Array.isArray(input.experience_ids) ? input.experience_ids.filter(isInt).slice(0, 6) : [];
      if (!ids.length) throw new Error('experience_ids vacío.');
      const it = await buildItinerary(db, ids, input.start_time);
      return { result: it, sources: it.stops.map((s) => ({ type: 'experience', id: s.experience_id, title: s.title })) };
    }
    case 'create_contact_request': {
      if (!userId) return { result: { error: 'El turista debe iniciar sesión para enviar solicitudes. Pídele que inicie sesión.' }, sources: [] };
      if (!isInt(input.experience_id) || !isInt(input.group_size) || typeof input.message !== 'string' || input.message.trim().length < 5) {
        throw new Error('Faltan datos: experience_id, group_size y un mensaje de al menos 5 caracteres.');
      }
      const d = await experienceDetail(db, input.experience_id);
      if (!d) return { result: { error: 'No existe una experiencia publicada con ese id.' }, sources: [] };
      const action = proposeContactRequest(userId, d, input);
      return { result: { status: 'pending_user_confirmation', note: 'La solicitud NO se ha enviado. El turista debe confirmarla en la interfaz. No es una reserva ni un pago.' }, sources: [{ type: 'experience', id: d.id, title: d.title }], pendingAction: action };
    }
    default:
      throw new Error(`Herramienta desconocida: ${name}`);
  }
}

export function proposeContactRequest(userId, experience, input) {
  const id = randomToken(12);
  const now = Date.now();
  for (const [k, v] of pendingActions) if (v.expires < now) pendingActions.delete(k);
  const payload = { group_size: input.group_size, message: String(input.message).trim().slice(0, 1000), ...(input.preferred_date ? { preferred_date: input.preferred_date } : {}) };
  pendingActions.set(id, { userId, experienceId: experience.id, input: payload, expires: now + PENDING_TTL_MS });
  return { id, type: 'create_contact_request', experience_id: experience.id, experience_title: experience.title, ...payload, expires_in_minutes: PENDING_TTL_MS / 60_000 };
}
