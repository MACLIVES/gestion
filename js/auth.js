// ---------------------------------------------------------------
// MACLIVE · js/auth.js — Arranque, inicio de sesión, cambio de contraseña y cuenta pendiente de activar
// ---------------------------------------------------------------
'use strict';

async function boot() {
  if (!SUPABASE_URL || SUPABASE_URL.includes('TU-PROYECTO')) {
    app.innerHTML = `<div class="login-wrap"><div class="login-card"><h2>Falta configurar</h2>
      <p>Edita <b>js/supabase-client.js</b> y pon la URL y la clave pública de tu proyecto de Supabase.</p></div></div>`;
    return;
  }
  const { data } = await sb.auth.getSession();
  S.session = data.session;
  sb.auth.onAuthStateChange((ev, session) => {
    const changed = !!session !== !!S.session;
    S.session = session;
    if (ev === 'PASSWORD_RECOVERY') return renderNewPassword();
    if (changed) start();
  });
  start();
}

async function start() {
  if (!S.session) return renderLogin();
  try {
    S.me = await q(sb.from('perfiles').select('*').eq('id', S.session.user.id).maybeSingle());
  } catch (e) { fail(e); }
  if (!S.me || !S.me.activo) {
    pantallaLogin(`<h1>Cuenta pendiente de activar</h1>
      <p class="sub">Tu usuario${S.me ? ' <b>' + esc(S.me.usuario) + '</b>' : ''} está registrado, pero un administrador tiene que activarlo antes de que puedas entrar.</p>
      <button id="btnLogin" type="button"><span class="btn-label">Salir</span></button>`);
    $('#btnLogin').onclick = () => sb.auth.signOut();
    return;
  }
  S.cache = {};
  renderShell();
  route();
}

// ---------------------------------------------------------------
// Pantalla de login con el mismo diseño que SALIDAS y GIDT: a la izquierda,
// la marca, la frase y lo que hace la app sobre fondo oscuro animado; a la
// derecha, un panel blanco a toda altura con el formulario. En el móvil,
// la marca arriba y el panel como tarjeta.
// ---------------------------------------------------------------
const ICO = {
  usuario: '<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
  candado: '<rect x="3" y="11" width="18" height="10" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
  correo: '<path d="M4 4h16v16H4z"/><path d="M22 6l-10 7L2 6"/>',
  ojo: '<path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7-11-7-11-7Z"/><circle cx="12" cy="12" r="3"/>',
  ojoNo: '<path d="M17.94 17.94A10.94 10.94 0 0 1 12 19c-7 0-11-7-11-7a21.86 21.86 0 0 1 5.06-5.94M9.9 4.24A10.94 10.94 0 0 1 12 4c7 0 11 7 11 7a21.86 21.86 0 0 1-2.94 3.94M1 1l22 22"/><path d="M9.9 9.9a3 3 0 1 0 4.2 4.2"/>',
  aviso: '<path d="M12 9v4"/><path d="M12 17h.01"/><path d="M10.3 3.9L1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/>',
  parte: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="M8 15c1.5-2 3-2 4 0s2.5 2 4 0"/>',
  calendario: '<path d="M3 4h18v18H3z"/><path d="M16 2v4M8 2v4M3 10h18"/><path d="M8 15l2 2 4-4"/>'
};
const svgIco = (n, cls = '') => `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICO[n]}</svg>`;

function pantallaLogin(panelHtml) {
  app.innerHTML = `<div id="loginScreen">
    <div class="login-luz"></div>
    <div class="login-polvo" id="loginPolvo"></div>

    <div class="login-hero">
      <div class="login-brand"></div>
      <div class="login-hero-txt">
        <span class="login-entra login-eyebrow" style="animation-delay:.3s">Gestión de mantenimiento y averías</span>
        <h2 class="login-entra" style="animation-delay:.45s">Cada avería,<br>bajo control.</h2>
        <p class="login-entra" style="animation-delay:.6s">Avisos, partes de trabajo con la firma del cliente y mantenimiento preventivo desde un mismo sitio.</p>
        <div class="login-feat">
          <div class="login-entra" style="animation-delay:.8s"><i>${svgIco('aviso')}</i>Avisos y averías asignados al momento</div>
          <div class="login-entra" style="animation-delay:.95s"><i>${svgIco('parte')}</i>Partes con fotos y firma del cliente</div>
          <div class="login-entra" style="animation-delay:1.1s"><i>${svgIco('calendario')}</i>Revisiones preventivas planificadas</div>
        </div>
      </div>
      <!-- Recorrido de un aviso: la furgoneta pasa por Aviso -> En curso -> Resuelto -->
      <div class="login-carril login-entra" style="animation-delay:1.3s" aria-hidden="true">
        <span class="login-paso n1">AVISO</span><span class="login-paso n2">EN CURSO</span><span class="login-paso n3">RESUELTO</span>
        <div class="login-linea"></div>
        <svg class="login-furgo" viewBox="0 0 52 28"><g class="bote">
          <path d="M3 7h30v14H3z" fill="#fff"/>
          <path d="M33 10h8l7 6v5H33z" fill="#fff"/><path d="M35 12h5l5 4h-10z" fill="#0b2540"/>
          <path class="franja f1" d="M5 11h26v2.4H5z" fill="#e3262f"/>
          <path class="franja f2" d="M5 14.2h26v2.4H5z" fill="#35a9ea"/>
          <path class="franja f3" d="M5 17.4h26v2.4H5z" fill="#244fa8"/></g>
          <circle cx="11" cy="22.5" r="3.4" fill="#0b2540" stroke="#fff" stroke-width="1.6"/>
          <circle cx="40" cy="22.5" r="3.4" fill="#0b2540" stroke="#fff" stroke-width="1.6"/>
        </svg>
      </div>
    </div>

    <div class="login-panel">
      <div class="login-panel-logo login-entra" style="animation-delay:.25s">
        <img class="abre-acerca-de" src="logo-maclive.svg" alt="MACLIVE S.L. · Aire acondicionado" title="Acerca de">
      </div>
      <div class="login-card" id="loginCard">${panelHtml}</div>
      <div class="login-pie">
        <span>© ${new Date().getFullYear()} MACLIVE S.L.</span>
        <span class="login-version" id="loginVersionTag">${APP_VERSION_ACTUAL ? 'Versión ' + esc(APP_VERSION_ACTUAL) : ''}</span>
      </div>
    </div>
  </div>`;

  // Partículas de aire frío que cruzan el fondo (solo decoración)
  const polvo = $('#loginPolvo');
  for (let i = 0; i < 28; i++) {
    const sp = document.createElement('span');
    const tam = 2 + Math.random() * 4;
    sp.style.width = sp.style.height = tam + 'px';
    sp.style.top = (Math.random() * 100) + '%';
    sp.style.setProperty('--dy', (Math.random() * 80 - 40) + 'px');
    sp.style.animationDuration = (12 + Math.random() * 14) + 's';
    sp.style.animationDelay = (-Math.random() * 25) + 's';
    sp.style.opacity = (0.3 + Math.random() * 0.6).toFixed(2);
    polvo.appendChild(sp);
  }
}

function errorLogin(msg) {
  const e = $('#loginErr');
  if (!msg) { e.classList.remove('show'); return; }
  $('.err-text', e).textContent = msg;
  e.classList.add('show');
  const card = $('#loginCard');
  card.classList.remove('shake'); void card.offsetWidth; card.classList.add('shake');
}

function renderLogin() {
  pantallaLogin(`
    <form id="login" autocomplete="on" novalidate>
      <h1 class="login-entra" style="animation-delay:.35s">Iniciar sesión</h1>
      <p class="sub login-entra" style="animation-delay:.45s">Entra con tu usuario de MACLIVE</p>

      <label for="loginUsuario">Usuario</label>
      <div class="input-wrap">${svgIco('usuario', 'input-icon')}
        <input id="loginUsuario" name="usuario" type="text" placeholder="Usuario" autocomplete="username" autocapitalize="none" autocorrect="off" spellcheck="false" required></div>

      <label for="loginPass">Contraseña</label>
      <div class="input-wrap">${svgIco('candado', 'input-icon')}
        <input id="loginPass" name="password" type="password" placeholder="Contraseña" autocomplete="current-password" required>
        <button type="button" class="toggle-pin" id="btnTogglePass" aria-label="Mostrar contraseña">${svgIco('ojo', 'icon-eye')}${svgIco('ojoNo', 'icon-eye-off')}</button></div>

      <button id="btnLogin" type="submit">
        <span class="spinner" aria-hidden="true"></span><span class="btn-label">Entrar</span>
        <svg class="login-flecha" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg>
      </button>
      <p class="err" id="loginErr" role="alert"><span aria-hidden="true">⚠️</span><span class="err-text"></span></p>
      <p class="login-olvido"><a href="#" id="forgot">¿Has olvidado la contraseña?</a></p>
    </form>`);

  const f = $('#login'), btn = $('#btnLogin');
  setTimeout(() => f.elements.usuario.focus(), 400);
  $('#btnTogglePass').onclick = () => {
    const p = f.elements.password, ver = p.type === 'password';
    p.type = ver ? 'text' : 'password';
    $('#btnTogglePass').classList.toggle('is-visible', ver);
    $('#btnTogglePass').setAttribute('aria-label', ver ? 'Ocultar contraseña' : 'Mostrar contraseña');
  };
  f.onsubmit = async e => {
    e.preventDefault();
    const usuario = f.elements.usuario.value.trim().toLowerCase(), password = f.elements.password.value;
    if (!usuario || !password) return errorLogin('Escribe tu usuario y tu contraseña.');
    errorLogin(''); btn.disabled = true; btn.classList.add('loading');
    try {
      // La función "login" busca el correo de ese usuario en el servidor y devuelve la sesión
      const { data, error } = await sb.functions.invoke('login', { body: { usuario, password } });
      let msg = data && data.error;
      if (error) { msg = 'Usuario o contraseña incorrectos.'; try { const j = await error.context.json(); if (j && j.error) msg = j.error; } catch (_) { if (/fetch|send/i.test(error.message)) msg = 'Sin conexión. Inténtalo de nuevo.'; } }
      if (msg) throw new Error(msg);
      const { error: e2 } = await sb.auth.setSession({ access_token: data.access_token, refresh_token: data.refresh_token });
      if (e2) throw e2;
    } catch (err) {
      errorLogin(err.message);
      btn.disabled = false; btn.classList.remove('loading');
    }
  };
  $('#forgot').onclick = e => { e.preventDefault(); renderOlvido(f.elements.usuario.value.trim()); };
}

// Recuperar contraseña: se pide el correo electrónico y Supabase envía un enlace
function renderOlvido() {
  pantallaLogin(`
    <form id="olvido" novalidate>
      <h1>¿Has olvidado la contraseña?</h1>
      <p class="sub">Escribe tu correo electrónico y te enviaremos un enlace para crear una nueva.</p>
      <label for="olvidoEmail">Correo electrónico</label>
      <div class="input-wrap">${svgIco('correo', 'input-icon')}
        <input id="olvidoEmail" name="email" type="email" placeholder="tucorreo@ejemplo.com" autocomplete="email" required></div>
      <button id="btnLogin" type="submit"><span class="spinner" aria-hidden="true"></span><span class="btn-label">Enviar enlace</span>
        <svg class="login-flecha" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg></button>
      <p class="err" id="loginErr" role="alert"><span aria-hidden="true">⚠️</span><span class="err-text"></span></p>
      <p class="login-ok" id="olvidoOk" hidden>Si ese correo está registrado, te llegará un mensaje con el enlace en unos minutos. Revisa también la carpeta de spam.</p>
      <p class="login-olvido"><a href="#" id="volverLogin">← Volver a iniciar sesión</a></p>
      <p class="login-nota">Si no tienes correo en la app, pide a un administrador que te cambie la contraseña.</p>
    </form>`);
  const f = $('#olvido'), btn = $('#btnLogin');
  setTimeout(() => f.elements.email.focus(), 300);
  $('#volverLogin').onclick = e => { e.preventDefault(); renderLogin(); };
  f.onsubmit = async e => {
    e.preventDefault();
    const email = f.elements.email.value.trim();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return errorLogin('Escribe un correo electrónico válido.');
    errorLogin(''); btn.disabled = true; btn.classList.add('loading');
    const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname });
    btn.classList.remove('loading');
    if (error && !/rate|seconds/i.test(error.message)) { btn.disabled = false; return errorLogin(error.message); }
    $('#olvidoOk').hidden = false;
  };
}

function renderNewPassword() {
  pantallaLogin(`
    <form id="np" novalidate>
      <h1>Nueva contraseña</h1>
      <p class="sub">Escribe la contraseña nueva (mínimo 8 caracteres).</p>
      <label for="npPass">Contraseña nueva</label>
      <div class="input-wrap">${svgIco('candado', 'input-icon')}
        <input id="npPass" name="p" type="password" minlength="8" required autocomplete="new-password" placeholder="Contraseña nueva"></div>
      <button id="btnLogin" type="submit"><span class="spinner" aria-hidden="true"></span><span class="btn-label">Guardar</span></button>
      <p class="err" id="loginErr" role="alert"><span aria-hidden="true">⚠️</span><span class="err-text"></span></p>
    </form>`);
  $('#np').onsubmit = async e => {
    e.preventDefault();
    const v = e.target.elements.p.value;
    if (v.length < 8) return errorLogin('La contraseña tiene que tener al menos 8 caracteres.');
    const { error } = await sb.auth.updateUser({ password: v });
    if (error) return errorLogin(error.message);
    toast('Contraseña actualizada'); start();
  };
}

// Arranque: todos los js/*.js ya están cargados cuando salta DOMContentLoaded.
document.addEventListener('DOMContentLoaded', boot);
