// Panel del prestador: caracterización, diagnóstico, ruta de formalización, evidencias, experiencias, solicitudes y reseñas.
import { api } from '../api.js';
import { t } from '../i18n.js';
import { carnetCard, trustBadge, resizeImage } from './vendor.js';
import { html, raw, render, $, $$, toast, formData, submitting, badge, statusBadge, cop, hours, date, dateTime,
  PROVIDER_STATUS, ITEM_STATUS, LEVEL, CLASSIFICATION, REQUEST_STATUS_TONE, TRUST_LEVEL, icon, paymentFields, withPayments } from '../ui.js';
import { state, requireLogin, hasRole, getCatalog, go, refreshMe } from '../state.js';

const TABS = [
  ['', 'Resumen'], ['carnet', 'Mi carnet y puntaje'], ['experiencias', 'Mis ofertas'], ['ruta', 'Formalizar'],
  ['solicitudes', 'Solicitudes'], ['resenas', 'Reseñas'], ['perfil', 'Perfil'], ['diagnostico', 'Diagnóstico'],
];

export async function panel(main, tab = '') {
  if (!requireLogin()) return;
  if (!hasRole('provider')) return activateProvider(main);
  if (state.me.mode !== 'provider') { await api.post('/api/auth/mode', { mode: 'provider' }); await refreshMe(); window.dispatchEvent(new Event('app:refresh-nav')); }
  const { provider, stats, trust } = await api.get('/api/provider/me');
  if (!provider && tab !== 'perfil') { go('#/vender'); return; }
  render(main, html`
    <div class="panel-head">
      <div><p class="eyebrow">Panel del vendedor</p><h1>${provider ? provider.business_name : 'Crea tu perfil'}</h1></div>
      ${provider ? html`<div class="head-level">${trustBadge(provider.trust_level)} <span class="small muted">${provider.score}/100</span></div>` : ''}
    </div>
    <nav class="tabs" aria-label="Secciones del panel">${TABS.map(([k, l]) => html`<a href="#/prestador${k ? `/${k}` : ''}" ${k === tab ? raw('aria-current="page"') : ''} ${!provider && k !== 'perfil' ? raw('aria-disabled="true" tabindex="-1" class="disabled"') : ''}>${l}</a>`)}</nav>
    <div id="tab"></div>`);
  const target = $('#tab');
  const views = { '': summary, carnet, perfil: profileForm, diagnostico: diagnosis, ruta: roadmap, experiencias: experiences, solicitudes: requests, resenas: reviews };
  await (views[tab] || summary)(target, provider, stats, trust);
}

async function activateProvider(main) {
  render(main, html`
    <form id="activate" class="card auth-card" novalidate>
      <h1>Activar modo prestador</h1>
      <p>Usarás la misma cuenta. Podrás cambiar entre modo turista y prestador cuando quieras.</p>
      <label class="check"><input type="checkbox" name="accept_formalization_policy" required> Autorizo el tratamiento de los documentos que suba para mi proceso de formalización. Son privados y solo los ven revisores autorizados (<a href="#/privacidad">ver política</a>).</label>
      <p class="form-error" hidden tabindex="-1"></p>
      <button class="btn" type="submit">Activar</button>
    </form>`);
  $('#activate').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const ok = await submitting(ev.target, () => api.post('/api/auth/become-provider', { accept_formalization_policy: !!formData(ev.target).accept_formalization_policy }));
    if (ok) { await refreshMe(); go('#/prestador/perfil'); }
  });
}

async function summary(target, p, stats, trust) {
  const { roadmap: rm } = await api.get('/api/provider/me/roadmap');
  const first = trust.next[0];
  render(target, html`
    <div class="card next-step"><p class="eyebrow">Tu siguiente paso</p>
      <h2>${trust.level === 'formalized' ? '¡Estás formalizado! Mantén tus documentos al día.' : first ? `${first.label} (+${first.gain} puntos)` : 'Sigue vendiendo'}</h2>
      ${first ? html`<a class="btn" href="${first.action || '#/prestador/carnet'}">Hacerlo ahora</a>` : ''}</div>
    <div class="stats">
      <div class="stat card"><span class="n">${p.score}</span><span>Tu puntaje (de 100) · ${trustBadge(p.trust_level)}</span><progress max="100" value="${p.score}"></progress></div>
      <div class="stat card"><span class="n">${stats.carnet_scans}</span><span>Veces que escanearon tu carnet</span></div>
      <div class="stat card"><span class="n">${stats.views}</span><span>Visitas a tu perfil y ofertas</span></div>
      <div class="stat card"><span class="n">${stats.requests}</span><span>Solicitudes recibidas <span class="small muted">(${stats.requests_open} sin responder)</span></span></div>
      <div class="stat card"><span class="n">${stats.contact_clicks}</span><span>Clics en WhatsApp</span></div>
      <div class="stat card"><span class="n">${stats.reviews.avg ?? '—'}</span><span>Calificación (${stats.reviews.n} reseñas)</span></div>
    </div>
    <p class="small muted">Las solicitudes no equivalen a ventas: la plataforma no registra transacciones.</p>
    ${rm.advisor_notes.length ? html`<section class="card"><h2>Orientaciones de tu asesor</h2>${rm.advisor_notes.map((n) => html`<p><strong>${n.advisor}</strong> <span class="small muted">${dateTime(n.created_at)}</span><br>${n.note}</p>`)}</section>` : ''}
    <p class="note small">${rm.disclaimer}</p>`);
}

const BLOCK_NAMES = { presence: 'Presencia', identity: 'Identidad', trust: 'Confianza', formalization: 'Formalización' };

async function carnet(target) {
  const { carnet: c, trust } = await api.get('/api/vendor/me/carnet');
  const nextLevel = trust.nextLevel ? TRUST_LEVEL[trust.nextLevel][0] : null;
  render(target, html`
    <div class="two-col">
      <div>
        <div class="carnet-wrap">${carnetCard(c)}</div>
        <div class="actions no-print">
          <button class="btn" id="print" type="button">Imprimir o guardar PDF</button>
          <a class="btn btn-wa" id="share" target="_blank" rel="noopener noreferrer" href="https://wa.me/?text=${encodeURIComponent(`Mi carnet de vendedor en CartagenaConecta (puedes verificarme): ${c.url}`)}">Compartir por WhatsApp</a>
        </div>
        <div class="actions no-print">
          <label class="btn btn-ghost">Cambiar mi foto<input type="file" id="photo" accept="image/*" hidden></label>
          <button class="btn btn-ghost" id="rotate" type="button">Perdí mi carnet</button>
        </div>
        <p class="small muted no-print">Enlace de tu carnet: <a href="${c.url}">${c.url}</a></p>
      </div>
      <div class="no-print">
        <section class="card">
          <h2>Tu puntaje: ${trust.score}/100</h2>
          <p>${trustBadge(c.level)} ${nextLevel ? html`<span class="small muted">siguiente nivel: ${nextLevel}</span>` : ''}</p>
          <p class="small muted">Verificado: identidad revisada. En camino: puntaje desde 55. Formalizado: puntaje desde 75 y lo obligatorio de tu actividad aprobado.</p>
          ${trust.next.length ? html`<h3>Lo que más puntos te da</h3><ul class="next-list">${trust.next.map((n) => html`<li><a href="${n.action || '#/prestador'}"><strong>+${n.gain}</strong> ${n.label}</a></li>`)}</ul>` : ''}
        </section>
        ${Object.entries(trust.blocks).map(([k, b]) => html`
          <section class="card"><h3>${BLOCK_NAMES[k]} <span class="small muted">${b.points}/${b.max}</span></h3><progress max="${b.max}" value="${b.points}"></progress>
            <ul class="score-list">${trust.items.filter((i) => i.block === k).map((i) => html`<li class="${i.done ? 'done' : ''}"><span aria-hidden="true">${i.done ? '✔' : '○'}</span> ${i.label} <span class="small muted">${i.points}/${Math.round(i.max * 10) / 10}</span></li>`)}</ul>
          </section>`)}
        <p class="small muted">El puntaje solo suma cosas verificadas. Si un documento vence, esos puntos se pierden hasta renovarlo.</p>
      </div>
    </div>`);
  $('#print').addEventListener('click', () => window.print());
  $('#photo').addEventListener('change', async (ev) => {
    const f = ev.target.files[0];
    if (!f) return;
    try { await api.upload('/api/vendor/me/photo', await resizeImage(f)); toast('Foto guardada.'); carnet(target); } catch (e) { toast(e.message, 'error'); }
  });
  $('#rotate').addEventListener('click', async () => {
    if (!confirm(t('Se creará un carnet nuevo y el QR anterior dejará de funcionar. ¿Continuar?'))) return;
    try { await api.post('/api/vendor/me/carnet/rotate'); toast('Listo: el carnet anterior ya no sirve.'); carnet(target); } catch (e) { toast(e.message, 'error'); }
  });
}

async function profileForm(target, p) {
  const cat = await getCatalog();
  const has = (a) => p?.activities.includes(a);
  render(target, html`
    <form id="profile" class="card" novalidate>
      <h2>Caracterización de tu actividad</h2>
      <p class="small muted">Esta información define qué requisitos te aplican. Lo público es: nombre, descripción, zona, actividades y (si lo das) tu WhatsApp.</p>
      <div class="field"><label for="p-name">Nombre de tu negocio o iniciativa</label><input id="p-name" name="business_name" required minlength="3" maxlength="80" value="${p?.business_name || ''}"></div>
      <div class="field"><label for="p-desc">Descripción pública</label><textarea id="p-desc" name="public_description" rows="3" maxlength="1200">${p?.public_description || ''}</textarea></div>
      <div class="field"><label for="p-zone">Barrio o zona</label><select id="p-zone" name="zone" required>${cat.zones.map((z) => html`<option ${p?.zone === z ? raw('selected') : ''}>${z}</option>`)}</select></div>
      <fieldset class="field"><legend>¿Qué actividades ofreces? (elige todas las que apliquen)</legend>
        ${cat.activities.map((a) => html`<label class="check"><input type="checkbox" name="activities" value="${a.code}" data-group="1" ${has(a.code) ? raw('checked') : ''}> <span><strong>${a.name}</strong> <span class="small muted">— ${a.description}</span></span></label>`)}
      </fieldset>
      <label class="check"><input type="checkbox" name="community_based" ${p?.community_based ? raw('checked') : ''}> Es una iniciativa comunitaria o de barrio</label>
      <div class="field"><label for="p-wa">WhatsApp público (opcional, con indicativo, solo números)</label><input id="p-wa" name="public_whatsapp" inputmode="numeric" placeholder="57XXXXXXXXXX" value="${p?.public_whatsapp || ''}"><p class="small muted">Si lo dejas vacío, los turistas te contactan con el formulario de la plataforma.</p></div>
      <div class="field"><label for="p-rnt">Número de RNT (opcional)</label><input id="p-rnt" name="public_rnt_number" value="${p?.public_rnt_number || ''}"><p class="small muted">Solo se muestra cuando un revisor apruebe tu evidencia de RNT.</p></div>
      <p class="form-error" hidden tabindex="-1"></p>
      <button class="btn" type="submit">Guardar y continuar</button>
    </form>`);
  $('#profile').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const d = formData(ev.target);
    const ok = await submitting(ev.target, () => api.put('/api/provider/me', { ...d, community_based: !!d.community_based, activities: d.activities || [] }));
    if (ok) { toast('Perfil guardado.'); await refreshMe(); go(p && p.status !== 'draft' ? '#/prestador/ruta' : '#/prestador/diagnostico'); }
  });
}

async function diagnosis(target, p) {
  const cat = await getCatalog();
  const { roadmap: rm } = await api.get('/api/provider/me/roadmap');
  const answers = rm.answers || {};
  const qs = cat.questions.filter((q) => q.activity === '*' || p.activities.includes(q.activity));
  render(target, html`
    <form id="diag" class="card" novalidate>
      <h2>Diagnóstico de formalización</h2>
      <p class="small muted">Preguntas según tus actividades. Con tus respuestas identificamos qué requisitos te aplican. Es orientativo: no es una decisión legal.</p>
      ${qs.map((q) => html`
        <fieldset class="field question"><legend>${q.text}</legend>
          <p class="small muted">${q.help}</p>
          <div class="radio-row">${q.options.map((o) => html`<label class="pill"><input type="radio" name="${q.code}" value="${o.value}" ${answers[q.code] === o.value ? raw('checked') : ''} required> ${o.label}</label>`)}</div>
        </fieldset>`)}
      <p class="form-error" hidden tabindex="-1"></p>
      <button class="btn" type="submit">Ver mi ruta de formalización</button>
    </form>`);
  $('#diag').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const ok = await submitting(ev.target, () => api.post('/api/provider/me/diagnosis', { answers: formData(ev.target) }));
    if (ok) { toast('Diagnóstico guardado.'); go('#/prestador/ruta'); }
  });
}

function stepCard(s, activityNames) {
  const actionable = s.item_id && ['pending', 'corrections_required', 'rejected', 'expired', 'review_required'].includes(s.status);
  return html`
    <article class="step card ${s.blocking ? 'step-blocking' : ''} ${s.applies ? '' : 'step-na'}">
      <header class="step-head">
        <div><h3>${s.name}</h3><p class="small muted">${s.activity === '*' ? 'Todas las actividades' : activityNames[s.activity] || s.activity} · ${LEVEL[s.level]}${s.blocking ? ' · necesario para ser Formalizado' : ''}</p></div>
        ${statusBadge(ITEM_STATUS, s.status)}
      </header>
      ${s.applies ? html`
        <p>${s.description}</p>
        <p class="why"><strong>¿Por qué te lo pedimos?</strong> ${s.why}</p>
        ${s.needs_advice ? html`<p class="note small">Respondiste "no estoy seguro/a": un asesor revisará contigo si este requisito aplica.</p>` : ''}
        <details><summary>Detalles y fuente</summary>
          <dl class="facts small">
            <dt>Evidencia esperada</dt><dd>${s.expected_evidence}</dd>
            ${s.authority ? html`<dt>Autoridad / responsable</dt><dd>${s.authority}</dd>` : ''}
            ${s.legal_basis ? html`<dt>Referencia normativa</dt><dd>${s.legal_basis}${s.article ? ` — ${s.article}` : ''}</dd>` : ''}
            <dt>Tipo de regla</dt><dd>${badge(...CLASSIFICATION[s.classification])}</dd>
            ${s.official_url ? html`<dt>Fuente oficial</dt><dd><a href="${s.official_url}" target="_blank" rel="noopener noreferrer">${s.official_url}</a></dd>` : ''}
            ${s.verified_on ? html`<dt>Verificado en fuente oficial</dt><dd>${date(`${s.verified_on}T12:00:00`)}</dd>` : ''}
            <dt>Versión de la regla</dt><dd>v${s.rule_version}</dd>
          </dl>
        </details>
        ${s.last_reason && s.status !== 'approved' ? html`<p class="reason"><strong>Observación del revisor:</strong> ${s.last_reason}</p>` : ''}
        ${s.status === 'approved' && s.expires_at ? html`<p class="small">Vigente según la evidencia hasta ${date(s.expires_at)}. Te avisaremos antes de que venza.</p>` : ''}
        ${s.evidence.length ? html`<details><summary>Historial (${s.evidence.length} envío${s.evidence.length > 1 ? 's' : ''}, ${s.reviews.length} revisión${s.reviews.length === 1 ? '' : 'es'})</summary><ul class="small">
          ${s.evidence.map((e) => html`<li>v${e.version} · ${e.kind === 'file' ? e.original_name : 'Declaración'} · ${dateTime(e.created_at)} ${e.kind === 'file' ? html`<button type="button" class="link-btn" data-view="${e.id}">Ver mi archivo</button>` : ''}</li>`)}
          ${s.reviews.map((r) => html`<li>Revisión: ${ITEM_STATUS[r.decision]?.[0] || r.decision} · ${dateTime(r.created_at)} — ${r.reason}</li>`)}</ul></details>` : ''}
        ${actionable && s.evidence_type === 'file' ? html`
          <form class="upload" data-item="${s.item_id}">
            <label class="field"><span>Subir evidencia (PDF, JPG o PNG, máximo 5 MB)</span><input type="file" name="file" accept="application/pdf,image/png,image/jpeg" required></label>
            <p class="form-error" hidden tabindex="-1"></p>
            <button class="btn btn-sm" type="submit">Enviar a revisión</button>
          </form>` : ''}
        ${actionable && s.evidence_type === 'declaration' ? html`
          <form class="declare" data-item="${s.item_id}">
            <label class="check"><input type="checkbox" name="accept" required> Declaro que: ${s.description}</label>
            <div class="field"><label>Detalle (opcional)</label><input name="detail" maxlength="1000"></div>
            <p class="form-error" hidden tabindex="-1"></p>
            <button class="btn btn-sm" type="submit">Enviar declaración</button>
          </form>` : ''}` : html`<p class="small muted">${s.applies_reason}</p>`}
    </article>`;
}

async function roadmap(target, p) {
  const [{ roadmap: rm }, cat] = await Promise.all([api.get('/api/provider/me/roadmap'), getCatalog()]);
  if (!rm.answers) { render(target, html`<div class="card empty"><p>Primero responde el diagnóstico.</p><a class="btn" href="#/prestador/diagnostico">Ir al diagnóstico</a></div>`); return; }
  const names = Object.fromEntries(cat.activities.map((a) => [a.code, a.name]));
  const applicable = rm.steps.filter((s) => s.applies);
  const notApplicable = rm.steps.filter((s) => !s.applies);
  render(target, html`
    <section class="card">
      <h2>Tu ruta de formalización</h2>
      <p>${rm.progress.done} de ${rm.progress.total} requisitos aplicables aprobados.</p>
      <ul class="elig">${Object.entries(rm.eligibility.by_activity).map(([a, v]) => html`<li>${badge(v.eligible ? 'Cumple lo obligatorio' : 'Falta lo obligatorio', v.eligible ? 'ok' : 'warn')} <strong>${names[a]}</strong>${!v.eligible ? html` <span class="small muted">— faltan: ${[...rm.eligibility.general_blockers, ...v.blockers].join(', ')}</span>` : ''}</li>`)}</ul>
      <p class="small note">${rm.disclaimer}</p>
      <p class="small legend">Leyenda: ${badge('Enviado · en revisión', 'warn')} la plataforma recibió tu evidencia · ${badge('Revisado y aprobado por la plataforma', 'ok')} un revisor humano la aprobó (no es una certificación oficial) · ${badge('Pendiente de validación jurídica', 'warn')} la regla aún debe confirmarla un abogado.</p>
    </section>
    ${applicable.map((s) => stepCard(s, names))}
    ${notApplicable.length ? html`<details class="card"><summary>Requisitos que no te aplican (${notApplicable.length})</summary>${notApplicable.map((s) => html`<p><strong>${s.name}</strong> <span class="small muted">— ${s.applies_reason}</span></p>`)}</details>` : ''}`);
  const reload = () => roadmap(target, p);
  $$('form.upload', target).forEach((f) => f.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const file = f.elements.file.files[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) { toast('El archivo supera 5 MB.', 'error'); return; }
    const ok = await submitting(f, () => api.upload(`/api/provider/me/items/${f.dataset.item}/evidence`, file));
    if (ok) { toast('Evidencia enviada a revisión.'); reload(); }
  }));
  $$('form.declare', target).forEach((f) => f.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const d = formData(f);
    const ok = await submitting(f, () => api.post(`/api/provider/me/items/${f.dataset.item}/declaration`, { accept: !!d.accept, detail: d.detail || '' }));
    if (ok) { toast('Declaración enviada a revisión.'); reload(); }
  }));
  $$('[data-view]', target).forEach((b) => b.addEventListener('click', async () => {
    try { const { url } = await api.post(`/api/evidence/${b.dataset.view}/signed-url`); window.open(url, '_blank', 'noopener'); } catch (e) { toast(e.message, 'error'); }
  }));
}

function experienceForm(cat, e = {}, publishable = []) {
  const opt = (v, cur) => (v === cur ? raw('selected') : '');
  const pubMap = Object.fromEntries(publishable.map((c) => [c.code, c.ok]));
  return html`
    <form id="exp-form" class="card" novalidate>
      <h2>${e.id ? 'Editar experiencia' : 'Nueva experiencia'}</h2>
      <p class="small muted">Todo lo que escribas aquí será público cuando publiques. Sé claro con el precio y lo que no incluye: así se gana la confianza.</p>
      <div class="field"><label for="x-cat">Categoría</label><select id="x-cat" name="category_code" required>${cat.categories.map((c) => html`<option value="${c.code}" ${opt(c.code, e.category_code)}>${c.name}${pubMap[c.code] === false ? ' — aún no publicable' : ''}</option>`)}</select>
        <p class="small muted">Si la experiencia usa embarcación, elige "Actividades náuticas". Los recorridos guiados van en "Cultura e historia".</p></div>
      <div class="field"><label for="x-title">Título</label><input id="x-title" name="title" required minlength="5" maxlength="100" value="${e.title || ''}"></div>
      <div class="field"><label for="x-desc">Descripción</label><textarea id="x-desc" name="description" rows="4" required minlength="30" maxlength="2000">${e.description || ''}</textarea></div>
      <div class="two-col">
        <div class="field"><label for="x-price">Precio total informativo en pesos (COP), con impuestos incluidos</label><input id="x-price" name="price_amount" type="number" min="0" step="1000" data-type="int" required value="${e.price_amount ?? ''}"></div>
        <div class="field"><label for="x-unit">Unidad del precio</label><select id="x-unit" name="price_unit">${[['per_person', 'por persona'], ['per_group', 'por grupo'], ['per_hour', 'por hora'], ['per_activity', 'por actividad'], ['per_unit', 'por unidad']].map(([v, l]) => html`<option value="${v}" ${opt(v, e.price_unit)}>${l}</option>`)}</select></div>
      </div>
      <div class="field"><label for="x-pn">Notas del precio (opcional)</label><input id="x-pn" name="price_notes" maxlength="300" value="${e.price_notes || ''}" placeholder="Ej.: niños menores de 6 años no pagan"></div>
      <div class="field"><label for="x-inc">Qué incluye</label><textarea id="x-inc" name="includes" rows="2" required minlength="3">${e.includes || ''}</textarea></div>
      <div class="field"><label for="x-exc">Qué NO incluye</label><textarea id="x-exc" name="excludes" rows="2" required minlength="3">${e.excludes || ''}</textarea></div>
      <div class="field"><label for="x-extra">Costos adicionales conocidos (escribe "Ninguno conocido" si no hay)</label><input id="x-extra" name="extra_costs" required value="${e.extra_costs || ''}"></div>
      <div class="two-col">
        <div class="field"><label for="x-dur">Duración (minutos)</label><input id="x-dur" name="duration_minutes" type="number" min="15" data-type="int" required value="${e.duration_minutes ?? ''}"></div>
        <div class="field"><label for="x-size">Grupo máximo (opcional)</label><input id="x-size" name="max_group_size" type="number" min="1" data-type="int" value="${e.max_group_size ?? ''}"></div>
      </div>
      <div class="field"><label for="x-zone">Zona</label><select id="x-zone" name="zone">${cat.zones.map((z) => html`<option ${opt(z, e.zone)}>${z}</option>`)}</select></div>
      <div class="field"><label for="x-meet">Punto de encuentro</label><input id="x-meet" name="meeting_point" required minlength="5" value="${e.meeting_point || ''}"></div>
      <div class="field"><label for="x-req">Requisitos físicos, de edad o de seguridad</label><input id="x-req" name="requirements" value="${e.requirements || ''}"></div>
      <div class="field"><label for="x-rec">Recomendaciones</label><input id="x-rec" name="recommendations" value="${e.recommendations || ''}"></div>
      ${paymentFields(e.payment_methods)}
      <div class="field"><label for="x-cancel">Condiciones de cancelación o cambios</label><input id="x-cancel" name="cancellation_policy" required minlength="5" value="${e.cancellation_policy || ''}"></div>
      <div class="field"><label for="x-av">Disponibilidad (informativa)</label><input id="x-av" name="availability_note" value="${e.availability_note || ''}" placeholder="Ej.: sábados y domingos en la mañana"></div>
      <div class="field"><label for="x-lang">Idiomas</label><input id="x-lang" name="languages" value="${e.languages || 'Español'}"></div>
      <label class="check"><input type="checkbox" name="community_based" ${e.community_based ? raw('checked') : ''}> Experiencia comunitaria</label>
      <p class="form-error" hidden tabindex="-1"></p>
      <div class="actions"><button class="btn" type="submit">Guardar</button><button class="btn btn-ghost" type="button" id="exp-cancel">Cancelar</button></div>
    </form>`;
}

async function experiences(target) {
  const [{ items, publishable_categories: pc }, cat] = await Promise.all([api.get('/api/provider/me/experiences'), getCatalog()]);
  const statusLabel = { draft: ['Borrador', 'muted'], published: ['Publicada', 'ok'], suspended: ['Suspendida', 'danger'], archived: ['Archivada', 'muted'] };
  render(target, html`
    <div class="section-head"><h2>Tus ofertas y precios</h2><div class="actions"><button class="btn" id="quick-exp">Oferta rápida</button><button class="btn btn-ghost" id="new-exp">Oferta completa</button></div></div>
    <p class="small muted">Tu lista de precios es lo primero que ve el turista al escanear tu carnet. Puedes publicar sin documentos.</p>
    <div id="exp-editor"></div>
    ${items.length ? items.map((e) => html`
      <article class="card row exp-row">
        <div class="exp-thumb">${e.photo_url ? html`<img src="${e.photo_url}" alt="Foto de ${e.title}" loading="lazy">` : html`<span class="exp-thumb-empty" aria-hidden="true">${icon('camera', 26)}</span>`}</div>
        <div class="exp-info">
          <h3>${e.title}</h3>
          <p class="small muted">${cop(e.price_amount)} ${e.price_unit_label} · ${hours(e.duration_minutes)} · ${e.zone}</p>
          ${e.suspended_reason ? html`<p class="reason small">${e.suspended_reason}</p>` : ''}
        </div>
        <div class="row-actions">
          ${badge(...statusLabel[e.status])}
          ${e.status === 'published' ? html`<a class="btn btn-sm btn-ghost" href="#/experiencia/${e.id}">Ver ficha</a><button class="btn btn-sm btn-ghost" data-unpub="${e.id}">Despublicar</button>` : html`<button class="btn btn-sm" data-pub="${e.id}" ${e.can_publish ? '' : raw('disabled')}>Publicar</button>`}
          <button class="btn btn-sm btn-ghost" data-edit="${e.id}">Editar</button>
          <label class="btn btn-sm btn-ghost">${e.photo_url ? 'Cambiar foto' : 'Agregar foto'}<input type="file" accept="image/*" hidden data-photo="${e.id}"></label>
        </div>
      </article>`) : html`<div class="card empty"><p>Aún no tienes experiencias.</p></div>`}`);
  const editor = $('#exp-editor', target);
  const open = (e) => {
    render(editor, experienceForm(cat, e, pc));
    editor.scrollIntoView({ behavior: 'smooth' });
    $('#exp-cancel', editor).addEventListener('click', () => render(editor, ''));
    $('#exp-form', editor).addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const d = withPayments(formData(ev.target));
      d.community_based = !!d.community_based;
      const ok = await submitting(ev.target, () => (e?.id ? api.put(`/api/provider/me/experiences/${e.id}`, d) : api.post('/api/provider/me/experiences', d)));
      if (ok) { toast('Experiencia guardada.'); experiences(target); }
    });
  };
  $('#new-exp', target).addEventListener('click', () => open({}));
  $('#quick-exp', target).addEventListener('click', () => {
    render(editor, html`
      <form id="quick-form" class="card" novalidate>
        <h2>Oferta rápida</h2>
        <div class="field"><label for="q-t">¿Qué vendes?</label><input id="q-t" name="title" maxlength="100" required placeholder="Ej.: Coco frío"></div>
        <div class="two-col">
          <div class="field"><label for="q-p">Precio en pesos</label><input id="q-p" name="price_amount" type="number" inputmode="numeric" min="0" step="500" data-type="int" required></div>
          <div class="field"><label for="q-u">Se cobra</label><select id="q-u" name="price_unit">${Object.entries(cat.price_units).map(([v, l]) => html`<option value="${v}" ${v === 'per_unit' ? raw('selected') : ''}>${l}</option>`)}</select></div>
        </div>
        ${paymentFields()}
        <p class="form-error" hidden tabindex="-1"></p>
        <div class="actions"><button class="btn" type="submit">Publicar ahora</button><button class="btn btn-ghost" type="button" id="q-cancel">Cancelar</button></div>
      </form>`);
    editor.scrollIntoView({ behavior: 'smooth' });
    $('#q-cancel', editor).addEventListener('click', () => render(editor, ''));
    $('#quick-form', editor).addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const ok = await submitting(ev.target, () => api.post('/api/provider/me/quick-offer', withPayments(formData(ev.target))));
      if (ok) { toast('¡Publicada! Ya aparece en el catálogo.'); experiences(target); }
    });
  });
  $$('[data-edit]', target).forEach((b) => b.addEventListener('click', () => open(items.find((x) => x.id === Number(b.dataset.edit)))));
  $$('[data-pub]', target).forEach((b) => b.addEventListener('click', async () => {
    try { await api.post(`/api/provider/me/experiences/${b.dataset.pub}/publish`); toast('¡Publicada! Ya aparece en el catálogo.'); experiences(target); } catch (e) { toast(e.message, 'error'); }
  }));
  $$('[data-photo]', target).forEach((inp) => inp.addEventListener('change', async () => {
    const f = inp.files[0];
    if (!f) return;
    try { await api.upload(`/api/provider/me/experiences/${inp.dataset.photo}/photo`, await resizeImage(f, 1000)); toast('Foto guardada.'); experiences(target); } catch (e) { toast(e.message, 'error'); }
  }));
  $$('[data-unpub]', target).forEach((b) => b.addEventListener('click', async () => {
    try { await api.post(`/api/provider/me/experiences/${b.dataset.unpub}/unpublish`); toast('Experiencia despublicada.'); experiences(target); } catch (e) { toast(e.message, 'error'); }
  }));
}

async function requests(target) {
  const { items } = await api.get('/api/provider/me/requests');
  render(target, html`
    <h2>Solicitudes recibidas</h2>
    <p class="small muted">Responde, acepta o rechaza. El precio final y el pago los acuerdas directamente con el turista.</p>
    ${items.length ? html`<ul class="list">${items.map((r) => html`
      <li class="card row"><div><a href="#/solicitud/${r.id}"><strong>${r.experience_title}</strong></a><p class="small muted">${r.tourist_name} · ${r.group_size} persona(s) · ${r.preferred_date || 'sin fecha'} · ${dateTime(r.created_at)}</p></div>${badge(r.status_label, REQUEST_STATUS_TONE[r.status])}</li>`)}</ul>`
      : html`<div class="card empty"><p>Aún no has recibido solicitudes.</p></div>`}`);
}

async function reviews(target) {
  const { items } = await api.get('/api/provider/me/reviews');
  render(target, html`
    <h2>Reseñas</h2>
    ${items.length ? items.map((r) => html`
      <article class="card review">
        <p><strong>${'★'.repeat(r.rating)}${'☆'.repeat(5 - r.rating)}</strong> · ${r.author} · ${r.experience_title} ${r.status === 'hidden' ? badge('Oculta por moderación', 'danger') : ''}</p>
        <p>${r.comment}</p>
        ${r.provider_response ? html`<div class="response"><strong>Tu respuesta:</strong> ${r.provider_response}</div>` : html`
          <form data-respond="${r.id}" novalidate><div class="field"><label>Responder públicamente</label><textarea name="response" rows="2" required minlength="5" maxlength="800"></textarea></div><p class="form-error" hidden tabindex="-1"></p><button class="btn btn-sm" type="submit">Publicar respuesta</button></form>
          <details class="report"><summary>Reportar reseña (spam, extorsión, falsa)</summary><form data-report="${r.id}"><div class="field"><label>Motivo</label><input name="reason" required minlength="5"></div><p class="form-error" hidden tabindex="-1"></p><button class="btn btn-sm btn-ghost" type="submit">Enviar a moderación</button></form></details>`}
      </article>`) : html`<div class="card empty"><p>Aún no tienes reseñas. Solo pueden reseñar turistas con una solicitud aceptada y realizada.</p></div>`}`);
  $$('[data-respond]', target).forEach((f) => f.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const ok = await submitting(f, () => api.post(`/api/reviews/${f.dataset.respond}/response`, formData(f)));
    if (ok) { toast('Respuesta publicada.'); reviews(target); }
  }));
  $$('[data-report]', target).forEach((f) => f.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const ok = await submitting(f, () => api.post(`/api/reviews/${f.dataset.report}/report`, formData(f)));
    if (ok) toast('Reporte enviado a moderación.');
  }));
}
