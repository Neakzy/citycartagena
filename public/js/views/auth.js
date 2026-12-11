// Registro, inicio de sesión y páginas de políticas.
import { api } from '../api.js';
import { html, render, $, $$, toast, formData, submitting, date } from '../ui.js';
import { refreshMe, go, state } from '../state.js';

const DEMO = [
  ['turista@demo.local', 'Turista', 'Explora, solicita y reseña'],
  ['prestador@demo.local', 'Prestadora (publicada)', 'Recibe y responde solicitudes'],
  ['prestador2@demo.local', 'Prestador (habilitado, sin publicar)', 'Publica su primera experiencia'],
  ['revisor@demo.local', 'Revisor documental', 'Aprueba o pide correcciones'],
  ['asesor@demo.local', 'Asesora de formalización', 'Acompaña a prestadores'],
  ['editor@demo.local', 'Editor de contenidos', 'Lugares y novedades'],
  ['moderador@demo.local', 'Moderador', 'Reseñas reportadas'],
];

async function afterAuth(defaultHash) {
  await refreshMe();
  const back = sessionStorage.getItem('afterLogin');
  sessionStorage.removeItem('afterLogin');
  go(back && !back.startsWith('#/entrar') && !back.startsWith('#/registro') ? back : defaultHash);
}

function homeFor(me) {
  const r = me.user?.roles || [];
  if (me.mode === 'provider') return '#/prestador';
  if (r.includes('document_reviewer')) return '#/revision';
  if (r.includes('formalization_advisor')) return '#/asesoria';
  if (r.includes('content_editor')) return '#/editorial';
  if (r.includes('moderator')) return '#/moderacion';
  if (r.includes('admin')) return '#/admin';
  return '#/explorar';
}

export async function login(main) {
  if (state.me.user) { go(homeFor(state.me)); return; }
  render(main, html`
    <div class="auth-layout">
      <form id="login-form" class="card auth-card" novalidate>
        <h1>Entrar</h1>
        <div class="field"><label for="l-email">Correo</label><input id="l-email" name="email" type="email" autocomplete="username" required></div>
        <div class="field"><label for="l-pass">Contraseña</label><input id="l-pass" name="password" type="password" autocomplete="current-password" required></div>
        <p class="form-error" hidden tabindex="-1"></p>
        <button class="btn" type="submit">Entrar</button>
        <p class="small">¿No tienes cuenta? <a href="#/registro">Crear cuenta</a></p>
        <p class="small">¿Vendes en la playa o en tu barrio? <a href="#/vender">Entra o regístrate solo con tu celular</a></p>
      </form>
      <aside class="card">
        <h2>Cuentas de demostración</h2>
        <p class="small">Contraseña de todas: <code>demo-cartagena</code>. Ninguna tiene privilegios de administración. Los datos se reinician periódicamente.</p>
        <ul class="demo-list">${DEMO.map(([email, role, what]) => html`
          <li><button type="button" class="link-btn" data-email="${email}">${role}</button><span class="small muted"> — ${what}</span></li>`)}</ul>
      </aside>
    </div>`);
  $$('[data-email]').forEach((b) => b.addEventListener('click', () => {
    $('#l-email').value = b.dataset.email;
    $('#l-pass').value = 'demo-cartagena';
    $('#l-pass').focus();
  }));
  $('#login-form').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const ok = await submitting(ev.target, () => api.post('/api/auth/login', formData(ev.target)));
    if (ok) { await refreshMe(); toast(`Hola, ${state.me.user.display_name}.`); await afterAuth(homeFor(state.me)); }
  });
}

export async function registerView(main) {
  if (state.me.user) { go('#/'); return; }
  const asProvider = new URLSearchParams(location.hash.split('?')[1] || '').get('prestador') === '1';
  render(main, html`
    <form id="reg-form" class="card auth-card" novalidate>
      <h1>Crear cuenta</h1>
      <p class="small">Una sola cuenta te sirve como turista y, si quieres, como prestador.</p>
      <div class="field"><label for="r-name">Nombre visible</label><input id="r-name" name="display_name" required minlength="2" maxlength="80" autocomplete="name"></div>
      <div class="field"><label for="r-email">Correo</label><input id="r-email" name="email" type="email" required autocomplete="email"></div>
      <div class="field"><label for="r-pass">Contraseña (mínimo 8 caracteres)</label><input id="r-pass" name="password" type="password" minlength="8" required autocomplete="new-password"></div>
      <fieldset class="field"><legend>¿Cómo vas a usar CityCartagena?</legend>
        <label class="check"><input type="radio" name="kind" value="tourist" ${asProvider ? '' : 'checked'}> Quiero descubrir experiencias (turista)</label>
        <label class="check"><input type="radio" name="kind" value="provider" ${asProvider ? 'checked' : ''}> Ofrezco una experiencia y quiero formalizarme (prestador)</label>
      </fieldset>
      <label class="check"><input type="checkbox" name="accept_privacy" required> Acepto el <a href="#/privacidad" target="_blank">tratamiento de mis datos personales</a> para crear y gestionar mi cuenta.</label>
      <p class="small muted" id="prov-consent" ${asProvider ? '' : 'hidden'}>Como prestador, también autorizas el tratamiento de los documentos que subas para tu proceso de formalización. Son privados: solo los ven revisores autorizados.</p>
      <p class="form-error" hidden tabindex="-1"></p>
      <button class="btn" type="submit">Crear cuenta</button>
    </form>`);
  $$('input[name=kind]').forEach((r) => r.addEventListener('change', () => { $('#prov-consent').hidden = $('input[name=kind]:checked').value !== 'provider'; }));
  $('#reg-form').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const d = formData(ev.target);
    const body = { display_name: d.display_name, email: d.email, password: d.password, accept_privacy: !!d.accept_privacy, as_provider: d.kind === 'provider' };
    const ok = await submitting(ev.target, () => api.post('/api/auth/register', body));
    if (ok) { toast('Cuenta creada.'); await afterAuth(body.as_provider ? '#/prestador' : '#/explorar'); }
  });
}

export async function privacy(main) {
  let rights = '';
  if (state.me.user) {
    const data = await api.get('/api/me/privacy');
    rights = html`
      <section class="card">
        <h2>Tus consentimientos y solicitudes</h2>
        <ul>${data.consents.map((c) => html`<li>${{ account: 'Cuenta', provider_formalization: 'Formalización (prestador)', contact_requests: 'Solicitudes de contacto', analytics: 'Analítica' }[c.purpose]} — versión ${c.policy_version} — ${date(c.created_at)}</li>`)}</ul>
        ${data.requests.length ? html`<h3>Solicitudes enviadas</h3><ul>${data.requests.map((r) => html`<li>${r.kind} · ${r.status} · ${date(r.created_at)}</li>`)}</ul>` : ''}
        <form id="rights-form" novalidate>
          <h3>Ejercer tus derechos</h3>
          <div class="field"><label for="dr-kind">Tipo de solicitud</label><select id="dr-kind" name="kind">
            <option value="access">Conocer mis datos</option><option value="update">Actualizar o rectificar</option><option value="delete">Suprimir mis datos</option>
            <option value="revoke">Revocar autorización</option><option value="complaint">Queja o reclamo</option></select></div>
          <div class="field"><label for="dr-msg">Detalle</label><textarea id="dr-msg" name="message" rows="3" required minlength="5" maxlength="1000"></textarea></div>
          <p class="form-error" hidden tabindex="-1"></p>
          <button class="btn" type="submit">Enviar solicitud</button>
        </form>
      </section>`;
  }
  render(main, html`
    <article class="card article">
      <h1>Tratamiento de datos personales</h1>
      <p class="note">Borrador de política para el prototipo. Debe ser revisado por un abogado antes de operar con usuarios reales (Ley 1581 de 2012 y normas reglamentarias — pendiente de validación jurídica).</p>
      <h2>Qué datos tratamos y para qué</h2>
      <ul>
        <li><strong>Cuenta:</strong> nombre visible, correo y contraseña cifrada (hash). Finalidad: crear y gestionar tu cuenta.</li>
        <li><strong>Solicitudes de contacto:</strong> tu nombre visible y el mensaje que escribes se comparten con el prestador de esa experiencia, solo cuando tú envías la solicitud.</li>
        <li><strong>Formalización (prestadores):</strong> documentos y declaraciones para verificar requisitos. Se guardan en almacenamiento privado, solo los ven revisores autorizados mediante enlaces temporales, y nunca se publican.</li>
        <li><strong>Analítica agregada:</strong> visitas y clics por experiencia y zona, sin datos personales.</li>
      </ul>
      <h2>Lo que no hacemos</h2>
      <ul><li>No pedimos ni guardamos datos de tarjetas ni cuentas bancarias.</li><li>No vendemos tus datos.</li><li>No publicamos documentos de identidad, certificados ni teléfonos privados.</li></ul>
      <h2>Tus derechos</h2>
      <p><span>Puedes conocer, actualizar, rectificar y suprimir tus datos, revocar la autorización y presentar quejas.</span> <span>${state.me.user ? 'Usa el formulario de abajo.' : 'Inicia sesión para usar el formulario de solicitudes.'}</span></p>
    </article>
    ${rights}`);
  $('#rights-form')?.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const ok = await submitting(ev.target, () => api.post('/api/me/privacy', formData(ev.target)));
    if (ok) { toast('Solicitud registrada.'); privacy(main); }
  });
}

export async function terms(main) {
  render(main, html`
    <article class="card article">
      <h1>Términos y alcance de la plataforma</h1>
      <p class="note">Borrador para el prototipo; pendiente de revisión jurídica.</p>
      <h2>Qué es CityCartagena</h2>
      <p>Un espacio de formalización, información, descubrimiento y contacto directo entre turistas y prestadores turísticos locales de Cartagena.</p>
      <h2>Qué no es</h2>
      <ul>
        <li>No es una agencia de viajes ni vende servicios turísticos.</li>
        <li>No procesa, recibe, retiene ni transfiere pagos. No cobra comisiones.</li>
        <li>No expide RNT, tarjetas profesionales, permisos, autorizaciones ni certificaciones oficiales.</li>
        <li>Una solicitud de contacto no es una reserva confirmada. El acuerdo final ocurre entre turista y prestador.</li>
      </ul>
      <h2>Niveles de confianza</h2>
      <p>Cualquier vendedor puede aparecer y ofrecer sus productos o servicios sin tener todos sus documentos. Cada vendedor tiene un nivel que indica qué revisó la plataforma: Registrado (aún sin verificar), Verificado (identidad revisada por una persona), En camino (avanzando en sus registros) y Formalizado (tiene los registros que aplican a su actividad). Esta revisión es interna: no reemplaza la verificación en registros oficiales ni es una certificación del Estado. Si un documento vence o es rechazado, el nivel baja. Solo la administración puede retirar a un vendedor, por ejemplo tras una denuncia confirmada.</p>
      <h2>Carnet con QR</h2>
      <p>El carnet permite al turista verificar el nivel del vendedor y ver su lista de precios. Muestra su foto y el nombre de su negocio; nunca su documento ni su celular.</p>
      <h2>Precios</h2>
      <p>Los precios son informativos y los define cada prestador. La plataforma no fija tarifas.</p>
    </article>`);
}
