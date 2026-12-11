// Asistente para turistas. Muestra fuentes (fichas) y exige confirmación explícita antes de crear solicitudes.
import { api } from '../api.js';
import { t, getLang } from '../i18n.js';
import { html, raw, render, $, $$, esc, toast, cop } from '../ui.js';
import { state, go } from '../state.js';

const KEY = 'assistantHistory';
const load = () => { try { return JSON.parse(sessionStorage.getItem(KEY)) || []; } catch { return []; } };
const save = (h) => sessionStorage.setItem(KEY, JSON.stringify(h.slice(-20)));

/** Escapa el texto y convierte [exp:ID] en enlaces a fichas reales (validadas en servidor). */
function formatReply(text, sources = []) {
  const titles = Object.fromEntries(sources.filter((s) => s.type === 'experience').map((s) => [s.id, s.title]));
  const safe = esc(text).replace(/\[exp:(\d+)\]/g, (_, id) => `<a href="#/experiencia/${id}">${esc(titles[id] || `Ficha #${id}`)}</a>`);
  return raw(safe.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/\n/g, '<br>'));
}

function pendingCard(a) {
  return html`
    <div class="card pending" data-pending="${a.id}">
      <p class="eyebrow">Confirmación requerida</p>
      <p>¿Enviar esta solicitud de información/reserva <strong>no pagada</strong> a <strong>${a.experience_title}</strong>?</p>
      <ul class="small"><li>Personas: ${a.group_size}</li>${a.preferred_date ? html`<li>Fecha preferida: ${a.preferred_date}</li>` : ''}<li>Mensaje: “${a.message}”</li></ul>
      <p class="small note">No es una reserva confirmada ni un pago. Se compartirá tu nombre y este mensaje con el prestador.</p>
      <button class="btn btn-sm" data-confirm="1">Confirmar envío</button> <button class="btn btn-sm btn-ghost" data-confirm="0">Cancelar</button>
    </div>`;
}

export async function view(main) {
  const status = await api.get('/api/assistant/status');
  const history = load();
  render(main, html`
    <h1>Asistente de viaje</h1>
    <p class="lead">Cuéntame qué te gusta, tu presupuesto aproximado y la zona. Te recomiendo experiencias reales publicadas en la plataforma, con su ficha.</p>
    <p class="small ${status.mode === 'llm' ? 'muted' : 'note'}">${status.note}</p>
    <div class="chat card" id="chat" aria-live="polite"></div>
    <form id="ask" class="ask">
      <label for="q" class="sr-only">Tu pregunta</label>
      <input id="q" name="q" maxlength="1000" autocomplete="off" placeholder="Ej.: Quiero comer pescado en La Boquilla por menos de 50 mil">
      <button class="btn" type="submit">Enviar</button>
    </form>
    <p class="chips">${['Comida local en La Boquilla por menos de 50 mil', 'Algo comunitario con música', 'Organiza un día en La Boquilla', 'Historia de barrio fuera del centro'].map((s) => html`<button type="button" class="chip" data-suggest="${s}">${s}</button>`)}</p>
    <p class="small muted">El asistente no inventa precios ni disponibilidad, no procesa pagos y no accede a documentos privados. ${history.length ? html`<button type="button" class="link-btn" id="clear">Borrar conversación</button>` : ''}</p>`);

  const chat = $('#chat');
  const paint = () => {
    render(chat, history.length ? html`${history.map((m) => html`
      <div class="msg msg-${m.role}">
        <div class="bubble">${m.role === 'assistant' ? formatReply(m.content, m.sources) : m.content}</div>
        ${m.notice ? html`<p class="small note">${m.notice}</p>` : ''}
        ${m.role === 'assistant' && m.sources?.length ? html`<div class="sources small"><strong>Fuentes:</strong> ${m.sources.map((s) => html`<span class="source"><a href="#/experiencia/${s.id}">${s.title}</a> (${cop(s.price_amount)} ${s.price_unit_label}) ${state.me.user ? html`<button type="button" class="link-btn" data-propose="${s.id}" data-title="${s.title}">Solicitar</button>` : ''}</span>`)}</div>` : ''}
        ${m.pending ? pendingCard(m.pending) : ''}
      </div>`)}` : html`<p class="muted">Aún no hay mensajes.</p>`);
    chat.scrollTop = chat.scrollHeight;
    bindChat();
  };

  const ask = async (text) => {
    history.push({ role: 'user', content: text });
    paint();
    chat.insertAdjacentHTML('beforeend', '<p class="muted typing">Buscando en el catálogo…</p>');
    try {
      const res = await api.post('/api/assistant', { messages: history.map(({ role, content }) => ({ role, content })), lang: getLang() });
      history.push({ role: 'assistant', content: res.reply, sources: res.sources, notice: res.notice, pending: res.pending_action });
    } catch (e) {
      history.push({ role: 'assistant', content: `No pude responder: ${e.message}` });
    }
    save(history);
    paint();
  };

  function bindChat() {
    $$('[data-confirm]', chat).forEach((b) => b.addEventListener('click', async () => {
      const card = b.closest('[data-pending]');
      const msg = history.find((m) => m.pending?.id === card.dataset.pending);
      try {
        const res = await api.post('/api/assistant/confirm', { action_id: card.dataset.pending, confirm: b.dataset.confirm === '1' });
        msg.pending = null;
        if (res.request) {
          history.push({ role: 'assistant', content: `Listo: enviaste la solicitud #${res.request.id}. ${res.request.disclaimer}` });
          toast('Solicitud enviada (no es una reserva confirmada).');
        } else history.push({ role: 'assistant', content: 'Cancelado. No se envió nada.' });
      } catch (e) { msg.pending = null; history.push({ role: 'assistant', content: e.message }); }
      save(history); paint();
    }));
    $$('[data-propose]', chat).forEach((b) => b.addEventListener('click', async () => {
      const size = Number(prompt(t('¿Para cuántas personas es "{title}"?', { title: b.dataset.title }), '2'));
      if (!Number.isInteger(size) || size < 1) return;
      const message = prompt(t('Mensaje para el prestador:'), t('Hola, quisiera información sobre disponibilidad y condiciones.'));
      if (!message) return;
      try {
        const res = await api.post('/api/assistant/propose-request', { experience_id: Number(b.dataset.propose), group_size: size, message });
        history.push({ role: 'assistant', content: 'Preparé la solicitud. Revísala y confirma si quieres enviarla.', pending: res.pending_action });
        save(history); paint();
      } catch (e) { toast(e.message, 'error'); if (e.status === 401) go('#/entrar'); }
    }));
  }

  $('#ask').addEventListener('submit', (ev) => {
    ev.preventDefault();
    const text = $('#q').value.trim();
    if (!text) return;
    $('#q').value = '';
    ask(text);
  });
  $$('[data-suggest]').forEach((b) => b.addEventListener('click', () => ask(b.dataset.suggest)));
  $('#clear')?.addEventListener('click', () => { sessionStorage.removeItem(KEY); view(main); });
  paint();
}
