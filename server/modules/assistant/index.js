// ai-assistant: asistente para turistas con tool calling (OpenAI) y modo guiado sin LLM.
// Reglas: no inventar datos, citar fichas, no crear solicitudes sin confirmación, no pagos,
// sin acceso a documentos privados, sin decisiones de cumplimiento legal.
import { readJson, badRequest, HttpError, notFound } from '../../lib/http.js';
import { requireRole } from '../../lib/auth.js';
import { log } from '../../lib/audit.js';
import { createContactRequest } from '../contact-requests.js';
import { experienceDetail } from '../experiences.js';
import { CATEGORIES, ZONES } from '../catalog.js';
import { TOOL_DEFINITIONS, runTool, pendingActions, buildItinerary, proposeContactRequest } from './tools.js';
import { searchExperiences } from '../experiences.js';

const MAX_TOOL_ROUNDS = 6;
const SYSTEM_PROMPT = `Eres el asistente de viaje de "CityCartagena", una plataforma que conecta turistas con prestadores turísticos locales de Cartagena de Indias, en especial de barrios y comunidades fuera del circuito tradicional (La Boquilla, Crespo, Marbella, Tierra Bomba y otros).

Cómo trabajas:
- Responde en el idioma del turista (español por defecto), con frases cortas y claras.
- Solo recomiendas experiencias que obtuviste con tus herramientas en esta conversación. Nunca inventes prestadores, experiencias, precios, horarios, disponibilidad, ubicaciones, reseñas ni requisitos legales. Si no hay datos, dilo.
- Cita cada experiencia que menciones con la etiqueta [exp:ID] usando su experience_id real. La interfaz la convierte en un enlace a la ficha.
- Los precios son informativos y los fija el prestador; dilo cuando hables de precios y menciona costos adicionales conocidos si los consultaste.
- La plataforma no tiene disponibilidad en tiempo real ni calcula rutas o distancias. Para itinerarios usa build_itinerary y aclara que los tiempos de traslado y la disponibilidad se confirman con el prestador.
- Explica en una línea por qué recomiendas cada opción. Incluye opciones comunitarias o de zonas menos visitadas cuando sean pertinentes.
- La plataforma no procesa pagos ni confirma reservas. Una solicitud de contacto no es una reserva confirmada.
- Solo usa create_contact_request cuando el turista pida explícitamente contactar o solicitar una experiencia y tengas número de personas y un mensaje. Esa herramienta solo prepara la solicitud: dile al turista que debe pulsar "Confirmar envío".
- No opines sobre si un prestador cumple la ley. Puedes decir qué requisitos revisó la plataforma, aclarando que no es una certificación oficial.
- Algunos datos son de demostración (demo_data: true); si es así, menciónalo.`;

// ── Validación de salida: toda referencia [exp:ID] debe existir y estar publicada ──
export async function sanitizeReply(db, text) {
  const ids = [...new Set([...text.matchAll(/\[exp:(\d+)\]/g)].map((m) => Number(m[1])))];
  const valid = new Set();
  for (const id of ids) if (await experienceDetail(db, id)) valid.add(id);
  const invalid = ids.filter((id) => !valid.has(id));
  const out = text.replace(/\[exp:(\d+)\]/g, (m, id) => (valid.has(Number(id)) ? m : '(ficha no encontrada)'));
  return { text: out, invalid };
}

async function sourcesFromText(db, text) {
  const ids = [...new Set([...text.matchAll(/\[exp:(\d+)\]/g)].map((m) => Number(m[1])))];
  const details = (await Promise.all(ids.map((id) => experienceDetail(db, id)))).filter(Boolean);
  return details.map((d) => ({ type: 'experience', id: d.id, title: d.title, price_amount: d.price_amount, price_unit_label: d.price_unit_label }));
}

// ── Modo con LLM (OpenAI Chat Completions con tool calling; bucle manual con confirmación humana) ──
const OPENAI_TOOLS = TOOL_DEFINITIONS.map((t) => ({ type: 'function', function: { name: t.name, description: t.description, parameters: t.input_schema } }));

async function runLlm(ctx, history) {
  const { default: OpenAI } = await import('openai');
  const client = new OpenAI({ apiKey: ctx.config.openaiKey, timeout: 30_000, maxRetries: 1 });
  const messages = [{ role: 'system', content: SYSTEM_PROMPT }, ...history.map((m) => ({ role: m.role, content: m.content }))];
  let pendingAction = null;
  for (let round = 0; round < MAX_TOOL_ROUNDS; round += 1) {
    const completion = await client.chat.completions.create({
      model: ctx.config.openaiModel,
      messages,
      tools: OPENAI_TOOLS,
      tool_choice: 'auto',
    });
    const msg = completion.choices[0]?.message;
    if (!msg) return { text: 'No obtuve una respuesta. Intenta reformular tu pregunta.', pendingAction };
    if (msg.refusal) {
      return { text: 'No puedo ayudarte con esa solicitud. Puedo recomendarte experiencias locales publicadas en la plataforma.', pendingAction: null };
    }
    messages.push(msg); // se conserva el mensaje completo (incluye tool_calls)
    if (!msg.tool_calls?.length) {
      return { text: (msg.content || '').trim() || 'No obtuve una respuesta. Intenta reformular tu pregunta.', pendingAction };
    }
    for (const call of msg.tool_calls) {
      let content;
      try {
        if (call.type !== 'function') throw new Error('Tipo de herramienta no soportado.');
        let args;
        try { args = JSON.parse(call.function.arguments || '{}'); } catch { throw new Error('Argumentos JSON inválidos.'); }
        const r = await runTool(ctx.db, call.function.name, args, { userId: ctx.user?.id ?? null });
        if (r.pendingAction) pendingAction = r.pendingAction;
        content = JSON.stringify(r.result);
      } catch (e) {
        content = JSON.stringify({ error: e.message });
      }
      messages.push({ role: 'tool', tool_call_id: call.id, content });
    }
  }
  return { text: 'La consulta requirió demasiados pasos. Intenta una pregunta más concreta.', pendingAction };
}

// ── Modo guiado (sin LLM): interpretación por palabras clave + mismas herramientas ──
const KEYWORDS = [
  [['comida', 'comer', 'almuerzo', 'pescado', 'gastronom', 'cocina', 'coco', 'arroz', 'frito'], 'gastronomia'],
  [['historia', 'cultura', 'recorrido', 'caminata', 'barrio', 'patrimonio'], 'cultura_historia'],
  [['manglar', 'naturaleza', 'aves', 'eco'], 'naturaleza'],
  [['canoa', 'bote', 'lancha', 'kayak', 'nautic', 'navegar', 'isla'], 'nautica'],
  [['tambor', 'musica', 'baile', 'bullerengue', 'champeta'], 'comunitarias'],
  [['artesan', 'taller', 'tejido'], 'artesania'],
  [['playa'], 'playas_islas'],
];
const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

export function parseIntent(text) {
  const t = norm(text);
  const categories = KEYWORDS.filter(([words]) => words.some((w) => t.includes(w))).map(([, c]) => c);
  const zone = ZONES.find((z) => t.includes(norm(z))) || '';
  let maxPrice = null;
  const mil = t.match(/(\d{1,4})\s*(mil|k)\b/);
  const num = t.match(/\$?\s?(\d{2,3}[.,]?\d{3})/);
  if (mil) maxPrice = Number(mil[1]) * 1000;
  else if (num) maxPrice = Number(num[1].replace(/[.,]/g, ''));
  const itinerary = /itinerario|plan|dia completo|un dia|ruta del dia|organiza/.test(t);
  const community = /comunitari|comunidad/.test(t);
  return { categories, zone, maxPrice, itinerary, community };
}

function formatCOP(n) { return `$${Number(n).toLocaleString('es-CO')} COP`; }

export async function guidedReply(db, text) {
  const intent = parseIntent(text);
  const base = { zone: intent.zone, max_price: intent.maxPrice, community: intent.community };
  let items = [];
  if (intent.categories.length) for (const c of intent.categories) items.push(...(await searchExperiences(db, { ...base, category: c })));
  else items = await searchExperiences(db, base);
  const seen = new Set();
  items = items.filter((e) => (seen.has(e.id) ? false : seen.add(e.id))).slice(0, 4);
  const criteria = [intent.categories.length ? `tipo: ${intent.categories.map((c) => CATEGORIES.find((x) => x.code === c).name).join(', ')}` : null, intent.zone ? `zona: ${intent.zone}` : null, intent.maxPrice ? `precio informativo hasta ${formatCOP(intent.maxPrice)}` : null].filter(Boolean);
  if (!items.length) {
    return { text: `No encontré experiencias publicadas${criteria.length ? ` con ${criteria.join(', ')}` : ''}. Prueba con otra zona o tipo de plan, o explora el catálogo completo.` };
  }
  const lines = [`Encontré ${items.length} experiencia(s) publicada(s)${criteria.length ? ` (${criteria.join('; ')})` : ''}:`];
  for (const e of items) {
    const why = e.ranking_reasons.filter((r) => r !== 'Coincide con tu búsqueda').join('; ');
    lines.push(`• [exp:${e.id}] — ${e.zone}, ${formatCOP(e.price_amount)} ${e.price_unit_label} (informativo), ${Math.round(e.duration_minutes / 6) / 10} h.${why ? ` Por qué: ${why}.` : ''}${e.is_demo ? ' (dato demo)' : ''}`);
  }
  if (intent.itinerary && items.length > 1) {
    const it = await buildItinerary(db, items.slice(0, 3).map((e) => e.id));
    lines.push('', 'Itinerario orientativo (agrupado por zona):');
    for (const s of it.stops) lines.push(`${s.start}–${s.end} · [exp:${s.experience_id}] (${s.zone})`);
    lines.push(...it.notes.map((n) => `Nota: ${n}`));
  }
  lines.push('', 'Los precios son informativos y se confirman con cada prestador. La plataforma no cobra ni confirma reservas.');
  return { text: lines.join('\n') };
}

export function register(router) {
  router.get('/api/assistant/status', async (ctx) => ({
    mode: ctx.config.openaiKey ? 'llm' : 'guided',
    note: ctx.config.openaiKey ? 'Asistente con IA usando datos de la plataforma.' : 'Modo guiado sin IA generativa: interpreta palabras clave y busca en el catálogo real. Configura OPENAI_API_KEY para activar la IA.',
  }));

  router.post('/api/assistant', async (ctx) => {
    const lim = ctx.rateLimit(`assistant:${ctx.ip}`, 20, 60_000);
    if (!lim.allowed) throw new HttpError(429, 'Demasiadas consultas al asistente. Espera un momento.');
    const body = await readJson(ctx.req, 64 * 1024);
    const msgs = Array.isArray(body.messages) ? body.messages : [];
    const history = msgs.slice(-12).filter((m) => (m?.role === 'user' || m?.role === 'assistant') && typeof m.content === 'string' && m.content.trim())
      .map((m) => ({ role: m.role, content: m.content.slice(0, 2000) }));
    if (!history.length || history[history.length - 1].role !== 'user') throw badRequest('Escribe una pregunta.');
    while (history[0]?.role !== 'user') history.shift();

    let reply; let mode = 'guided'; let notice = null;
    if (ctx.config.openaiKey) {
      try {
        reply = await runLlm(ctx, history);
        mode = 'llm';
      } catch (e) {
        log('error', 'assistant.llm_failed', { error: e?.constructor?.name, status: e?.status });
        notice = 'La IA no está disponible en este momento; te respondo en modo guiado con el catálogo real.';
      }
    }
    if (!reply) reply = await guidedReply(ctx.db, history[history.length - 1].content);
    const clean = await sanitizeReply(ctx.db, reply.text);
    return { mode, notice, reply: clean.text, sources: await sourcesFromText(ctx.db, clean.text), pending_action: reply.pendingAction || null };
  });

  // Preparar solicitud desde el modo guiado (misma confirmación explícita que con IA)
  router.post('/api/assistant/propose-request', async (ctx) => {
    const u = requireRole(ctx, 'tourist');
    const b = await readJson(ctx.req);
    const d = await experienceDetail(ctx.db, Number(b.experience_id));
    if (!d) throw notFound('La experiencia no está disponible.');
    const gs = Number(b.group_size);
    if (!Number.isInteger(gs) || gs < 1 || gs > 50) throw badRequest('Número de personas inválido.');
    if (typeof b.message !== 'string' || b.message.trim().length < 5) throw badRequest('Escribe un mensaje para el prestador.');
    return { pending_action: proposeContactRequest(u.id, d, { group_size: gs, message: b.message, preferred_date: b.preferred_date }) };
  });

  // Confirmación explícita del turista: única vía por la que el asistente crea una solicitud
  router.post('/api/assistant/confirm', async (ctx) => {
    const u = requireRole(ctx, 'tourist');
    const { action_id: id, confirm } = await readJson(ctx.req);
    const action = pendingActions.get(String(id || ''));
    if (!action || action.userId !== u.id || action.expires < Date.now()) throw notFound('La acción pendiente no existe o expiró.');
    pendingActions.delete(String(id));
    if (confirm !== true) return { ok: true, cancelled: true };
    (await ctx.db.run("INSERT INTO consents (user_id, purpose, policy_version, granted) VALUES (?, 'contact_requests', ?, 1)", u.id, ctx.config.policyVersion));
    return { ok: true, request: await createContactRequest(ctx.db, { touristId: u.id, experienceId: action.experienceId, input: action.input, via: 'assistant' }) };
  });
}
