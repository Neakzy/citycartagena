// Panel del turista, detalle de solicitud (compartido con el prestador) y notificaciones.
import { api } from '../api.js';
import { t } from '../i18n.js';
import { html, render, $, $$, toast, formData, submitting, badge, dateTime, date, REQUEST_STATUS_TONE } from '../ui.js';
import { state, requireLogin } from '../state.js';

export async function account(main) {
  if (!requireLogin()) return;
  const { items } = await api.get('/api/me/requests');
  render(main, html`
    <h1>Mis solicitudes</h1>
    <p class="note">Tus solicitudes son de información o reserva <strong>no pagada</strong>. Ninguna es una compra ni una reserva confirmada por la plataforma.</p>
    ${items.length ? html`<ul class="list">${items.map((r) => html`
      <li class="card row"><div><a href="#/solicitud/${r.id}"><strong>${r.experience_title}</strong></a><p class="small muted">${r.business_name} · actualizada ${dateTime(r.updated_at)}</p></div>${badge(r.status_label, REQUEST_STATUS_TONE[r.status])}</li>`)}</ul>`
      : html`<div class="card empty"><p>Aún no has enviado solicitudes.</p><a class="btn" href="#/explorar">Explorar experiencias</a></div>`}
    <p class="small"><a href="#/privacidad">Mis datos y consentimientos</a></p>`);
}

export async function requestDetail(main, id) {
  if (!requireLogin()) return;
  const { request: r } = await api.get(`/api/requests/${id}`);
  const isProv = r.side === 'provider';
  const actions = [];
  if (isProv) {
    if (['sent', 'responded'].includes(r.status)) actions.push(['accept', 'Aceptar solicitud'], ['reject', 'No disponible / rechazar']);
    if (r.status === 'accepted' && !r.provider_marked_done) actions.push(['mark_done', 'Marcar experiencia como realizada']);
  } else {
    if (['sent', 'responded', 'accepted'].includes(r.status)) actions.push(['cancel', 'Cancelar solicitud']);
    if (r.status === 'accepted' && r.provider_marked_done) actions.push(['confirm_done', 'Confirmo que la experiencia se realizó']);
  }
  const canMessage = ['sent', 'responded', 'accepted'].includes(r.status);
  const eventLabel = { created: 'Solicitud enviada', reply: 'Mensaje', accept: 'Aceptó la solicitud', reject: 'Rechazó la solicitud', mark_done: 'Marcó la experiencia como realizada', cancel: 'Canceló la solicitud', confirm_done: 'Confirmó que la experiencia se realizó' };
  render(main, html`
    <nav class="crumbs"><a href="${isProv ? '#/prestador/solicitudes' : '#/mi-cuenta'}">${isProv ? 'Solicitudes recibidas' : 'Mis solicitudes'}</a> / <span>Solicitud #${r.id}</span></nav>
    <div class="detail">
      <div class="detail-main">
        <h1>${r.experience_title}</h1>
        <p>${badge(r.status_label, REQUEST_STATUS_TONE[r.status])} ${r.created_via === 'assistant' ? badge('Creada con el asistente (confirmada por el turista)', 'info') : ''}</p>
        <p class="note">${r.disclaimer}</p>
        <dl class="facts card">
          <dt>${isProv ? 'Turista' : 'Prestador'}</dt><dd>${isProv ? r.tourist_name : r.business_name}</dd>
          <dt>Personas</dt><dd>${r.group_size}</dd>
          <dt>Fecha preferida</dt><dd>${r.preferred_date ? date(`${r.preferred_date}T12:00:00`) : 'Sin fecha definida'}</dd>
          <dt>Enviada</dt><dd>${dateTime(r.created_at)}</dd>
        </dl>
        ${r.provider_whatsapp ? html`<p><a class="btn btn-wa" href="https://wa.me/${r.provider_whatsapp}" target="_blank" rel="noopener noreferrer">Coordinar por WhatsApp con el prestador</a></p>` : ''}
        <h2>Conversación</h2>
        <ol class="timeline">${r.events.map((ev) => html`
          <li class="${ev.actor === r.side ? 'mine' : ''}"><p class="small muted">${ev.actor === 'tourist' ? (isProv ? r.tourist_name : 'Tú') : (isProv ? 'Tú' : r.business_name)} · ${eventLabel[ev.event] || ev.event} · ${dateTime(ev.created_at)}</p>${ev.message ? html`<p>${ev.message}</p>` : ''}</li>`)}</ol>
        ${canMessage ? html`
        <form id="msg-form" class="card" novalidate>
          <div class="field"><label for="m-text">Escribir mensaje</label><textarea id="m-text" name="message" rows="2" required maxlength="1000"></textarea></div>
          <p class="form-error" hidden tabindex="-1"></p>
          <button class="btn" type="submit">Enviar mensaje</button>
        </form>` : ''}
      </div>
      <aside class="detail-side">
        ${actions.length ? html`<div class="card"><h2>Acciones</h2>${actions.map(([a, label]) => html`<p><button class="btn ${a === 'reject' || a === 'cancel' ? 'btn-ghost' : ''}" data-action="${a}">${label}</button></p>`)}
          ${isProv && r.status === 'accepted' ? html`<p class="small muted">Acuerda directamente con el turista el precio final y la forma de pago. La plataforma no interviene en el pago.</p>` : ''}</div>` : ''}
        ${r.can_review ? html`
          <form id="review-form" class="card" novalidate>
            <h2>Deja tu reseña</h2>
            <p class="small muted">Habilitada porque ambas partes confirmaron que la experiencia se realizó.</p>
            <fieldset class="field stars-input"><legend>Calificación</legend>${[5, 4, 3, 2, 1].map((n) => html`<label class="check"><input type="radio" name="rating" value="${n}" data-type="int" ${n === 5 ? 'checked' : ''}> ${'★'.repeat(n)}</label>`)}</fieldset>
            <div class="field"><label for="rv-c">Comentario</label><textarea id="rv-c" name="comment" rows="3" required minlength="10" maxlength="1000"></textarea></div>
            <p class="form-error" hidden tabindex="-1"></p>
            <button class="btn" type="submit">Publicar reseña</button>
          </form>` : ''}
        ${r.review ? html`<div class="card"><h2>Reseña</h2><p>${'★'.repeat(r.review.rating)} — ${r.review.comment}</p>${r.review.status === 'hidden' ? badge('Oculta por moderación', 'danger') : ''}</div>` : ''}
        ${!isProv && r.status === 'accepted' && !r.provider_marked_done ? html`<p class="small muted card">Cuando el prestador marque la experiencia como realizada podrás confirmarlo y dejar tu reseña.</p>` : ''}
      </aside>
    </div>`);
  const reload = () => requestDetail(main, id);
  $('#msg-form')?.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const ok = await submitting(ev.target, () => api.post(`/api/requests/${id}/action`, { action: 'reply', message: formData(ev.target).message || '' }));
    if (ok) reload();
  });
  $$('[data-action]').forEach((b) => b.addEventListener('click', async () => {
    let message = '';
    if (b.dataset.action === 'reject') {
      message = prompt(t('Cuéntale al turista el motivo (p. ej., no hay cupo esa fecha):')) || '';
      if (message.trim().length < 2) { toast('Escribe un motivo para rechazar.', 'error'); return; }
    }
    if (b.dataset.action === 'cancel' && !confirm(t('¿Cancelar esta solicitud?'))) return;
    try {
      await api.post(`/api/requests/${id}/action`, { action: b.dataset.action, message });
      toast('Solicitud actualizada.');
      window.dispatchEvent(new Event('app:refresh-nav'));
      reload();
    } catch (e) { toast(e.message, 'error'); }
  }));
  $('#review-form')?.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const d = formData(ev.target);
    const ok = await submitting(ev.target, () => api.post(`/api/requests/${id}/review`, { rating: Number(d.rating), comment: d.comment }));
    if (ok) { toast('¡Gracias! Tu reseña fue publicada.'); reload(); }
  });
}

export async function notifications(main) {
  if (!requireLogin()) return;
  const { items } = await api.get('/api/notifications');
  render(main, html`
    <h1>Avisos</h1>
    ${items.length ? html`<ul class="list">${items.map((n) => html`<li class="card row ${n.read_at ? '' : 'unread'}"><div><p>${n.message}</p><p class="small muted">${dateTime(n.created_at)}</p></div>${n.link && n.link.startsWith('#/') ? html`<a class="btn btn-sm btn-ghost" href="${n.link}">Ver</a>` : ''}</li>`)}</ul>` : html`<div class="card empty"><p>No tienes avisos.</p></div>`}`);
  if (items.some((n) => !n.read_at)) { await api.post('/api/notifications/read').catch(() => {}); window.dispatchEvent(new Event('app:refresh-nav')); }
  void state;
}
