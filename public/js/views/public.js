// Vistas públicas: inicio, catálogo, detalle, perfil público, barrios/lugares, indicadores.
import { api } from '../api.js';
import { html, raw, render, $, $$, cop, hours, date, toast, formData, submitting, badge, stars, cover, photo, icon, levelBadge, payChips, paymentText, CLASSIFICATION, TRUST_DESC } from '../ui.js';
import { heroScene, facadePattern } from '../art.js';
import { savedRole, saveRole } from './welcome.js';
import { MEDIA, CATEGORY_LOOK } from '../media.js';
import { trustBadge } from './vendor.js';
import { state, getCatalog, hasRole, go } from '../state.js';
import { getLang } from '../i18n.js';

const qs = () => new URLSearchParams(location.hash.split('?')[1] || '');

export function experienceCard(e) {
  return html`
    <article class="exp-card reveal">
      <a href="#/experiencia/${e.id}" class="exp-link">
        <div class="xmedia">
          ${cover(e.category_code, e.category_name, { photoUrl: e.photo_url, alt: e.title })}
          <span class="xlevel">${levelBadge(e.trust_level)}</span>
          <span class="xprice">${cop(e.price_amount)}<small>${e.price_unit_label}</small></span>
        </div>
        <div class="exp-body">
          <p class="meta">${e.zone} · ${hours(e.duration_minutes)}</p>
          <h3>${e.title}</h3>
          <p class="meta">${e.provider_name} · ${stars(e.rating.average, e.rating.count)}</p>
          ${payChips(e.payment_methods)}
          <p class="chips">${e.community_based ? badge('Comunitaria', 'purple') : ''}${e.is_demo ? badge('Dato demo', 'muted') : ''}</p>
        </div>
      </a>
    </article>`;
}

const HOME_CATS = [
  ['gastronomia', 'Comida local', 'Sabores de barrio'], ['nautica', 'Paseos en el agua', 'Canoas y botes'], ['naturaleza', 'Manglar y naturaleza', 'Aves y ecoturismo'],
  ['cultura_historia', 'Historia y barrio', 'Recorridos a pie'], ['comunitarias', 'Música y comunidad', 'Tambores y cultura'], ['artesania', 'Artesanías', 'Hecho en el barrio'],
];

function zoneTile(z, cls = '') {
  const base = MEDIA.zone[z.zone];
  return html`
    <a class="zone-tile ${cls} ${z.experiences ? '' : 'dim'} reveal" href="#/explorar?zone=${encodeURIComponent(z.zone)}">
      <span class="bg" aria-hidden="true">${raw(facadePattern(z.zone.length + 3))}</span>
      ${base ? photo(base, '', '', '(max-width: 800px) 50vw, 25vw') : ''}
      ${z.traditional ? '' : html`<span class="tag">Más allá del circuito</span>`}
      <strong>${z.zone}</strong>
      <small>${z.experiences} ${z.experiences === 1 ? 'oferta' : 'ofertas'}${z.community ? ` · ${z.community} comunitaria(s)` : ''}</small>
    </a>`;
}

export async function home(main) {
  const [{ items }, newest, rated, places, zonesRes, metrics] = await Promise.all([api.get('/api/experiences'), api.get('/api/experiences?sort=newest'), api.get('/api/experiences?sort=rating'),
    api.get('/api/places'), api.get('/api/zones'), api.get('/api/metrics/public')]);
  const FEATURED = {
    now: { label: 'Del momento', items: items.slice(0, 8), empty: '' },
    new: { label: 'Nuevos', items: newest.items.slice(0, 8), empty: '' },
    top: { label: 'Mejor reseñados', items: rated.items.filter((e) => e.rating.count > 0).slice(0, 8), empty: 'Aún no hay ofertas con reseñas. Las reseñas llegan cuando un turista y un vendedor confirman un servicio.' },
  };
  const role = savedRole() === 'vendor' ? 'vendor' : 'tourist';
  const zones = zonesRes.zones.filter((z) => z.experiences).sort((a, b) => (a.traditional - b.traditional) || b.experiences - a.experiences).slice(0, 6);
  render(main, html`
    <section class="hero" id="hero">
      <div class="hero-media" aria-hidden="true"></div>
      ${raw(heroScene())}
      <div class="hero-content">
        <div class="role-switch" role="group" aria-label="¿Cómo quieres usar la app?">
          <button type="button" data-hero-role="tourist" aria-pressed="${String(role === 'tourist')}">${icon('compass', 18)} Soy turista</button>
          <button type="button" data-hero-role="vendor" aria-pressed="${String(role === 'vendor')}">${icon('store', 18)} Soy vendedor</button>
        </div>
        <div data-hero-panel="tourist" ${role === 'tourist' ? '' : raw('hidden')}>
          <p class="eyebrow">Cartagena de Indias · turismo local</p>
          <h1>Vive Cartagena con la gente que la <em>hace</em>.</h1>
          <p class="lead">Vendedores, cocineras, guías y canoeros de los barrios, con sus precios a la vista y un carnet con QR para que sepas con quién compras.</p>
          <form class="search-hero" id="hero-search" role="search">
            ${icon('search', 22)}
            <label for="hero-q" class="sr-only">Buscar experiencias</label>
            <input id="hero-q" name="q" placeholder="Pescado, manglar, historia, tambores…" autocomplete="off">
            <button class="btn" type="submit">Buscar</button>
          </form>
          <div class="quick-chips" aria-label="Atajos">
            <a class="chip" href="#/explorar?category=gastronomia">${icon('fish', 16)} Comida</a>
            <a class="chip" href="#/explorar?category=nautica">${icon('boat', 16)} Paseos</a>
            <a class="chip" href="#/explorar?zone=La%20Boquilla">${icon('pin', 16)} La Boquilla</a>
            <a class="chip" href="#/explorar?community=1">${icon('heart', 16)} Comunitario</a>
            <a class="chip" href="#/explorar?verified=1">${icon('shield', 16)} Verificados</a>
          </div>
        </div>
        <div data-hero-panel="vendor" ${role === 'vendor' ? '' : raw('hidden')}>
          <p class="eyebrow">Para vendedores</p>
          <h1>Vende hoy. <em>Sin papeleo.</em></h1>
          <p class="lead">Aparece ante los turistas en minutos, gratis y sin documentos. Solo necesitas tu celular.</p>
          <ol class="how how-hero">
            <li><span class="n">1</span><div><strong>Tu celular</strong><span>Recibes un código. Sin correo ni contraseña.</span></div></li>
            <li><span class="n">2</span><div><strong>Qué vendes</strong><span>Comida, paseos, artesanías…</span></div></li>
            <li><span class="n">3</span><div><strong>Tu precio</strong><span>Y recibes tu carnet con QR.</span></div></li>
          </ol>
          <div class="actions"><a class="btn btn-coral btn-big hero-cta" href="#/vender">Empezar con mi celular</a><a class="btn btn-light" href="#/entrar">Ya tengo cuenta</a></div>
        </div>
        <div class="hero-stats">
          <div><strong data-count="${metrics.experiences.published}">0</strong><span>ofertas publicadas</span></div>
          <div><strong data-count="${metrics.providers.registered}">0</strong><span>vendedores</span></div>
          <div><strong data-count="${metrics.demand.carnet_scans}">0</strong><span>carnets escaneados</span></div>
        </div>
      </div>
    </section>

    <section class="featured">
      <div class="section-head"><div><p class="eyebrow">Lo que está pasando</p><h2>Destacados</h2></div>
        <div class="tabs-pill" role="tablist" aria-label="Destacados">${Object.entries(FEATURED).map(([k, f], i) => html`<button type="button" role="tab" data-feat="${k}" aria-selected="${String(i === 0)}">${f.label}</button>`)}</div></div>
      <div class="slider">
        <button type="button" class="slider-btn prev" aria-label="Anterior" data-slide="-1">${icon('arrow', 20)}</button>
        <div class="rail featured-rail" id="featured-rail" role="tabpanel" tabindex="0" aria-label="Ofertas destacadas"></div>
        <button type="button" class="slider-btn next" aria-label="Siguiente" data-slide="1">${icon('arrow', 20)}</button>
      </div>
    </section>

    <section>
      <div class="section-head"><div><p class="eyebrow">Explora a tu manera</p><h2>¿Qué se te antoja hoy?</h2></div><a href="#/explorar">Ver todo →</a></div>
      <div class="rail">${HOME_CATS.map(([code, title, sub]) => {
        const look = CATEGORY_LOOK[code];
        return html`<a class="cat-tile reveal" href="#/explorar?category=${code}" data-cat="${code}">
          <span class="bg" aria-hidden="true">${raw(facadePattern(code.length + 1))}</span>
          ${MEDIA.category[code] ? photo(MEDIA.category[code], '', '', '300px') : ''}
          <span class="ic">${icon(look.icon, 24)}</span><strong>${title}</strong><span class="sub">${sub}</span></a>`;
      })}</div>
    </section>

    <section>
      <div class="section-head"><div><p class="eyebrow">Confianza a la vista</p><h2>Sabes con quién compras</h2></div></div>
      <div class="steps">
        <div class="step-card reveal"><span class="n">1</span><span class="ic">${icon('pin', 26)}</span><h3>Precio antes de comprar</h3><p>Cada oferta muestra su precio, qué incluye y costos adicionales conocidos.</p></div>
        <div class="step-card reveal"><span class="n">2</span><span class="ic">${icon('qr', 26)}</span><h3>Escanea el carnet</h3><p>El QR del vendedor te muestra su foto, su nivel y su lista de precios.</p></div>
        <div class="step-card reveal"><span class="n">3</span><span class="ic">${icon('chat', 26)}</span><h3>Contacto directo</h3><p>Escribes al vendedor y acuerdan todo entre ustedes. Aquí no se paga.</p></div>
        <div class="step-card reveal"><span class="n">4</span><span class="ic">${icon('star', 26)}</span><h3>Reseñas reales</h3><p>Solo reseña quien tuvo una solicitud aceptada y confirmada por ambas partes.</p></div>
      </div>
    </section>

    <section>
      <div class="section-head"><div><p class="eyebrow">Más allá de las murallas</p><h2>Descubre por barrios</h2></div><a href="#/descubre">Todos los barrios →</a></div>
      <div class="zone-mosaic">${zones.map((z, i) => zoneTile(z, i === 0 ? 'z-big' : i === 3 ? 'z-wide' : ''))}</div>
    </section>

    <section class="band band-navy">
      <div class="wrap vendor-band">
        <div class="reveal">
          <p class="eyebrow eyebrow-gold">Para vendedores</p>
          <h2>Vende hoy. Formalízate cuando quieras.</h2>
          <p class="lead">Regístrate con tu celular y aparece en minutos, aunque todavía no tengas documentos. Cada paso suma puntos y sube tu nivel.</p>
          <ul>
            <li>${icon('check', 20)}<span>Sin correo ni contraseña, gratis y sin comisiones.</span></li>
            <li>${icon('qr', 20)}<span>Un carnet con QR para que el turista confíe en ti.</span></li>
            <li>${icon('shield', 20)}<span>Más visibilidad a medida que verificas y te formalizas.</span></li>
          </ul>
          <a class="btn btn-coral" href="#/vender">Vender gratis con mi celular</a>
        </div>
        <div class="carnet-stage reveal">
          <div class="carnet carnet-on_the_way">
            <div class="carnet-head"><span class="brand-mark" aria-hidden="true"></span><strong>CartagenaConecta</strong><span class="small">Carnet de vendedor</span></div>
            <div class="carnet-body"><div class="carnet-photo"><span class="initials" aria-hidden="true">DP</span></div><div class="carnet-info"><h3>Doña Petra</h3><p class="small muted">La Boquilla</p><p>${levelBadge('on_the_way')}</p></div></div>
            <div class="carnet-qr"><span class="carnet-demo-qr" aria-hidden="true">${icon('qr', 96)}</span><p class="small">Ejemplo de carnet</p></div>
          </div>
        </div>
      </div>
    </section>

    <section>
      <div class="section-head"><div><p class="eyebrow">Para inspirarte</p><h2>Lugares y novedades</h2></div><span class="small muted">Contenido editorial: no se reserva en la plataforma</span></div>
      <div class="grid grid-3">${places.items.slice(0, 3).map((pl) => html`
        <a class="card place-card reveal" href="#/lugar/${pl.id}"><span class="eyebrow">${{ place: 'Lugar', event: 'Evento', news: 'Novedad', route: 'Ruta' }[pl.kind]}</span><h3>${pl.title}</h3><p>${pl.summary}</p></a>`)}</div>
    </section>`);

  const rail = $('#featured-rail');
  const showFeatured = (key) => {
    const f = FEATURED[key];
    render(rail, f.items.length ? html`${f.items.map(experienceCard)}` : html`<div class="card empty slide-empty"><p>${f.empty || 'Todavía no hay ofertas para mostrar.'}</p></div>`);
    rail.scrollTo({ left: 0 });
    $$('[data-feat]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.feat === key)));
  };
  showFeatured('now');
  $$('[data-feat]').forEach((b) => b.addEventListener('click', () => showFeatured(b.dataset.feat)));
  $$('[data-slide]').forEach((b) => b.addEventListener('click', () => {
    const step = (rail.firstElementChild?.getBoundingClientRect().width || 280) + 14;
    rail.scrollBy({ left: Number(b.dataset.slide) * step * 1.5, behavior: 'smooth' });
  }));
  $$('[data-hero-role]').forEach((b) => b.addEventListener('click', () => {
    saveRole(b.dataset.heroRole);
    $$('[data-hero-role]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    $$('[data-hero-panel]').forEach((x) => { x.hidden = x.dataset.heroPanel !== b.dataset.heroRole; });
  }));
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
    <p class="eyebrow">Catálogo</p><h1 class="page-title">Explorar ofertas</h1>
    <details class="filters-box" id="filters-box" open><summary>${icon('search', 20)} Buscar y filtrar</summary>
    <form id="filters" class="filters" role="search" aria-label="Filtrar experiencias">
      <div class="field grow"><label for="f-q">Buscar</label><input id="f-q" name="q" value="${p.get('q') || ''}" placeholder="pescado, canoa, historia…"></div>
      <div class="field"><label for="f-cat">Categoría</label><select id="f-cat" name="category"><option value="">Todas</option>${cat.categories.map((c) => html`<option value="${c.code}" ${sel('category', c.code)}>${c.name}</option>`)}</select></div>
      <div class="field"><label for="f-zone">Zona</label><select id="f-zone" name="zone"><option value="">Todas</option>${cat.zones.map((z) => html`<option ${sel('zone', z)}>${z}</option>`)}</select></div>
      <div class="field"><label for="f-price">Precio máx. (COP)</label><input id="f-price" name="max_price" type="number" min="0" step="5000" value="${p.get('max_price') || ''}"></div>
      <div class="field"><label for="f-pay">Acepta</label><select id="f-pay" name="payment"><option value="">Cualquier forma de pago</option><option value="cash" ${sel('payment', 'cash')}>Efectivo</option><option value="transfer" ${sel('payment', 'transfer')}>Transferencia</option><option value="card" ${sel('payment', 'card')}>Datáfono / tarjeta</option></select></div>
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
    </form></details>
    <p class="small muted" id="ranking-note">${res.ranking_explanation}</p>
    <p aria-live="polite"><strong>${res.items.length}</strong> ${res.items.length === 1 ? 'experiencia publicada' : 'experiencias publicadas'}</p>
    ${res.items.length ? html`<div class="grid">${res.items.map((e) => html`<div>${experienceCard(e)}${e.ranking_reasons.length && (p.get('sort') || 'relevance') === 'relevance' ? html`<p class="why small">Por qué aparece aquí: ${e.ranking_reasons.join(' · ')}</p>` : ''}</div>`)}</div>`
      : html`<div class="card empty"><h2>No hay resultados con esos filtros</h2><p>Prueba otra zona o quita filtros. También puedes <a href="#/asistente">preguntarle al asistente</a>.</p></div>`}`);
  if (matchMedia('(max-width: 759px)').matches && [...p.keys()].length === 0) $('#filters-box').open = false;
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
  const wa = e.provider.whatsapp ? `https://wa.me/${e.provider.whatsapp}?text=${encodeURIComponent(`Hola, vi "${e.title}" en CartagenaConecta y quiero más información.`)}` : null;
  render(main, html`
    <nav class="crumbs" aria-label="Ruta"><a href="#/explorar">Explorar</a> / <span>${e.category_name}</span></nav>
    <div class="detail">
      <div class="detail-main">
        ${cover(e.category_code, e.category_name, { photoUrl: e.photo_url, alt: e.title })}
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
            <dt>Formas de pago</dt><dd>${paymentText(e.payment_methods)}</dd>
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
    </div>
    <div class="sticky-cta no-print"><div class="p">${cop(e.price_amount)}<small>${e.price_unit_label} · precio informativo</small></div><a class="btn" href="#request-box" id="jump-request">Contactar</a></div>`);
  $('#jump-request')?.addEventListener('click', (ev) => { ev.preventDefault(); $('#request-box')?.scrollIntoView({ behavior: 'smooth', block: 'center' }); });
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
  const ordered = zones.filter((z) => z.experiences || z.editorial).concat(zones.filter((z) => !z.experiences && !z.editorial));
  render(main, html`
    <p class="eyebrow">Sin mapas, por barrio</p>
    <h1>Barrios y lugares</h1>
    <p class="lead">Descubre Cartagena por zonas. Damos visibilidad a los barrios fuera del circuito turístico tradicional.</p>
    <div class="zone-mosaic">${ordered.map((z, i) => zoneTile(z, i === 0 ? 'z-big' : ''))}</div>
    <div class="section-head"><div><p class="eyebrow">Para inspirarte</p><h2>Lugares, rutas y novedades</h2></div><span class="small muted">Contenido editorial informativo: no se reserva en la plataforma.</span></div>
    <div class="grid grid-3">${places.items.map((p) => html`
      <a class="card place-card reveal" href="#/lugar/${p.id}"><span class="eyebrow">${kinds[p.kind]} · ${p.zone}</span><h3>${p.title}</h3><p>${p.summary}</p>${p.is_demo ? badge('Contenido demo', 'muted') : ''}</a>`)}</div>`);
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

export async function credits(main) {
  let list = [];
  try { list = await (await fetch('/img/credits.json', { cache: 'no-cache' })).json(); } catch { list = []; }
  render(main, html`
    <p class="eyebrow">Transparencia</p>
    <h1>Créditos de imágenes y videos</h1>
    <p class="lead">Las fotos y los videos de esta plataforma vienen de bancos con licencia libre. Cuando una imagen no es del propio vendedor, se rotula como “imagen ilustrativa”.</p>
    ${list.length ? html`<div class="card"><ul class="list">${list.map((c) => html`<li class="credit"><strong>${c.title}</strong> — ${c.author}. <span class="muted">${c.license}.</span> ${c.source ? html`<a href="${c.source}" target="_blank" rel="noopener noreferrer">Fuente</a>` : ''}</li>`)}</ul></div>`
      : html`<div class="card"><p>Por ahora la plataforma usa solo ilustraciones propias. Aquí aparecerán los créditos de cada foto o video cuando se agreguen.</p></div>`}
    <p class="small muted">Las ilustraciones de la ciudad (fachadas, Torre del Reloj, palmeras, olas) y los íconos son creación propia del proyecto. Las tipografías Fraunces y Plus Jakarta Sans están bajo licencia SIL Open Font License 1.1.</p>`);
}
