// Vendedores: registro rápido por celular, carnet con QR y página pública de verificación.
import { api } from '../api.js';
import { html, raw, render, $, $$, toast, formData, submitting, badge, cop, date, stars, TRUST_DESC, icon, levelBadge, celebrate, seal, paymentFields, withPayments, payChips } from '../ui.js';
import { state, getCatalog, hasRole, go, refreshMe } from '../state.js';

const W = { step: 'phone', phone: '', demoCode: '', code: '', need: null, kind: null };

/** Reduce la foto antes de subirla: poca data móvil y carga rápida. */
export async function resizeImage(file, max = 480) {
  try {
    const bmp = await createImageBitmap(file);
    const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
    const c = document.createElement('canvas');
    c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    return (await new Promise((res) => c.toBlob(res, 'image/jpeg', 0.82))) || file;
  } catch { return file; }
}

export function trustBadge(level) { return levelBadge(level); }

const initials = (name) => String(name || '?').split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase();

/** Tarjeta del carnet (se muestra en pantalla y se imprime). */
export function carnetCard(c) {
  return html`
    <div class="carnet carnet-${c.level}">
      <div class="carnet-head"><span class="brand-mark" aria-hidden="true"></span><strong>CartagenaConecta</strong><span class="small">Carnet de vendedor</span></div>
      <div class="carnet-body">
        <div class="carnet-photo">${c.photo_url ? html`<img src="${c.photo_url}" alt="Foto del vendedor">` : html`<span class="initials" aria-hidden="true">${initials(c.business_name)}</span>`}</div>
        <div class="carnet-info">
          <h3>${c.business_name}</h3>
          <p class="small">${c.zone}</p>
          <p>${trustBadge(c.level)}</p>
          <p class="small muted">Puntaje ${c.score}/100</p>
        </div>
      </div>
      <div class="carnet-qr"><img src="${c.qr_url}" alt="Código QR para verificar este carnet" width="150" height="150"><p class="small">Escanea para verificar</p></div>
      ${c.is_demo ? html`<p class="small muted">Carnet de demostración</p>` : ''}
      <p class="carnet-foot small">Verificación de CartagenaConecta. No es una certificación del Estado.</p>
    </div>`;
}

function steps(n) {
  return html`<div class="progress-dots" aria-hidden="true">${[1, 2, 3, 4, 5].map((i) => html`<i class="${i <= n ? 'on' : ''}"></i>`)}</div><p class="eyebrow">Paso ${n} de 5</p>`;
}

// ───────────── Registro rápido ─────────────
export async function join(main) {
  if (state.me.user && state.me.provider) { go('#/prestador'); return; }
  if (state.me.user) W.step = W.step === 'offer' || W.step === 'done' ? W.step : 'kind';
  else if (!['phone', 'code'].includes(W.step)) W.step = 'phone';
  return STEPS[W.step](main);
}

const STEPS = {
  phone(main) {
    render(main, html`
      <form id="f-phone" class="card auth-card big-form step-in" novalidate>
        ${steps(1)}
        <h1>Vende con tu celular</h1>
        <p class="lead">Gratis y en un minuto. Sin correo ni contraseña. Tu oferta aparece de una vez, aunque todavía no tengas documentos.</p>
        <div class="field"><label for="ph">Tu número de celular</label><input id="ph" name="phone" type="tel" inputmode="tel" autocomplete="tel" placeholder="300 123 4567" value="${W.phone}" required></div>
        <p class="form-error" hidden tabindex="-1"></p>
        <button class="btn btn-big" type="submit">Recibir mi código</button>
        <p class="small">¿Ya tienes cuenta con correo? <a href="#/entrar">Entrar</a></p>
      </form>`);
    $('#f-phone').addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const res = await submitting(ev.target, () => api.post('/api/auth/otp/request', formData(ev.target)));
      if (res) { W.phone = formData(ev.target).phone; W.demoCode = res.demo_code || ''; W.code = ''; W.need = null; W.step = 'code'; STEPS.code(main); }
    });
  },
  code(main) {
    render(main, html`
      <form id="f-code" class="card auth-card big-form step-in" novalidate>
        ${steps(2)}
        <h1>Escribe tu código</h1>
        ${W.demoCode ? '' : html`<p class="lead">Te lo enviamos por mensaje al celular que escribiste. Puede tardar unos segundos.</p>`}
        ${W.demoCode ? html`<p class="note"><strong>Tu código: ${W.demoCode}</strong></p>` : ''}
        <div class="field"><label for="cd">Código de 6 números</label><input id="cd" class="otp-input" name="code" inputmode="numeric" pattern="[0-9]*" autocomplete="one-time-code" maxlength="6" placeholder="······" value="${W.demoCode}" required></div>
        ${W.need?.need_consent ? html`<label class="check"><input type="checkbox" name="accept_privacy" required> Acepto el <a href="#/privacidad" target="_blank">tratamiento de mis datos</a>. Mi foto y mi nombre del negocio serán públicos en mi carnet.</label>` : ''}
        <p class="form-error" hidden tabindex="-1"></p>
        <button class="btn btn-big" type="submit">Continuar</button>
        <p class="small"><button type="button" class="link-btn" id="back">Cambiar de número</button></p>
      </form>`);
    $('#back').addEventListener('click', () => { W.step = 'phone'; STEPS.phone(main); });
    $('#f-code').addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const d = formData(ev.target);
      W.code = String(d.code || '').trim();
      const res = await submitting(ev.target, () => api.post('/api/auth/otp/verify', { phone: W.phone, code: W.code, intent: 'vendor' }));
      if (!res) return;
      if (res.needs_profile) { W.need = res; W.step = 'profile'; STEPS.profile(main); return; }
      await refreshMe();
      window.dispatchEvent(new Event('app:refresh-nav'));
      if (state.me.provider) { go('#/prestador'); return; }
      W.step = 'kind'; STEPS.kind(main);
    });
  },
  // Paso nuevo solo para cuentas nuevas: el celular ya quedó verificado y falta el nombre y la aceptación de datos.
  profile(main) {
    render(main, html`
      <form id="f-profile" class="card auth-card big-form step-in" novalidate>
        ${steps(3)}
        <h1>¡Bienvenido!</h1>
        <p class="lead">Tu celular quedó verificado. Cuéntanos cómo te llamamos.</p>
        <div class="field"><label for="nm">Tu nombre</label><input id="nm" name="display_name" autocomplete="name" minlength="2" maxlength="80" required autofocus></div>
        <label class="check"><input type="checkbox" name="accept_privacy" required> Acepto el <a href="#/privacidad" target="_blank">tratamiento de mis datos</a>. Mi foto y mi nombre del negocio serán públicos en mi carnet.</label>
        <p class="form-error" hidden tabindex="-1"></p>
        <button class="btn btn-big" type="submit">Continuar</button>
      </form>`);
    $('#f-profile').addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const d = formData(ev.target);
      const res = await submitting(ev.target, () => api.post('/api/auth/otp/verify', { phone: W.phone, code: W.code, intent: 'vendor', display_name: d.display_name, accept_privacy: !!d.accept_privacy }));
      if (!res) return;
      await refreshMe();
      window.dispatchEvent(new Event('app:refresh-nav'));
      if (state.me.provider) { go('#/prestador'); return; }
      W.step = 'kind'; STEPS.kind(main);
    });
  },
  async kind(main) {
    const cat = await getCatalog();
    render(main, html`
      <form id="f-kind" class="card auth-card big-form step-in" novalidate>
        ${steps(4)}
        <h1>¿Qué vendes?</h1>
        <fieldset class="field kinds"><legend class="sr-only">Tipo de venta</legend>
          ${cat.vendor_kinds.map((k) => html`<label class="kind"><input type="radio" name="kind" value="${k.code}" ${W.kind === k.code ? raw('checked') : ''} required><span class="kind-icon" aria-hidden="true">${icon(k.icon, 28)}</span><span>${k.label}</span></label>`)}
        </fieldset>
        <div class="field"><label for="zn">¿En qué barrio o zona?</label><select id="zn" name="zone" required><option value="">Elige…</option>${cat.zones.map((z) => html`<option>${z}</option>`)}</select></div>
        <div class="field"><label for="bn">Nombre de tu negocio (opcional)</label><input id="bn" name="business_name" maxlength="80" placeholder="Si lo dejas vacío usamos tu nombre"></div>
        ${hasRole('provider') ? '' : html`<label class="check"><input type="checkbox" name="accept" required> Acepto el <a href="#/privacidad" target="_blank">tratamiento de mis datos</a> para tener un perfil de vendedor.</label>`}
        <p class="form-error" hidden tabindex="-1"></p>
        <button class="btn btn-big" type="submit">Continuar</button>
      </form>`);
    $('#f-kind').addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const d = formData(ev.target);
      const ok = await submitting(ev.target, async () => {
        if (!hasRole('provider')) { await api.post('/api/auth/become-provider', { accept_formalization_policy: !!d.accept }); await refreshMe(); }
        return api.post('/api/vendor/onboard', { kind: d.kind, zone: d.zone, business_name: d.business_name });
      });
      if (ok) { W.kind = d.kind; await refreshMe(); window.dispatchEvent(new Event('app:refresh-nav')); W.step = 'offer'; STEPS.offer(main); }
    });
  },
  async offer(main) {
    const cat = await getCatalog();
    const kind = cat.vendor_kinds.find((k) => k.code === W.kind);
    render(main, html`
      <form id="f-offer" class="card auth-card big-form step-in" novalidate>
        ${steps(5)}
        <h1>Pon tu primer precio</h1>
        <p class="lead">El turista ve tu precio antes de comprar. Eso da confianza y evita cobros abusivos. Puedes agregar más después.</p>
        <div class="field"><label for="ot">¿Qué vendes?</label><input id="ot" name="title" maxlength="100" placeholder="${kind ? kind.example : 'Ej.: Coco frío'}" required></div>
        <div class="two-col">
          <div class="field"><label for="op">Precio en pesos</label><input id="op" name="price_amount" type="number" inputmode="numeric" min="0" step="500" data-type="int" placeholder="10000" required></div>
          <div class="field"><label for="ou">Se cobra</label><select id="ou" name="price_unit">${Object.entries(cat.price_units).map(([v, l]) => html`<option value="${v}" ${v === 'per_unit' ? raw('selected') : ''}>${l}</option>`)}</select></div>
        </div>
        ${paymentFields()}
        <p class="form-error" hidden tabindex="-1"></p>
        <button class="btn btn-big" type="submit">Publicar y aparecer</button>
        <p class="small"><button type="button" class="link-btn" id="skip">Lo hago después</button></p>
      </form>`);
    $('#skip').addEventListener('click', () => { W.step = 'done'; STEPS.done(main); });
    $('#f-offer').addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const ok = await submitting(ev.target, () => api.post('/api/provider/me/quick-offer', withPayments(formData(ev.target))));
      if (ok) { W.offerId = ok.id; toast('¡Listo! Ya apareces en CartagenaConecta.'); W.step = 'done'; STEPS.done(main); }
    });
  },
  async done(main) {
    const { carnet, trust } = await api.get('/api/vendor/me/carnet');
    render(main, html`
      <section class="done">
        <div class="card done-head step-in"><h1>¡Ya estás en CartagenaConecta!</h1><p>Los turistas ya pueden ver tu oferta y tu precio. Este es tu carnet: se actualiza solo cuando subes de nivel.</p></div>
        <div class="two-col">
          <div class="carnet-stage">${carnetCard(carnet)}
            <label class="btn btn-ghost photo-btn">Agregar mi foto (+3 puntos)<input type="file" id="photo" accept="image/*" hidden></label>
            ${W.offerId ? html`<label class="btn btn-ghost photo-btn">Agregar foto de lo que vendo<input type="file" id="offer-photo" accept="image/*" hidden></label>` : ''}
          </div>
          <div class="card">
            <h2>Sube de nivel</h2>
            <p class="small muted">Cada paso suma puntos y te da más visibilidad. No es obligatorio: tú decides cuándo.</p>
            <ul class="next-list">${trust.next.map((n) => html`<li><a href="${n.action || '#/prestador'}"><strong>+${n.gain}</strong> ${n.label}</a></li>`)}</ul>
            <a class="btn btn-big" href="#/prestador/carnet">Ir a mi panel</a>
          </div>
        </div>
      </section>`);
    celebrate();
    $('#offer-photo')?.addEventListener('change', async (ev) => {
      const f = ev.target.files[0];
      if (!f) return;
      try { await api.upload(`/api/provider/me/experiences/${W.offerId}/photo`, await resizeImage(f, 1000)); toast('Foto de tu oferta guardada.'); } catch (e) { toast(e.message, 'error'); }
    });
    $('#photo').addEventListener('change', async (ev) => {
      const f = ev.target.files[0];
      if (!f) return;
      try { await api.upload('/api/vendor/me/photo', await resizeImage(f)); toast('Foto guardada.'); STEPS.done(main); } catch (e) { toast(e.message, 'error'); }
    });
  },
};

// ───────────── Verificación pública (lo que ve el turista al escanear) ─────────────
export async function verifyPage(main, token) {
  let res;
  try { res = await api.get(`/api/verify/${token}`); } catch {
    render(main, html`<article class="verify-page"><div class="verify-banner level-invalid"><div><p class="eyebrow">Verificación CartagenaConecta</p><h1>Carnet no válido</h1><p>Este código QR no corresponde a un vendedor registrado, o el carnet fue reemplazado. No compres confiando en él.</p></div></div><a class="btn" href="#/explorar">Ver vendedores registrados</a></article>`);
    return;
  }
  if (!res.valid) {
    render(main, html`<article class="verify-page"><div class="verify-banner level-invalid"><div><p class="eyebrow">Verificación CartagenaConecta</p><h1>${res.business_name}</h1><p>Este carnet está suspendido.</p></div></div></article>`);
    return;
  }
  const v = res.vendor;
  render(main, html`
    <article class="verify-page">
      <div class="verify-banner level-${v.trust_level}">
        <div class="verify-photo">${v.photo_url ? html`<img src="${v.photo_url}" alt="Foto del vendedor">` : html`<span class="initials" aria-hidden="true">${initials(v.business_name)}</span>`}</div>
        <div>
          <p class="eyebrow">Verificación CartagenaConecta</p>
          <h1>${v.business_name}</h1>
          <p>${trustBadge(v.trust_level)} <span class="small">· ${v.zone}</span></p>
          ${v.is_demo ? html`<p class="small">Perfil de demostración</p>` : ''}
        </div>
        ${v.trust_level !== 'registered' ? seal() : ''}
      </div>
      <section class="card">
        <p class="verify-desc">${TRUST_DESC[v.trust_level]}</p>
        <p class="small muted">Puntaje ${v.score}/100 ${v.level_since ? html`· nivel desde ${date(v.level_since)}` : ''}</p>
        ${v.verification.items.length ? html`<h2>Lo que revisó la plataforma</h2><ul class="verify-list">${v.verification.items.map((i) => html`<li><span class="dot" aria-hidden="true"></span><div><strong>${i.name}</strong><p class="small muted">Revisado el ${date(i.reviewed_at)}${i.expires_at ? html` · vigente hasta ${date(i.expires_at)}` : ''}</p></div></li>`)}</ul>` : ''}
        ${v.rnt_number ? html`<p class="small">Número de RNT informado: <strong>${v.rnt_number}</strong>. Verifícalo en la consulta pública del RNT.</p>` : ''}
      </section>
      <section class="card">
        <h2>Lista de precios</h2>
        ${v.experiences.length ? html`<table><tbody>${v.experiences.map((e) => html`<tr><td><a href="#/experiencia/${e.id}">${e.title}</a>${payChips(e.payment_methods)}</td><td class="price-cell"><strong>${cop(e.price_amount)}</strong> <span class="small muted">${e.price_unit_label}</span></td></tr>`)}</tbody></table>
          <p class="small muted">Precios informativos publicados por el vendedor. Si te cobran distinto, puedes reportarlo abajo.</p>` : html`<p class="muted">Este vendedor aún no publicó precios.</p>`}
        <p>${stars(v.rating.average, v.rating.count)}</p>
        ${v.whatsapp ? html`<a class="btn btn-wa" href="https://wa.me/${v.whatsapp}" target="_blank" rel="noopener noreferrer">Escribir por WhatsApp</a>` : ''}
      </section>
      <p class="note small">CartagenaConecta revisa lo que se indica arriba. Esto no es una licencia, permiso ni certificación del Estado, y la plataforma no cobra ni procesa pagos: acuerdas el pago directamente con el vendedor.</p>
      <details class="card report"><summary>Reportar a este vendedor</summary>
        <form id="f-report" novalidate><div class="field"><label for="rr">¿Qué pasó?</label><textarea id="rr" name="reason" rows="3" minlength="5" maxlength="500" required></textarea></div>
        <p class="form-error" hidden tabindex="-1"></p><button class="btn btn-sm" type="submit">Enviar reporte</button></form>
      </details>
    </article>`);
  $('#f-report').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const ok = await submitting(ev.target, () => api.post(`/api/verify/${token}/report`, formData(ev.target)));
    if (ok) { toast('Reporte enviado. Gracias.'); ev.target.reset(); }
  });
}
