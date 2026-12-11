// Enrutador por hash y cabecera. Vistas en /js/views.
import { api } from './api.js';
import { startI18n, getLang, setLang, t } from './i18n.js';
import { html, render, $, toast, errorBox, loading } from './ui.js';
import { state, refreshMe, hasRole, go } from './state.js';
import * as pub from './views/public.js';
import * as auth from './views/auth.js';
import * as tourist from './views/tourist.js';
import * as provider from './views/provider.js';
import * as staff from './views/staff.js';
import * as assistant from './views/assistant.js';
import * as vendor from './views/vendor.js';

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
  [/^\/v\/([a-f0-9]{32})$/, vendor.verifyPage],
];

function navLink(href, label, current) {
  const active = current === href || (href !== '#/' && current.startsWith(href));
  return html`<a href="${href}" ${active ? html`aria-current="page"` : ''}>${label}</a>`;
}

export function renderNav() {
  const nav = $('#site-nav');
  const cur = location.hash || '#/';
  const me = state.me;
  const staffLinks = [
    hasRole('document_reviewer') && navLink('#/revision', 'Revisión', cur),
    hasRole('formalization_advisor') && navLink('#/asesoria', 'Asesoría', cur),
    hasRole('content_editor') && navLink('#/editorial', 'Editorial', cur),
    hasRole('moderator') && navLink('#/moderacion', 'Moderación', cur),
    hasRole('admin') && navLink('#/admin', 'Admin', cur),
  ].filter(Boolean);
  render(nav, html`
    <div class="nav-main">
      ${navLink('#/explorar', 'Explorar', cur)}
      ${navLink('#/descubre', 'Barrios y lugares', cur)}
      ${navLink('#/asistente', 'Asistente', cur)}
      ${!hasRole('provider') || me.mode !== 'provider' ? navLink('#/vender', 'Vender gratis', cur) : ''}
      ${staffLinks}
    </div>
    <div class="nav-user">
      <div class="lang-switch" role="group" aria-label="Idioma / Language">
        <button type="button" data-lang="es" aria-pressed="${String(getLang() === 'es')}" lang="es">ES</button>
        <button type="button" data-lang="en" aria-pressed="${String(getLang() === 'en')}" lang="en">EN</button>
      </div>
      ${me.user ? html`
        ${hasRole('provider') ? html`
          <div class="mode-switch" role="group" aria-label="Modo de uso">
            <button type="button" data-mode="tourist" aria-pressed="${String(me.mode === 'tourist')}">Turista</button>
            <button type="button" data-mode="provider" aria-pressed="${String(me.mode === 'provider')}">Prestador</button>
          </div>` : ''}
        ${me.mode === 'provider' && hasRole('provider') ? navLink('#/prestador', 'Mi panel', cur) : (hasRole('tourist') ? navLink('#/mi-cuenta', 'Mis solicitudes', cur) : '')}
        <a href="#/notificaciones" class="notif" aria-label="Notificaciones${me.unread ? `, ${me.unread} sin leer` : ''}">Avisos${me.unread ? html` <span class="count">${me.unread}</span>` : ''}</a>
        <button type="button" class="link-btn" id="logout">Salir</button>` : html`
        <a href="#/entrar">Entrar</a>
        <a class="btn btn-sm" href="#/registro">Crear cuenta</a>`}
    </div>`);
  nav.querySelectorAll('[data-lang]').forEach((b) => b.addEventListener('click', () => setLang(b.dataset.lang)));
  nav.querySelectorAll('[data-mode]').forEach((b) => b.addEventListener('click', async () => {
    try {
      await api.post('/api/auth/mode', { mode: b.dataset.mode });
      await refreshMe();
      go(b.dataset.mode === 'provider' ? '#/prestador' : '#/explorar');
    } catch (e) { toast(e.message, 'error'); }
  }));
  $('#logout', nav)?.addEventListener('click', async () => {
    await api.post('/api/auth/logout').catch(() => {});
    await refreshMe();
    toast(t('Sesión cerrada.'));
    go('#/');
  });
}

async function route() {
  const path = (location.hash || '#/').slice(1).split('?')[0];
  const main = $('#app');
  $('#site-nav').classList.remove('open');
  $('#nav-toggle').setAttribute('aria-expanded', 'false');
  renderNav();
  const found = ROUTES.find(([re]) => re.test(path));
  if (!found) { render(main, html`<div class="card empty"><h1>Página no encontrada</h1><a class="btn" href="#/">Ir al inicio</a></div>`); return; }
  const params = path.match(found[0]).slice(1);
  loading(main);
  try {
    await found[1](main, ...params);
  } catch (e) {
    errorBox(main, e);
  }
  main.focus({ preventScroll: true });
  window.scrollTo(0, 0);
}

window.addEventListener('hashchange', route);
window.addEventListener('auth:expired', async () => { await refreshMe(); renderNav(); });
window.addEventListener('app:refresh-nav', async () => { await refreshMe(); renderNav(); });

document.addEventListener('DOMContentLoaded', async () => {
  startI18n();
  $('#nav-toggle').addEventListener('click', (ev) => {
    const nav = $('#site-nav');
    const open = nav.classList.toggle('open');
    ev.currentTarget.setAttribute('aria-expanded', String(open));
  });
  await refreshMe();
  route();
});
