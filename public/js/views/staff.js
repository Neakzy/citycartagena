// Vistas de equipo: revisión documental, asesoría, editorial, moderación y administración.
import { api } from '../api.js';
import { trustBadge } from './vendor.js';
import { t } from '../i18n.js';
import { html, raw, render, $, $$, toast, formData, submitting, badge, statusBadge, dateTime, date,
  ITEM_STATUS, PROVIDER_STATUS, CLASSIFICATION, LEVEL, TRUST_LEVEL, askDialog } from '../ui.js';
import { requireLogin, hasRole, getCatalog, go } from '../state.js';

function guard(main, role) {
  if (!requireLogin()) return false;
  if (!hasRole(role)) { render(main, html`<div class="card empty"><h1>Sin permiso</h1><p>Tu cuenta no tiene el rol necesario para esta sección.</p></div>`); return false; }
  return true;
}

// ── Revisión documental ──
export async function review(main, itemId) {
  if (!guard(main, 'document_reviewer')) return;
  if (itemId) return reviewItem(main, itemId);
  const { items } = await api.get('/api/review/queue');
  render(main, html`
    <h1>Revisión de evidencias</h1>
    <p class="small muted">Revisa cada evidencia contra la regla vigente. Tu decisión queda registrada con fecha, motivo y versión de la regla, y no puede editarse.</p>
    ${items.length ? html`<ul class="list">${items.map((i) => html`
      <li class="card row"><div><a href="#/revision/${i.id}"><strong>${i.rule_name}</strong></a><p class="small muted">${i.business_name} · ${i.zone} · esperando desde ${dateTime(i.updated_at)} ${i.is_demo ? '· demo' : ''}</p></div>
      <div>${statusBadge(ITEM_STATUS, i.status)} ${i.own_profile ? badge('Tu propio perfil: no puedes revisarlo', 'danger') : ''}</div></li>`)}</ul>`
      : html`<div class="card empty"><p>No hay evidencias pendientes. 🎉</p></div>`}`);
}

async function reviewItem(main, id) {
  const d = await api.get(`/api/review/items/${id}`);
  const latest = d.evidence[0];
  const pending = ['submitted', 'review_required'].includes(d.item.status);
  render(main, html`
    <nav class="crumbs"><a href="#/revision">Revisión</a> / <span>${d.rule.name}</span></nav>
    <div class="detail">
      <div class="detail-main">
        <h1>${d.rule.name}</h1>
        <p>${d.provider.business_name} · ${d.provider.zone} ${d.provider.is_demo ? badge('Demo', 'muted') : ''} ${statusBadge(ITEM_STATUS, d.item.status)}</p>
        ${d.provider.photo_url ? html`<div class="card"><p class="small muted">Foto del carnet del vendedor, para compararla con el documento:</p><img class="review-photo" src="${d.provider.photo_url}" alt="Foto del vendedor"></div>` : html`<p class="small note">El vendedor aún no subió su foto del carnet.</p>`}
        ${d.rule.code === 'GEN-IDENT' ? html`<p class="small note">Por privacidad, la imagen del documento se borra automáticamente al registrar tu decisión.</p>` : ''}
        <section class="card">
          <h2>Regla vigente (v${d.rule.version})</h2>
          <dl class="facts">
            <dt>Descripción</dt><dd>${d.rule.description}</dd>
            <dt>Evidencia esperada</dt><dd>${d.rule.expected_evidence}</dd>
            <dt>Método de verificación</dt><dd>${d.rule.verification_method}</dd>
            <dt>Nivel</dt><dd>${LEVEL[d.rule.level]}${d.rule.blocks_publication ? ' · necesario para Formalizado' : ''}</dd>
            <dt>Clasificación</dt><dd>${badge(...CLASSIFICATION[d.rule.classification])}</dd>
            ${d.rule.legal_basis ? html`<dt>Referencia</dt><dd>${d.rule.legal_basis}</dd>` : ''}
            ${d.rule.evidence_validity_days ? html`<dt>Vigencia por defecto</dt><dd>${d.rule.evidence_validity_days} días</dd>` : ''}
          </dl>
        </section>
        <section class="card">
          <h2>Evidencias enviadas</h2>
          <ul>${d.evidence.map((e) => html`<li>v${e.version} · ${dateTime(e.created_at)} · ${e.kind === 'file' ? html`${e.original_name} (${e.mime}, ${Math.round(e.size_bytes / 1024)} KB) <button type="button" class="link-btn" data-view="${e.id}">Abrir (enlace temporal de 5 min)</button>` : html`Declaración: “${e.declaration_text}”`}</li>`)}</ul>
          <p class="small muted">Cada apertura queda registrada en la bitácora de auditoría.</p>
        </section>
        <section class="card"><h2>Historial de revisiones</h2>
          ${d.reviews.length ? html`<ul>${d.reviews.map((r) => html`<li>${dateTime(r.created_at)} · ${r.reviewer} · ${ITEM_STATUS[r.decision]?.[0]} (regla v${r.rule_version}) — ${r.reason}</li>`)}</ul>` : html`<p class="muted">Sin revisiones previas.</p>`}
        </section>
      </div>
      <aside class="detail-side">
        ${d.own_profile ? html`<div class="card"><p>No puedes revisar evidencias de tu propio perfil.</p></div>` : pending && latest ? html`
        <form id="decision" class="card" novalidate>
          <h2>Decisión</h2>
          <fieldset class="field"><legend>Resultado</legend>
            <label class="check"><input type="radio" name="decision" value="approved" required> Aprobar</label>
            <label class="check"><input type="radio" name="decision" value="corrections_required"> Requiere corrección</label>
            <label class="check"><input type="radio" name="decision" value="rejected"> Rechazar</label>
          </fieldset>
          <div class="field"><label for="d-reason">Motivo (claro y accionable para el prestador)</label><textarea id="d-reason" name="reason" rows="3" required minlength="5" maxlength="1000"></textarea></div>
          <div class="field"><label for="d-exp">Vence el (opcional; si no, se usa la vigencia por defecto)</label><input id="d-exp" name="expires_at" type="date"></div>
          <p class="small note">Aprobar significa que la evidencia cumple la regla interna. No es una autorización estatal.</p>
          <p class="form-error" hidden tabindex="-1"></p>
          <button class="btn" type="submit">Registrar decisión</button>
        </form>` : html`<div class="card"><p>Este requisito no está pendiente de revisión.</p></div>`}
      </aside>
    </div>`);
  $$('[data-view]').forEach((b) => b.addEventListener('click', async () => {
    try { const { url } = await api.post(`/api/evidence/${b.dataset.view}/signed-url`); window.open(url, '_blank', 'noopener'); } catch (e) { toast(e.message, 'error'); }
  }));
  $('#decision')?.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const ok = await submitting(ev.target, () => api.post(`/api/review/items/${id}`, formData(ev.target)));
    if (ok) { toast('Decisión registrada y notificada al prestador.'); go('#/revision'); }
  });
}

// ── Asesoría de formalización ──
export async function advisor(main) {
  if (!guard(main, 'formalization_advisor')) return;
  const { items } = await api.get('/api/advisor/providers');
  render(main, html`
    <h1>Acompañamiento a prestadores</h1>
    <p class="small muted">Ves el avance y los bloqueos, no los documentos. Deja orientaciones claras; las verá el prestador en su panel.</p>
    ${items.map((p) => html`
      <article class="card">
        <div class="row"><div><h2>${p.business_name}</h2><p class="small muted">${p.zone} · ${p.progress.done}/${p.progress.total} requisitos aprobados ${p.is_demo ? '· demo' : ''}</p></div>${statusBadge(PROVIDER_STATUS, p.status)}</div>
        ${p.blockers.length ? html`<p class="small"><strong>Necesarios para Formalizado:</strong> ${p.blockers.map((b) => `${b.name} (${ITEM_STATUS[b.status]?.[0] || b.status})`).join('; ')}</p>` : ''}
        ${p.needs_advice.length ? html`<p class="small note">Requieren orientación (respondió "no estoy seguro/a"): ${p.needs_advice.join('; ')}</p>` : ''}
        <form data-note="${p.id}" novalidate><div class="field"><label>Nueva orientación</label><textarea name="note" rows="2" required minlength="5" maxlength="1000"></textarea></div><p class="form-error" hidden tabindex="-1"></p><button class="btn btn-sm" type="submit">Enviar orientación</button></form>
      </article>`)}`);
  $$('[data-note]').forEach((f) => f.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const ok = await submitting(f, () => api.post(`/api/advisor/providers/${f.dataset.note}/notes`, formData(f)));
    if (ok) { toast('Orientación enviada.'); f.reset(); }
  }));
}

// ── Editorial ──
export async function editorial(main) {
  if (!guard(main, 'content_editor')) return;
  const [{ items }, cat] = await Promise.all([api.get('/api/editor/places'), getCatalog()]);
  const kinds = { place: 'Lugar', event: 'Evento', news: 'Novedad', route: 'Ruta' };
  const form = (p = {}) => html`
    <form id="place-form" class="card" novalidate>
      <h2>${p.id ? 'Editar contenido' : 'Nuevo contenido editorial'}</h2>
      <div class="two-col">
        <div class="field"><label for="e-kind">Tipo</label><select id="e-kind" name="kind">${Object.entries(kinds).map(([v, l]) => html`<option value="${v}" ${p.kind === v ? raw('selected') : ''}>${l}</option>`)}</select></div>
        <div class="field"><label for="e-zone">Zona</label><select id="e-zone" name="zone">${cat.zones.map((z) => html`<option ${p.zone === z ? raw('selected') : ''}>${z}</option>`)}</select></div>
      </div>
      <div class="field"><label for="e-title">Título</label><input id="e-title" name="title" required value="${p.title || ''}"></div>
      <div class="field"><label for="e-sum">Resumen</label><input id="e-sum" name="summary" required value="${p.summary || ''}"></div>
      <div class="field"><label for="e-body">Texto</label><textarea id="e-body" name="body" rows="6" required>${p.body || ''}</textarea></div>
      <div class="field"><label for="e-src">Fuente o nota editorial</label><input id="e-src" name="source_note" value="${p.source_note || ''}" placeholder="De dónde proviene la información y cuándo se verificó"></div>
      <label class="check"><input type="checkbox" name="published" ${p.published === 0 ? '' : raw('checked')}> Publicado</label>
      <p class="small muted">No asocies negocios o experiencias comerciales a lugares públicos sin que existan en el catálogo.</p>
      <p class="form-error" hidden tabindex="-1"></p>
      <button class="btn" type="submit">Guardar</button>
    </form>`;
  render(main, html`
    <h1>Gestión editorial</h1>
    <p class="small muted">Lugares, rutas, eventos y novedades. Son informativos: no se reservan. Los editores no pueden cambiar estados de cumplimiento.</p>
    <div id="editor-box">${form()}</div>
    <h2>Contenido existente</h2>
    <ul class="list">${items.map((p) => html`<li class="card row"><div><strong>${p.title}</strong><p class="small muted">${kinds[p.kind]} · ${p.zone} · ${p.published ? 'publicado' : 'oculto'} · ${date(p.updated_at)}</p></div><button class="btn btn-sm btn-ghost" data-edit="${p.id}">Editar</button></li>`)}</ul>`);
  const bind = (p) => $('#place-form').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const d = formData(ev.target);
    d.published = !!d.published;
    const ok = await submitting(ev.target, () => (p?.id ? api.put(`/api/editor/places/${p.id}`, d) : api.post('/api/editor/places', d)));
    if (ok) { toast('Contenido guardado.'); editorial(main); }
  });
  bind();
  $$('[data-edit]').forEach((b) => b.addEventListener('click', () => {
    const p = items.find((x) => x.id === Number(b.dataset.edit));
    render($('#editor-box'), form(p));
    bind(p);
    $('#editor-box').scrollIntoView({ behavior: 'smooth' });
  }));
}

// ── Moderación ──
export async function moderation(main) {
  if (!guard(main, 'moderator')) return;
  const [{ items }, { items: vreports }] = await Promise.all([api.get('/api/moderation/reports'), api.get('/api/moderation/vendor-reports')]);
  render(main, html`
    <h1>Moderación</h1>
    <p class="small muted">Decide con motivos. Cada decisión queda en la bitácora de auditoría.</p>
    <h2>Reportes de vendedores (desde el QR)</h2>
    ${vreports.length ? vreports.map((r) => html`
      <article class="card">
        <p>${badge(r.status === 'open' ? 'Abierto' : 'Resuelto', r.status === 'open' ? 'warn' : 'muted')} · <strong>${r.business_name}</strong> ${trustBadge(r.trust_level)} · ${dateTime(r.created_at)}</p>
        <p><strong>Motivo del reporte:</strong> ${r.reason}</p>
        ${r.status === 'open' ? html`<form data-vmod="${r.id}" novalidate><div class="field"><label>Resolución (motivo)</label><input name="resolution" required minlength="5"></div><p class="form-error" hidden tabindex="-1"></p><button class="btn btn-sm" type="submit">Marcar como resuelto</button></form>` : html`<p class="small muted">Resolución: ${r.resolution}</p>`}
      </article>`) : html`<div class="card empty"><p>No hay reportes de vendedores.</p></div>`}
    <h2>Reseñas reportadas</h2>
    ${items.length ? items.map((r) => html`
      <article class="card">
        <p>${badge(r.status === 'open' ? 'Abierto' : 'Resuelto', r.status === 'open' ? 'warn' : 'muted')} · ${r.experience_title} · ${dateTime(r.created_at)}</p>
        <blockquote>${'★'.repeat(r.rating)} — ${r.comment}</blockquote>
        <p><strong>Motivo del reporte:</strong> ${r.reason}</p>
        ${r.status === 'open' ? html`
          <form data-mod="${r.id}" novalidate>
            <div class="field"><label>Resolución (motivo)</label><input name="resolution" required minlength="5"></div>
            <p class="form-error" hidden tabindex="-1"></p>
            <button class="btn btn-sm" name="action" value="keep" type="submit">Mantener visible</button>
            <button class="btn btn-sm btn-ghost" name="action" value="hide" type="submit">Ocultar reseña</button>
          </form>` : html`<p class="small muted">Resolución: ${r.resolution} · reseña ${r.review_status === 'hidden' ? 'oculta' : 'visible'}</p>`}
      </article>`) : html`<div class="card empty"><p>No hay reportes.</p></div>`}`);
  $$('[data-vmod]').forEach((f) => f.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const ok = await submitting(f, () => api.post(`/api/moderation/vendor-reports/${f.dataset.vmod}`, formData(f)));
    if (ok) { toast('Reporte resuelto.'); moderation(main); }
  }));
  $$('[data-mod]').forEach((f) => f.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const action = ev.submitter?.value || 'keep';
    const ok = await submitting(f, () => api.post(`/api/moderation/reports/${f.dataset.mod}`, { action, resolution: formData(f).resolution }));
    if (ok) { toast('Reporte resuelto.'); moderation(main); }
  }));
}

// ── Administración ──
const ADMIN_TABS = [['', 'Métricas'], ['reglas', 'Reglas'], ['usuarios', 'Usuarios y roles'], ['publicaciones', 'Publicaciones'], ['auditoria', 'Auditoría'], ['privacidad', 'Derechos de datos']];
const ROLES = ['tourist', 'provider', 'admin', 'document_reviewer', 'formalization_advisor', 'content_editor', 'moderator'];

export async function admin(main, tab = '') {
  if (!guard(main, 'admin')) return;
  render(main, html`<h1>Administración</h1><nav class="tabs">${ADMIN_TABS.map(([k, l]) => html`<a href="#/admin${k ? `/${k}` : ''}" ${k === tab ? raw('aria-current="page"') : ''}>${l}</a>`)}</nav><div id="tab"></div>`);
  const t = $('#tab');
  if (tab === 'reglas') return adminRules(t);
  if (tab === 'usuarios') return adminUsers(t);
  if (tab === 'publicaciones') return adminPublications(t);
  if (tab === 'auditoria') {
    const { items } = await api.get('/api/admin/audit');
    render(t, html`<table class="table"><thead><tr><th>Fecha</th><th>Actor</th><th>Acción</th><th>Entidad</th><th>Detalles</th></tr></thead><tbody>${items.map((a) => html`<tr><td>${dateTime(a.created_at)}</td><td>${a.actor || 'sistema'}</td><td>${a.action}</td><td>${a.entity} ${a.entity_id || ''}</td><td class="small">${a.details || ''}</td></tr>`)}</tbody></table>`);
    return;
  }
  if (tab === 'privacidad') {
    const { items } = await api.get('/api/admin/privacy-requests');
    render(t, items.length ? html`<ul class="list">${items.map((r) => html`<li class="card"><strong>${r.kind}</strong> · ${r.email} · ${dateTime(r.created_at)} · ${r.status}<p>${r.message}</p></li>`)}</ul>` : html`<p class="muted">Sin solicitudes.</p>`);
    return;
  }
  const m = await api.get('/api/metrics');
  const list = (rows, k) => (rows.length ? html`<ul>${rows.map((r) => html`<li>${r[k]}: ${r.n}</li>`)}</ul>` : html`<p class="muted small">Sin datos</p>`);
  render(t, html`
    <p class="note">${m.note}</p>
    <div class="stats">
      <div class="stat card"><span class="n">${m.providers.registered}</span><span>Prestadores (${m.providers.registered_demo} demo)</span></div>
      <div class="stat card"><span class="n">${m.providers.diagnoses_completed}</span><span>Diagnósticos completados</span></div>
      <div class="stat card"><span class="n">${m.providers.roadmaps_started}</span><span>Rutas iniciadas (con evidencia)</span></div>
      <div class="stat card"><span class="n">${m.providers.avg_score}</span><span>Puntaje promedio de los vendedores</span></div>
      <div class="stat card"><span class="n">${m.demand.carnet_scans}</span><span>Escaneos de carnets</span></div>
      <div class="stat card"><span class="n">${m.providers.avg_review_resolution_hours ?? '—'}</span><span>Horas promedio hasta revisión</span></div>
      <div class="stat card"><span class="n">${m.demand.contact_requests}</span><span>Solicitudes (${m.demand.response_rate_pct ?? '—'}% respondidas)</span></div>
      <div class="stat card"><span class="n">${m.experiences.updated_last_90_days_pct ?? '—'}%</span><span>Fichas actualizadas en 90 días</span></div>
      <div class="stat card"><span class="n">${m.trust.reports_open}</span><span>Reportes abiertos</span></div>
    </div>
    <div class="two-col">
      <section class="card"><h2>Vendedores por nivel</h2><ul>${Object.entries(TRUST_LEVEL).map(([k, [l]]) => html`<li>${l}: ${m.providers.by_level[k] || 0}</li>`)}</ul></section>
      <section class="card"><h2>Estado de formalización</h2><ul>${Object.entries(m.providers.by_status).map(([k, v]) => html`<li>${PROVIDER_STATUS[k]?.[0] || k}: ${v}</li>`)}</ul></section>
      <section class="card"><h2>Visitas por zona</h2>${list(m.demand.views_by_zone, 'zone')}</section>
      <section class="card"><h2>Solicitudes por zona</h2>${list(m.demand.requests_by_zone, 'zone')}</section>
      <section class="card"><h2>Publicadas por categoría</h2>${list(m.experiences.by_category, 'category')}</section>
    </div>`);
}

async function adminRules(t) {
  const { items } = await api.get('/api/admin/rules');
  render(t, html`
    <p class="small muted">Cada cambio crea una versión nueva e inmutable, queda auditado y puede exigir nueva revisión de evidencias aprobadas. Para marcar una regla como "obligación legal verificada" debes registrar la URL oficial consultada.</p>
    ${items.map((r) => html`
      <details class="card">
        <summary><strong>${r.code}</strong> — ${r.name} · v${r.version} · ${LEVEL[r.level]} ${badge(...CLASSIFICATION[r.classification])}</summary>
        <form data-rule="${r.code}" novalidate>
          <div class="two-col">
            <div class="field"><label>Nivel</label><select name="level">${Object.entries(LEVEL).map(([v, l]) => html`<option value="${v}" ${v === r.level ? raw('selected') : ''}>${l}</option>`)}</select></div>
            <div class="field"><label>Clasificación</label><select name="classification">${Object.entries(CLASSIFICATION).map(([v, [l]]) => html`<option value="${v}" ${v === r.classification ? raw('selected') : ''}>${l}</option>`)}</select></div>
          </div>
          <label class="check"><input type="checkbox" name="blocks_publication" ${r.blocks_publication ? raw('checked') : ''}> Obligatorio para Formalizado</label>
          <div class="field"><label>Referencia normativa</label><input name="legal_basis" value="${r.legal_basis || ''}"></div>
          <div class="field"><label>URL oficial consultada</label><input name="official_url" value="${r.official_url || ''}" placeholder="https://…"></div>
          <div class="field"><label>Motivo del cambio (obligatorio)</label><input name="reason" required minlength="10"></div>
          <label class="check"><input type="checkbox" name="requires_rereview"> Exigir nueva revisión de evidencias ya aprobadas</label>
          <p class="form-error" hidden tabindex="-1"></p>
          <button class="btn btn-sm" type="submit">Crear nueva versión</button>
        </form>
        <h4>Historial</h4><ul class="small">${r.history.map((h) => html`<li>v${h.version} · ${dateTime(h.created_at)} · ${h.change_reason}</li>`)}</ul>
      </details>`)}`);
  $$('[data-rule]', t).forEach((f) => f.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const d = formData(f);
    const rule = items.find((x) => x.code === f.dataset.rule);
    const changes = {};
    if (d.level !== rule.level) changes.level = d.level;
    if (d.classification !== rule.classification) changes.classification = d.classification;
    if (!!d.blocks_publication !== !!rule.blocks_publication) changes.blocks_publication = !!d.blocks_publication;
    if ((d.legal_basis || '') !== (rule.legal_basis || '')) changes.legal_basis = d.legal_basis;
    if ((d.official_url || '') !== (rule.official_url || '') && d.official_url) changes.official_url = d.official_url;
    const ok = await submitting(f, () => api.post(`/api/admin/rules/${f.dataset.rule}/versions`, { changes, reason: d.reason, requires_rereview: !!d.requires_rereview }));
    if (ok) { toast(`Regla actualizada a v${ok.version}. Prestadores afectados: ${ok.affectedProviders}.`); adminRules(t); }
  }));
}

async function adminUsers(t) {
  const { items } = await api.get('/api/admin/users');
  render(t, html`<table class="table"><thead><tr><th>Usuario</th><th>Roles</th><th>Cambiar rol</th></tr></thead><tbody>${items.map((u) => html`
    <tr><td>${u.display_name}<br><span class="small muted">${u.email}${u.is_demo ? ' · demo' : ''}</span></td><td>${u.roles.join(', ')}</td>
    <td><form class="inline" data-user="${u.id}"><select name="role">${ROLES.map((r) => html`<option>${r}</option>`)}</select><button class="btn btn-sm" name="grant" value="1">Otorgar</button><button class="btn btn-sm btn-ghost" name="grant" value="0">Quitar</button></form></td></tr>`)}</tbody></table>`);
  $$('[data-user]', t).forEach((f) => f.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    try { await api.post(`/api/admin/users/${f.dataset.user}/roles`, { role: f.elements.role.value, grant: ev.submitter?.value === '1' }); toast('Roles actualizados.'); adminUsers(t); } catch (e) { toast(e.message, 'error'); }
  }));
}

async function adminPublications(t) {
  const [{ items: provs }, { items: exps }] = await Promise.all([api.get('/api/admin/providers'), api.get('/api/admin/experiences')]);
  render(t, html`
    <h2>Prestadores</h2>
    <table class="table"><tbody>${provs.map((p) => html`<tr><td>${p.business_name}<br><span class="small muted">${p.zone}</span></td><td>${statusBadge(PROVIDER_STATUS, p.status)}${p.suspended_reason ? html`<p class="small">${p.suspended_reason}</p>` : ''}</td>
      <td><button class="btn btn-sm btn-ghost" data-prov="${p.id}" data-suspend="${p.manually_suspended ? '0' : '1'}">${p.manually_suspended ? 'Reactivar' : 'Suspender'}</button></td></tr>`)}</tbody></table>
    <h2>Experiencias</h2>
    <table class="table"><tbody>${exps.map((e) => html`<tr><td>${e.title}<br><span class="small muted">${e.business_name}</span></td><td>${e.status}${e.suspended_reason ? html`<p class="small">${e.suspended_reason}</p>` : ''}</td>
      <td>${e.status === 'published' ? html`<button class="btn btn-sm btn-ghost" data-exp="${e.id}">Suspender</button> ` : ''}${e.status !== 'archived' ? html`<button class="btn btn-sm btn-ghost" data-del="${e.id}">Eliminar</button>` : ''}</td></tr>`)}</tbody></table>`);
  $$('[data-prov]', t).forEach((b) => b.addEventListener('click', async () => {
    const suspending = b.dataset.suspend === '1';
    const reason = await askDialog({ title: suspending ? 'Suspender prestador' : 'Reactivar prestador', field: 'Motivo (mínimo 10 caracteres)', min: 10, ok: suspending ? 'Suspender' : 'Reactivar', danger: suspending });
    if (!reason) return;
    try { await api.post(`/api/admin/providers/${b.dataset.prov}/suspension`, { suspend: b.dataset.suspend === '1', reason }); toast('Actualizado.'); adminPublications(t); } catch (e) { toast(e.message, 'error'); }
  }));
  $$('[data-exp]', t).forEach((b) => b.addEventListener('click', async () => {
    const reason = await askDialog({ title: 'Suspender experiencia', field: 'Motivo de la suspensión (mínimo 10 caracteres)', min: 10, ok: 'Suspender', danger: true });
    if (!reason) return;
    try { await api.post(`/api/admin/experiences/${b.dataset.exp}/suspend`, { reason }); toast('Experiencia suspendida.'); adminPublications(t); } catch (e) { toast(e.message, 'error'); }
  }));
  $$('[data-del]', t).forEach((b) => b.addEventListener('click', async () => {
    if (!(await askDialog({ title: 'Eliminar experiencia', text: 'El vendedor no podrá recuperarla. Si ya tiene solicitudes o reseñas, se archiva para conservar el historial.', ok: 'Eliminar', danger: true }))) return;
    try { await api.post(`/api/admin/experiences/${b.dataset.del}/delete`, {}); toast('Experiencia eliminada.'); adminPublications(t); } catch (e) { toast(e.message, 'error'); }
  }));
}
