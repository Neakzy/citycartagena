// Bienvenida de primera vez: pregunta si eres turista o vendedor y guía el primer paso.
import { html, raw, render, $, $$, icon } from '../ui.js';
import { heroScene } from '../art.js';
import { go } from '../state.js';
import { getLang, setLang } from '../i18n.js';

export const ROLE_KEY = 'cc_role';
export const WELCOME_KEY = 'cc_welcome';

export const savedRole = () => localStorage.getItem(ROLE_KEY) || '';
export function saveRole(role) {
  localStorage.setItem(ROLE_KEY, role);
  localStorage.setItem(WELCOME_KEY, '1');
}

const INTERESTS = [
  ['gastronomia', 'fish', 'Comer rico'], ['nautica', 'boat', 'Paseos en el agua'], ['cultura_historia', 'walk', 'Historia y barrios'],
  ['naturaleza', 'leaf', 'Manglar y naturaleza'], ['comunitarias', 'drum', 'Música y cultura local'], ['artesania', 'bag', 'Artesanías'],
];

function shell(inner) {
  return html`
    <section class="welcome">
      ${raw(heroScene())}
      <div class="welcome-top">
        <span class="brand-text welcome-brand"><span class="brand-mark" aria-hidden="true"></span>CartagenaConecta</span>
        <div class="lang-switch" role="group" aria-label="Idioma / Language">
          <button type="button" data-wlang="es" aria-pressed="${String(getLang() === 'es')}">ES</button>
          <button type="button" data-wlang="en" aria-pressed="${String(getLang() === 'en')}">EN</button>
        </div>
      </div>
      <div class="welcome-card step-in">${inner}</div>
    </section>`;
}

function bindLang(main) {
  $$('[data-wlang]', main).forEach((b) => b.addEventListener('click', () => { setLang(b.dataset.wlang); render(main, view(main)); wire(main); }));
}

let step = 'role';

function view() {
  if (step === 'tourist') {
    return shell(html`
      <p class="eyebrow">Paso 2 de 2</p>
      <h1>¿Qué se te antoja vivir?</h1>
      <p class="lead">Elige una opción y te mostramos lo mejor de Cartagena para eso.</p>
      <div class="interest-grid">${INTERESTS.map(([code, ic, label]) => html`<button type="button" class="interest" data-cat="${code}"><span class="kind-icon">${icon(ic, 26)}</span><span>${label}</span></button>`)}</div>
      <div class="actions welcome-actions">
        <button type="button" class="btn btn-coral btn-big" data-go="#/">Sorpréndeme, quiero ver todo</button>
        <button type="button" class="link-btn" data-back>← Atrás</button>
      </div>`);
  }
  if (step === 'vendor') {
    return shell(html`
      <p class="eyebrow">Paso 2 de 2</p>
      <h1>Vende hoy. Sin papeleo.</h1>
      <p class="lead">Es gratis y no necesitas documentos para empezar. Solo tu celular.</p>
      <ol class="how">
        <li><span class="n">1</span><div><strong>Tu celular</strong><span>Te mandamos un código. Sin correo ni contraseña.</span></div></li>
        <li><span class="n">2</span><div><strong>Qué vendes y dónde</strong><span>Comida, paseos, artesanías… tú escoges.</span></div></li>
        <li><span class="n">3</span><div><strong>Tu precio</strong><span>Y listo: apareces ante los turistas y recibes tu carnet con QR.</span></div></li>
      </ol>
      <div class="actions welcome-actions">
        <button type="button" class="btn btn-coral btn-big" data-go="#/vender">Empezar con mi celular</button>
        <button type="button" class="btn btn-ghost btn-big" data-go="#/entrar">Ya tengo cuenta</button>
        <button type="button" class="link-btn" data-back>← Atrás</button>
      </div>`);
  }
  return shell(html`
    <p class="eyebrow">Bienvenido a Cartagena de Indias</p>
    <h1>¿Cómo quieres usar <em>CartagenaConecta</em>?</h1>
    <p class="lead">Elige una opción para empezar. Siempre puedes cambiar después.</p>
    <div class="role-grid">
      <button type="button" class="role-card role-tourist" data-role="tourist"><span class="role-ic">${icon('compass', 34)}</span><strong>Soy turista</strong><span>Quiero descubrir experiencias y comprarle a gente local.</span></button>
      <button type="button" class="role-card role-vendor" data-role="vendor"><span class="role-ic">${icon('store', 34)}</span><strong>Soy vendedor</strong><span>Vendo en la calle, la playa o mi barrio y quiero que me encuentren.</span></button>
    </div>
    <p class="small"><button type="button" class="link-btn" data-go="#/">Solo quiero mirar primero</button></p>`);
}

function wire(main) {
  bindLang(main);
  $$('[data-role]', main).forEach((b) => b.addEventListener('click', () => { step = b.dataset.role; saveRole(step); render(main, view()); wire(main); }));
  $$('[data-cat]', main).forEach((b) => b.addEventListener('click', () => { localStorage.setItem(WELCOME_KEY, '1'); go(`#/explorar?category=${b.dataset.cat}`); }));
  $$('[data-go]', main).forEach((b) => b.addEventListener('click', () => { localStorage.setItem(WELCOME_KEY, '1'); go(b.dataset.go); }));
  $$('[data-back]', main).forEach((b) => b.addEventListener('click', () => { step = 'role'; render(main, view()); wire(main); }));
}

export async function welcome(main) {
  step = 'role';
  render(main, view());
  wire(main);
}
