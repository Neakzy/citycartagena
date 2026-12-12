// Enrutador por hash y cabecera. Vistas en /js/views.
import { api } from './api.js';
import { startI18n, getLang, setLang, t } from './i18n.js';
import { html, raw, render, $, toast, errorBox, loading, icon, startEffects } from './ui.js';
import { skyline } from './art.js';
import { loadMedia } from './media.js';
import { state, refreshMe, hasRole, go } from './state.js';
import * as pub from './views/public.js';
import * as auth from './views/auth.js';
import * as tourist from './views/tourist.js';
import * as provider from './views/provider.js';
import * as staff from './views/staff.js';
import * as assistant from './views/assistant.js';
import * as vendor from './views/vendor.js';
import { welcome, WELCOME_KEY } from './views/welcome.js';

const ROUTES = [
  [/^\/?$/, pub.home],
  [/^\/explorar$/, pub.explore],
  [/^\/experiencia\/(\d+)$/, pub.experience],
  [/^\/prestador-publico\/(\d+)$/, pub.providerProfile],
  [/^\/descubre$/, pub.discover],
  [/^\/lugar\/(\d+)$/, pub.place],
  [/^\/indicadores$/, pub.indicators],
  [/^\/entrar$/, auth.login],
  [/^\/registro$/, auth.registerView],
  [/^\/privacidad$/, auth.privacy],
  [/^\/terminos$/, auth.terms],
  [/^\/mi-cuenta$/, tourist.account],
  [/^\/solicitud\/(\d+)$/, tourist.requestDetail],
  [/^\/notificaciones$/, tourist.notifications],
  [/^\/prestador(?:\/([a-z-]+))?$/, provider.panel],
  [/^\/revision(?:\/(\d+))?$/, staff.review],
  [/^\/asesoria$/, staff.advisor],
  [/^\/editorial$/, staff.editorial],
  [/^\/moderacion$/, staff.moderation],
  [/^\/admin(?:\/([a-z-]+))?$/, staff.admin],
  [/^\/asistente$/, assistant.view],
  [/^\/vender$/, vendor.join],
  [/^\/creditos$/, pub.credits],
  [/^\/bienvenida$/, welcome],
  [/^\/v\/([a-f0-9]{32})$/, vendor.verifyPage],
];

function active(href, cur) { return cur === href || (href !== '#/' && cur.startsWith(href)); }
function navLink(href, label, cur) { return html`<a href="${href}" ${active(href, cur) ? html`aria-current="page"` : ''}>${label}</a>`; }
function tab(href, label, ic, cur, extra = '') {
  return html`<a class="tab ${extra}" href="${href}" ${active(href, cur) ? html`aria-current="page"` : ''}><span class="tab-ic">${icon(ic, 24)}</span><span class="tab-label">${label}</span></a>`;
}

export function renderNav() {
  const cur = location.hash || '#/';
  const me = state.me;
  const isProvider = hasRole('provider') && me.mode === 'provider';
  const staffLinks = [
    hasRole('document_reviewer') && navLink('#/revision', 'Revisión', cur),
    hasRole('formalization_advisor') && navLink('#/asesoria', 'Asesoría', cur),
    hasRole('content_editor') && navLink('#/editorial', 'Editorial', cur),
    hasRole('moderator') && navLink('#/moderacion', 'Moderación', cur),
    hasRole('admin') && navLink('#/admin', 'Admin', cur),
  ].filter(Boolean);

  // Navegación de escritorio (en móvil se reemplaza por la barra inferior)
  render($('#site-nav'), html`
    ${navLink('#/explorar', 'Explorar', cur)}
    ${navLink('#/descubre', 'Barrios y lugares', cur)}
    ${navLink('#/asistente', 'Asistente', cur)}
    ${isProvider ? navLink('#/prestador', 'Mi panel', cur) : navLink('#/vender', 'Vender gratis', cur)}
    ${me.user && !isProvider && hasRole('tourist') ? navLink('#/mi-cuenta', 'Mis solicitudes', cur) : ''}
    ${staffLinks}`);

  // Herramientas de la cabecera: idioma, modo, avisos y cuenta (visibles también en móvil)
  render($('#header-tools'), html`
    <div class="lang-switch" role="group" aria-label="Idioma / Language">
      <button type="button" data-lang="es" aria-pressed="${String(getLang() === 'es')}" lang="es">ES</button>
      <button type="button" data-lang="en" aria-pressed="${String(getLang() === 'en')}" lang="en">EN</button>
    </div>
    ${me.user && hasRole('provider') ? html`
      <div class="mode-switch" role="group" aria-label="Modo de uso">
        <button type="button" data-mode="tourist" aria-pressed="${String(me.mode === 'tourist')}">Turista</button>
        <button type="button" data-mode="provider" aria-pressed="${String(me.mode === 'provider')}">Vendedor</button>
      </div>` : ''}
    ${me.user ? html`
      <a href="#/notificaciones" class="icon-btn notif" aria-label="Notificaciones${me.unread ? `, ${me.unread} sin leer` : ''}">${icon('bell', 22)}${me.unread ? html`<span class="count">${me.unread}</span>` : ''}</a>
      <button type="button" class="icon-btn" id="logout" aria-label="Salir" title="Salir">${icon('login', 22)}</button>` : html`
      <a class="btn btn-sm btn-light hide-sm" href="#/registro">Crear cuenta</a>
      <a class="icon-btn login-btn" href="#/entrar" aria-label="Entrar">${icon('user', 22)}<span class="login-text">Entrar</span></a>`}
    ${staffLinks.length ? html`<button type="button" class="icon-btn staff-toggle" id="nav-toggle" aria-expanded="false" aria-controls="site-nav" aria-label="Menú del equipo">${icon('menu', 22)}</button>` : ''}`);

  // Barra inferior (móvil): lo esencial al alcance del pulgar
  render($('#tabbar'), html`
    ${tab('#/', 'Inicio', 'home', cur)}
    ${tab('#/explorar', 'Explorar', 'compass', cur)}
    ${isProvider ? tab('#/prestador', 'Mi panel', 'store', cur, 'tab-main') : tab('#/vender', 'Vender', 'store', cur, 'tab-main')}
    ${tab('#/descubre', 'Barrios', 'pin', cur)}
    ${tab('#/asistente', 'Asistente', 'spark', cur)}`);

  const tools = $('#header-tools');
  tools.querySelectorAll('[data-lang]').forEach((b) => b.addEventListener('click', () => setLang(b.dataset.lang)));
  tools.querySelectorAll('[data-mode]').forEach((b) => b.addEventListener('click', async () => {
    try {
      await api.post('/api/auth/mode', { mode: b.dataset.mode });
      await refreshMe();
      go(b.dataset.mode === 'provider' ? '#/prestador' : '#/explorar');
    } catch (e) { toast(e.message, 'error'); }
  }));
  $('#logout', tools)?.addEventListener('click', async () => {
    await api.post('/api/auth/logout').catch(() => {});
    await refreshMe();
    toast(t('Sesión cerrada.'));
    go('#/');
  });
  $('#nav-toggle', tools)?.addEventListener('click', (ev) => {
    const open = $('#site-nav').classList.toggle('open');
    ev.currentTarget.setAttribute('aria-expanded', String(open));
  });
}

function renderFooter() {
  render($('#site-footer'), html`
    <div class="footer-art" aria-hidden="true">${raw(skyline(23, { width: 1440, height: 200 }))}</div>
    <div class="footer-body">
      <div class="wrap footer-grid">
        <div>
          <p class="footer-brand"><span class="brand-mark" aria-hidden="true"></span> CartagenaConecta</p>
          <p>Conecta a vendedores y prestadores locales de Cartagena con turistas, con información clara y sin intermediarios.</p>
        </div>
        <div>
          <p>No cobramos, no recaudamos ni procesamos pagos. El acuerdo comercial ocurre directamente entre turista y prestador.</p>
        </div>
        <p class="footer-links"><a href="#/privacidad">Tratamiento de datos</a><a href="#/terminos">Términos y alcance</a><a href="#/indicadores">Indicadores</a><a href="#/creditos">Créditos de imágenes</a></p>
      </div>
    </div>`);
}

async function route() {
  const path = (location.hash || '#/').slice(1).split('?')[0];
  const main = $('#app');
  // Primera visita sin cuenta: preguntamos si es turista o vendedor.
  if ((path === '/' || path === '') && !state.me.user && !localStorage.getItem(WELCOME_KEY)) { location.replace('#/bienvenida'); return; }
  $('#site-nav').classList.remove('open');
  renderNav();
  main.classList.remove('page-in');
  const found = ROUTES.find(([re]) => re.test(path));
  if (!found) { render(main, html`<div class="card empty"><h1>Página no encontrada</h1><a class="btn" href="#/">Ir al inicio</a></div>`); return; }
  const params = path.match(found[0]).slice(1);
  loading(main);
  try {
    await found[1](main, ...params);
  } catch (e) {
    errorBox(main, e);
  }
  document.body.dataset.route = path.split('/')[1] || 'home';
  requestAnimationFrame(() => main.classList.add('page-in'));
  main.focus({ preventScroll: true });
  window.scrollTo(0, 0);
}

window.addEventListener('hashchange', route);
window.addEventListener('auth:expired', async () => { await refreshMe(); renderNav(); });
window.addEventListener('app:refresh-nav', async () => { await refreshMe(); renderNav(); });

document.addEventListener('DOMContentLoaded', async () => {
  startI18n();
  renderFooter();
  startEffects($('#app'));
  await Promise.all([refreshMe(), loadMedia()]);
  route();
});
