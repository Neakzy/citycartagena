// Vistas públicas: inicio, catálogo, detalle, perfil público, barrios/lugares, indicadores.
import { api } from '../api.js';
import { html, raw, render, $, $$, cop, hours, date, toast, formData, submitting, badge, stars, cover, CLASSIFICATION, TRUST_DESC } from '../ui.js';
import { trustBadge } from './vendor.js';
import { state, getCatalog, hasRole, go } from '../state.js';
import { getLang } from '../i18n.js';

const qs = () => new URLSearchParams(location.hash.split('?')[1] || '');

export function experienceCard(e) {
  return html`
    <article class="exp-card">
      <a href="#/experiencia/${e.id}" class="exp-link">
        ${cover(e.category_code, e.category_name)}
        <div class="exp-body">
          <h3>${e.title}</h3>
          <p class="meta">${e.zone} · ${hours(e.duration_minutes)}</p>
          <p class="price"><strong>${cop(e.price_amount)}</strong> <span>${e.price_unit_label}</span> <span class="muted small">· precio informativo</span></p>
          <p class="meta">${stars(e.rating.average, e.rating.count)}</p>
          <p class="chips">
            ${trustBadge(e.trust_level)}
            ${e.community_based ? badge('Comunitaria', 'purple') : ''}
            ${e.is_demo ? badge('Dato demo', 'muted') : ''}
          </p>
          <p class="small muted">${e.provider_name}</p>
        </div>
      </a>
    </article>`;
}

export async function home(main) {
  const [{ items }, places] = await Promise.all([api.get('/api/experiences?community=1'), api.get('/api/places')]);
  render(main, html`
    <section class="hero">
      <div>
        <p class="eyebrow">Cartagena de Indias, más allá de las murallas</p>
        <h1>Experiencias con gente de los barrios, con precios y condiciones claras.</h1>
        <p class="lead">Encuentra prestadores locales de La Boquilla, Crespo, Marbella y más. Ves quién responde por el servicio, qué incluye y cuánto cuesta antes de contactar.</p>
        <form class="search-hero" id="hero-search" role="search">
          <label for="hero-q" class="sr-only">Buscar experiencias</label>
          <input id="hero-q" name="q" placeholder="Ej.: pescado, manglar, historia, tambores" autocomplete="off">
          <button class="btn" type="submit">Buscar</button>
        </form>
        <p class="small"><a href="#/asistente">¿No sabes qué buscar? Pregúntale al asistente →</a></p>
      </div>
      <aside class="hero-panel card">
        <h2>¿Vendes en la playa, la calle o tu barrio?</h2>
        <p>Regístrate con tu celular y aparece hoy, aunque todavía no tengas documentos. Recibes un carnet con QR para que el turista confíe, y subes de nivel cuando tú quieras.</p>
        <a class="btn btn-coral" href="#/vender">Vender gratis con mi celular</a>
        <p class="small muted">Es gratis. No cobramos comisiones.</p>
      </aside>
    </section>

    <section class="trust-strip" aria-label="Cómo funciona la confianza">
      <div><strong>1. Precio y condiciones visibles</strong><p>Precio informativo, qué incluye, qué no y costos adicionales conocidos.</p></div>
      <div><strong>2. Niveles de confianza claros</strong><p>Registrado, Verificado, En camino o Formalizado: el nivel dice qué revisó una persona. No es una certificación oficial.</p></div>
      <div><strong>3. Contacto directo, sin pagos aquí</strong><p>Solicitas información o reserva; acuerdas y pagas directamente con el prestador.</p></div>
      <div><strong>4. Reseñas de interacciones reales</strong><p>Solo reseña quien tuvo una solicitud aceptada y confirmada por ambas partes.</p></div>
    </section>

    <section>
      <div class="section-head"><h2>Experiencias comunitarias</h2><a href="#/explorar?community=1">Ver todas →</a></div>
      <div class="grid">${items.slice(0, 6).map(experienceCard)}</div>
    </section>

    <section>
      <div class="section-head"><h2>Descubre por barrios</h2><a href="#/descubre">Barrios y lugares →</a></div>
      <div class="grid grid-3">
        <a class="tile tile-sea" href="#/explorar?zone=La%20Boquilla"><strong>Conoce La Boquilla</strong><span>Manglar, pesca y cocina del coco</span></a>
        <a class="tile tile-coral" href="#/explorar?category=gastronomia"><strong>Gastronomía cartagenera</strong><span>Sabores de barrio, precios claros</span></a>
        <a class="tile tile-ochre" href="#/descubre"><strong>Frente de mar y Gran Malecón del Mar</strong><span>Lugares y barrios vecinos</span></a>
      </div>
    </section>

    <section>
      <div class="section-head"><h2>Lugares y novedades</h2><span class="small muted">Contenido editorial: no se reserva en la plataforma</span></div>
      <div class="grid grid-3">${places.items.slice(0, 3).map((p) => html`
        <a class="card place-card" href="#/lugar/${p.id}"><span class="eyebrow">${{ place: 'Lugar', event: 'Evento', news: 'Novedad', route: 'Ruta' }[p.kind]}</span><h3>${p.title}</h3><p>${p.summary}</p></a>`)}</div>
    </section>`);
  $('#hero-search').addEventListener('submit', (ev) => {
    ev.preventDefault();
    go(`#/explorar?q=${encodeURIComponent($('#hero-q').value.trim())}`);
  });
}

export async function explore(main) {
  const cat = await getCatalog();
  const p = qs();
  const res = await api.get(`/api/experiences?${p.toString()}`);
  const sel = (name, v) => (p.get(name) === v ? raw('selected') : '');
  render(main, html`
    <h1>Explorar experiencias</h1>
    <form id="filters" class="filters card" role="search" aria-label="Filtrar experiencias">
      <div class="field grow"><label for="f-q">Buscar</label><input id="f-q" name="q" value="${p.get('q') || ''}" placeholder="pescado, canoa, historia…"></div>
      <div class="field"><label for="f-cat">Categoría</label><select id="f-cat" name="category"><option value="">Todas</option>${cat.categories.map((c) => html`<option value="${c.code}" ${sel('category', c.code)}>${c.name}</option>`)}</select></div>
      <div class="field"><label for="f-zone">Zona</label><select id="f-zone" name="zone"><option value="">Todas</option>${cat.zones.map((z) => html`<option ${sel('zone', z)}>${z}</option>`)}</select></div>
      <div class="field"><label for="f-price">Precio máx. (COP)</label><input id="f-price" name="max_price" type="number" min="0" step="5000" value="${p.get('max_price') || ''}"></div>
      <div class="field"><label for="f-dur">Duración máx.</label><select id="f-dur" name="max_duration"><option value="">Cualquiera</option><option value="120" ${sel('max_duration', '120')}>Hasta 2 h</option><option value="240" ${sel('max_duration', '240')}>Hasta 4 h</option><option value="480" ${sel('max_duration', '480')}>Hasta 8 h</option></select></div>
      <div class="field"><label for="f-rating">Valoración mín.</label><select id="f-rating" name="min_rating"><option value="">Cualquiera</option><option value="4" ${sel('min_rating', '4')}>4 o más</option></select></div>
      <div class="field"><label for="f-sort">Ordenar</label><select id="f-sort" name="sort">
        <option value="relevance" ${sel('sort', 'relevance')}>Relevancia (explicada abajo)</option>
        <option value="newest" ${sel('sort', 'newest')}>Novedades</option>
        <option value="rating" ${sel('sort', 'rating')}>Mejor valoradas</option>
        <option value="price_asc" ${sel('sort', 'price_asc')}>Precio: menor a mayor</option></select></div>
      <label class="check"><input type="checkbox" name="community" value="1" ${p.get('community') === '1' ? raw('checked') : ''}> Solo comunitarias</label>
      <label class="check"><input type="checkbox" name="verified" value="1" ${p.get('verified') === '1' ? raw('checked') : ''}> Solo vendedores verificados</label>
      <div class="actions"><button class="btn" type="submit">Aplicar filtros</button><a class="btn btn-ghost" href="#/explorar">Limpiar</a></div>
    </form>
    <p class="small muted" id="ranking-note">${res.ranking_explanation}</p>
    <p aria-live="polite"><strong>${res.items.length}</strong> ${res.items.length === 1 ? 'experiencia publicada' : 'experiencias publicadas'}</p>
    ${res.items.length ? html`<div class="grid">${res.items.map((e) => html`<div>${experienceCard(e)}${e.ranking_reasons.length && (p.get('sort') || 'relevance') === 'relevance' ? html`<p class="why small">Por qué aparece aquí: ${e.ranking_reasons.join(' · ')}</p>` : ''}</div>`)}</div>`
      : html`<div class="card empty"><h2>No hay resultados con esos filtros</h2><p>Prueba otra zona o quita filtros. También puedes <a href="#/asistente">preguntarle al asistente</a>.</p></div>`}`);
  $('#filters').addEventListener('submit', (ev) => {
    ev.preventDefault();
    const d = formData(ev.target);
    const out = new URLSearchParams();
    for (const [k, v] of Object.entries(d)) if (v !== undefined && v !== false && v !== '') out.set(k, v === true ? '1' : v);
    go(`#/explorar?${out.toString()}`);
  });
}

function verificationBlock(v, rnt, level, score) {
  return html`
    <div class="verify card">
      <h3>${v.label}</h3>
      <p>${trustBadge(level)} <span class="small muted">Puntaje ${score}/100</span></p>
      <p class="small ${level === 'registered' ? 'note' : ''}">${TRUST_DESC[level]}</p>
      ${v.items.length ? html`<ul class="verify-list">${v.items.map((i) => html`
        <li><span class="dot" aria-hidden="true"></span><div><strong>${i.name}</strong>
          <span class="small"> ${badge(...CLASSIFICATION[i.classification])}</span>
          <p class="small muted">Revisado el ${date(i.reviewed_at)}${i.expires_at ? ` · vigente según evidencia hasta ${date(i.expires_at)}` : ''}${i.authority ? ` · Autoridad/fuente: ${i.authority}` : ''}</p></div></li>`)}</ul>` : ''}
      ${rnt ? html`<p class="small">Número de RNT informado por el prestador: <strong>${rnt}</strong>. Verifícalo en la consulta pública oficial del RNT.</p>` : ''}
      <p class="small note">${v.note}</p>
    </div>`;
}

export async function experience(main, id) {
  const { experience: e } = await api.get(`/api/experiences/${id}`);
  const me = state.me;
  const own = me.provider && me.provider.id === e.provider.id;
  const wa = e.provider.whatsapp ? `https://wa.me/${e.provider.whatsapp}?text=${encodeURIComponent(`Hola, vi "${e.title}" en CityCartagena y quiero más información.`)}` : null;
  render(main, html`
    <nav class="crumbs" aria-label="Ruta"><a href="#/explorar">Explorar</a> / <span>${e.category_name}</span></nav>
    <div class="detail">
      <div class="detail-main">
        ${cover(e.category_code, e.category_name)}
        <h1>${e.title}</h1>
        <p class="meta">${e.zone} · ${hours(e.duration_minutes)} · ${stars(e.rating.average, e.rating.count)}</p>
        <p class="chips">${e.community_based ? badge('Experiencia comunitaria', 'purple') : ''}${e.is_demo ? badge('Datos de demostración', 'muted') : ''}</p>
        ${getLang() === 'en' ? html`<p class="note small">Las fichas se muestran en el idioma en que las escribió el prestador (español).</p>` : ''}
        <p class="lead" lang="es">${e.description}</p>
        <div class="two-col">
          <section class="card"><h2>Incluye</h2><p>${e.includes}</p></section>
          <section class="card"><h2>No incluye</h2><p>${e.excludes}</p></section>
        </div>
        <section class="card">
          <h2>Detalles prácticos</h2>
          <dl class="facts">
            <dt>Duración estimada</dt><dd>${hours(e.duration_minutes)}</dd>
            <dt>Punto de encuentro</dt><dd>${e.meeting_point}</dd>
            <dt>Zona</dt><dd>${e.zone}</dd>
            <dt>Idiomas</dt><dd>${e.languages}</dd>
            ${e.max_group_size ? html`<dt>Grupo máximo</dt><dd>${e.max_group_size} personas</dd>` : ''}
            <dt>Disponibilidad</dt><dd>${e.availability_note || 'No informada: confírmala con el prestador.'}</dd>
            ${e.requirements ? html`<dt>Requisitos (físicos, edad, seguridad)</dt><dd>${e.requirements}</dd>` : ''}
            ${e.recommendations ? html`<dt>Recomendaciones</dt><dd>${e.recommendations}</dd>` : ''}
            <dt>Cancelación y cambios</dt><dd>${e.cancellation_policy}</dd>
          </dl>
          <p class="small muted">Última actualización de la ficha: ${date(e.updated_at)}</p>
        </section>
        <section>
          <h2>Reseñas ${stars(e.rating.average, e.rating.count)}</h2>
          <p class="small muted">Solo pueden reseñar turistas cuya solicitud fue aceptada y cuya realización confirmaron ambas partes.</p>
          ${e.reviews.length ? e.reviews.map((r) => html`
            <article class="review card">
              <p><strong>${'★'.repeat(r.rating)}${'☆'.repeat(5 - r.rating)}</strong> · ${r.author} · <span class="muted small">${date(r.created_at)}</span> ${badge('Interacción confirmada por ambas partes', 'info')}</p>
              <p>${r.comment}</p>
              ${r.provider_response ? html`<div class="response"><strong>Respuesta del prestador:</strong> ${r.provider_response}</div>` : ''}
              ${me.user ? html`<details class="report"><summary>Reportar reseña</summary><form data-report="${r.id}"><div class="field"><label>Motivo</label><input name="reason" required minlength="5" maxlength="500"></div><p class="form-error" hidden tabindex="-1"></p><button class="btn btn-sm btn-ghost" type="submit">Enviar reporte</button></form></details>` : ''}
            </article>`) : html`<p class="muted">Esta experiencia aún no tiene reseñas.</p>`}
        </section>
      </div>
      <aside class="detail-side">
        <div class="price-box card">
          <p class="eyebrow">Precio informativo</p>
          <p class="big">${cop(e.price_amount)} <span>${e.price_unit_label}</span></p>
          ${e.price_notes ? html`<p class="small">${e.price_notes}</p>` : ''}
          <p class="small"><strong>Costos adicionales conocidos:</strong> ${e.extra_costs}</p>
          <p class="small note">${e.price_disclaimer}</p>
        </div>
        <div class="card">
          <p class="eyebrow">Prestador responsable</p>
          <h3><a href="#/prestador-publico/${e.provider.id}">${e.provider.business_name}</a></h3>
          <p class="small">${e.provider.zone} · ${e.provider.activities.join(', ')}</p>
          ${wa ? html`<a class="btn btn-wa" id="wa" href="${wa}" target="_blank" rel="noopener noreferrer">Escribir por WhatsApp</a>` : html`<p class="small muted">Este prestador no publicó un WhatsApp. Usa el formulario de solicitud.</p>`}
        </div>
        ${verificationBlock(e.provider.verification, e.provider.rnt_number, e.provider.trust_level, e.provider.score)}
        <div class="card" id="request-box">
          <h2>Solicitar información o reserva</h2>
          <p class="small note">No es una reserva confirmada ni un pago. El prestador te responde y acuerdan directamente fecha, precio final y forma de pago.</p>
          ${own ? html`<p>Esta es tu propia experiencia.</p>` : !me.user ? html`<a class="btn" href="#/entrar" id="login-to-request">Inicia sesión para enviar una solicitud</a>` : !hasRole('tourist') ? html`<p class="muted">Tu cuenta no tiene el modo turista.</p>` : html`
          <form id="request-form" novalidate>
            <div class="field"><label for="r-size">Número de personas</label><input id="r-size" name="group_size" type="number" min="1" max="50" value="2" data-type="int" required></div>
            <div class="field"><label for="r-date">Fecha preferida (opcional)</label><input id="r-date" name="preferred_date" type="date" min="${new Date().toISOString().slice(0, 10)}"></div>
            <div class="field"><label for="r-msg">Mensaje para el prestador</label><textarea id="r-msg" name="message" rows="3" required minlength="5" maxlength="1000" placeholder="Cuéntale qué te interesa, horarios, alergias, idioma…"></textarea></div>
            <label class="check"><input type="checkbox" name="accept_contact_policy" required> Acepto que se comparta mi nombre y este mensaje con el prestador para responder mi solicitud (<a href="#/privacidad">ver tratamiento de datos</a>).</label>
            <p class="form-error" hidden tabindex="-1"></p>
            <button class="btn" type="submit">Enviar solicitud (sin pago)</button>
          </form>`}
        </div>
      </aside>
    </div>`);
  $('#wa')?.addEventListener('click', () => { api.post(`/api/experiences/${e.id}/contact-click`).catch(() => {}); });
  $('#login-to-request')?.addEventListener('click', () => sessionStorage.setItem('afterLogin', location.hash));
  $('#request-form')?.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const form = ev.target;
    const res = await submitting(form, () => api.post(`/api/experiences/${e.id}/requests`, formData(form)));
    if (res) { toast('Solicitud enviada. Aún no es una reserva: espera la respuesta del prestador.'); go(`#/solicitud/${res.request.id}`); }
  });
  $$('form[data-report]').forEach((f) => f.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const res = await submitting(f, () => api.post(`/api/reviews/${f.dataset.report}/report`, formData(f)));
    if (res) { toast('Reporte enviado a moderación.'); f.closest('details').open = false; }
  }));
}

export async function providerProfile(main, id) {
  const { provider: p } = await api.get(`/api/providers/${id}`);
  render(main, html`
    <nav class="crumbs" aria-label="Ruta"><a href="#/explorar">Explorar</a> / <span>Prestador</span></nav>
    <div class="detail">
      <div class="detail-main">
        <h1>${p.business_name}</h1>
        <p class="meta">${p.zone} · ${p.activities.join(', ')} · ${stars(p.rating.average, p.rating.count)}</p>
        <p>${trustBadge(p.trust_level)}</p>
        <p class="chips">${p.community_based ? badge('Iniciativa comunitaria', 'purple') : ''}${p.is_demo ? badge('Perfil de demostración', 'muted') : ''}</p>
        <p class="lead">${p.public_description}</p>
        <h2>Experiencias publicadas</h2>
        <div class="grid">${p.experiences.map((e) => html`<a class="card" href="#/experiencia/${e.id}"><h3>${e.title}</h3><p>${cop(e.price_amount)} ${e.price_unit_label} · ${e.zone}</p></a>`)}</div>
      </div>
      <aside class="detail-side">${verificationBlock(p.verification, p.rnt_number, p.trust_level, p.score)}</aside>
    </div>`);
}

export async function discover(main) {
  const [{ zones }, places] = await Promise.all([api.get('/api/zones'), api.get('/api/places')]);
  const kinds = { place: 'Lugar', event: 'Evento', news: 'Novedad', route: 'Ruta' };
  render(main, html`
    <h1>Barrios y lugares</h1>
    <p class="lead">Descubre Cartagena por zonas. Damos visibilidad a barrios fuera del circuito turístico tradicional. (Sin mapas ni geolocalización: navega por barrio.)</p>
    <section>
      <h2>Zonas</h2>
      <div class="zone-grid">${zones.filter((z) => z.experiences || z.editorial).concat(zones.filter((z) => !z.experiences && !z.editorial)).map((z) => html`
        <a class="zone card ${z.experiences ? '' : 'zone-empty'}" href="#/explorar?zone=${encodeURIComponent(z.zone)}">
          <strong>${z.zone}</strong>
          <span class="small">${z.experiences} ${z.experiences === 1 ? 'experiencia' : 'experiencias'}${z.community ? ` · ${z.community} comunitaria(s)` : ''}</span>
          ${z.traditional ? html`<span class="small muted">Zona tradicional</span>` : html`<span class="small accent">Más allá del circuito tradicional</span>`}
        </a>`)}</div>
    </section>
    <section>
      <h2>Lugares, rutas y novedades</h2>
      <p class="small muted">Contenido editorial informativo. Estos lugares no se reservan en la plataforma.</p>
      <div class="grid grid-3">${places.items.map((p) => html`
        <a class="card place-card" href="#/lugar/${p.id}"><span class="eyebrow">${kinds[p.kind]} · ${p.zone}</span><h3>${p.title}</h3><p>${p.summary}</p>${p.is_demo ? badge('Contenido demo', 'muted') : ''}</a>`)}</div>
    </section>`);
}

export async function place(main, id) {
  const { place: p } = await api.get(`/api/places/${id}`);
  render(main, html`
    <nav class="crumbs" aria-label="Ruta"><a href="#/descubre">Barrios y lugares</a> / <span>${p.title}</span></nav>
    <article class="card article">
      <p class="eyebrow">${p.zone}</p>
      <h1>${p.title}</h1>
      <p class="lead">${p.summary}</p>
      ${p.body.split(/\n+/).map((para) => html`<p>${para}</p>`)}
      ${p.source_note ? html`<p class="small note">Fuente / nota editorial: ${p.source_note}</p>` : ''}
      <p class="small muted">Actualizado: ${date(p.updated_at)} · Contenido informativo: no es una experiencia reservable.</p>
      ${p.zone !== 'Otra zona de Cartagena' ? html`<a class="btn" href="#/explorar?zone=${encodeURIComponent(p.zone)}">Ver experiencias en ${p.zone}</a>` : ''}
    </article>`);
}

export async function indicators(main) {
  const m = await api.get('/api/metrics/public');
  const rows = (list) => (list.length ? list.map((r) => html`<tr><td>${r.zone || r.category}</td><td>${r.n}</td></tr>`) : html`<tr><td colspan="2" class="muted">Sin datos aún</td></tr>`);
  render(main, html`
    <h1>Indicadores de contribución</h1>
    <p class="lead">Medimos lo que ocurre en la plataforma. No afirmamos impactos que no hemos medido.</p>
    <p class="note">${m.note}</p>
    <div class="stats">
      <div class="stat card"><span class="n">${m.providers.registered}</span><span>Prestadores registrados <span class="small muted">(${m.providers.registered_demo} demo)</span></span></div>
      <div class="stat card"><span class="n">${m.providers.diagnoses_completed}</span><span>Diagnósticos completados</span></div>
      <div class="stat card"><span class="n">${m.providers.by_level.registered || 0}</span><span>Registrados (sin verificar)</span></div>
      <div class="stat card"><span class="n">${m.providers.by_level.verified || 0}</span><span>Verificados</span></div>
      <div class="stat card"><span class="n">${m.providers.by_level.on_the_way || 0}</span><span>En camino a formalizarse</span></div>
      <div class="stat card"><span class="n">${m.providers.by_level.formalized || 0}</span><span>Formalizados</span></div>
      <div class="stat card"><span class="n">${m.demand.carnet_scans}</span><span>Escaneos de carnets por turistas</span></div>
      <div class="stat card"><span class="n">${m.experiences.published}</span><span>Experiencias publicadas <span class="small muted">(${m.experiences.community_published} comunitarias)</span></span></div>
      <div class="stat card"><span class="n">${m.demand.contact_requests}</span><span>Solicitudes de contacto <span class="small muted">(${m.demand.response_rate_pct ?? '—'}% respondidas)</span></span></div>
      <div class="stat card"><span class="n">${m.demand.views_outside_traditional_zones_pct ?? '—'}${m.demand.views_outside_traditional_zones_pct == null ? '' : '%'}</span><span>Visitas a fichas fuera de zonas tradicionales</span></div>
      <div class="stat card"><span class="n">${m.trust.reviews_visible}</span><span>Reseñas visibles (todas con interacción confirmada)</span></div>
    </div>
    <p class="small muted"><span>${m.demand.note_requests}</span> <span>"Formalizado" significa que tiene los registros que aplican a su actividad, revisados por la plataforma; no equivale a una autorización estatal. Los vendedores "en camino" no son vendedores formalizados.</span></p>
    <div class="two-col">
      <section class="card"><h2>Experiencias por zona</h2><table><thead><tr><th>Zona</th><th>Publicadas</th></tr></thead><tbody>${rows(m.experiences.by_zone)}</tbody></table></section>
      <section class="card"><h2>Experiencias por categoría</h2><table><thead><tr><th>Categoría</th><th>Publicadas</th></tr></thead><tbody>${rows(m.experiences.by_category)}</tbody></table></section>
    </div>`);
}
