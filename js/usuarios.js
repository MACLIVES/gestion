// ---------------------------------------------------------------
// MACLIVE · js/usuarios.js — Gestión de usuarios: alta, edición, rol,
// permisos, contraseña, activar/desactivar y borrar.
//
// Crear usuarios, cambiar contraseñas/emails y borrar necesitan la clave de
// servicio de Supabase, así que van por la Edge Function "usuarios-admin"
// (supabase/functions/usuarios-admin). El resto (nombre, teléfono, rol,
// activo y permisos) se guarda directamente en la tabla perfiles; la base
// de datos impide cambiarse el propio rol, tocar administradores sin serlo
// y quedarse sin ningún administrador.
// ---------------------------------------------------------------
'use strict';

// Llama a la Edge Function y devuelve su respuesta, o lanza el mensaje de error que da
async function llamarUsuariosAdmin(body) {
  const { data, error } = await sb.functions.invoke('usuarios-admin', { body });
  if (error) {
    let msg = error.message;
    try { const j = await error.context.json(); if (j && j.error) msg = j.error; } catch (_) {}
    if (/Failed to send|fetch/i.test(msg)) msg = 'No se pudo contactar con el servidor. Comprueba la conexión.';
    throw new Error(msg);
  }
  if (data && data.error) throw new Error(data.error);
  return data;
}

function resumenPermisos(u) {
  if (u.rol === 'admin') return 'Acceso completo';
  const n = CLAVES_PERMISOS.filter(k => u.permisos && u.permisos[k]).length;
  return n ? `${n} permiso${n === 1 ? '' : 's'}` : 'Solo sus avisos y partes';
}

async function viewUsuarios(v) {
  if (!tienePermiso('usuarios')) { v.innerHTML = '<div class="card">No tienes permiso para gestionar usuarios.</div>'; return; }
  const rows = await q(sb.from('perfiles').select('*').order('activo', { ascending: false }).order('nombre'));
  S.cache.usuarios = rows;
  v.innerHTML = `<div class="page-head"><h1>Usuarios</h1><button class="btn-warm" id="nuevoU">+ Nuevo usuario</button></div>
    <div class="card"><div class="list">${rows.map(u => `
      <a class="item usuario-item${u.activo ? '' : ' inactivo'}" href="#" data-u="${u.id}">
        <div class="mi-cuenta-avatar">${esc(iniciales(u.nombre))}</div>
        <div class="main"><div class="t">${esc(u.nombre)}${u.id === S.me.id ? ' <span class="muted small">(tú)</span>' : ''}</div>
          <div class="s"><b>@${esc(u.usuario || '')}</b>${u.email ? ' · ' + esc(u.email) : ''}${u.telefono ? ' · ' + esc(u.telefono) : ''}</div>
          <div class="s">${esc(resumenPermisos(u))}</div></div>
        <div class="r"><span class="badge rol-${u.rol}">${ROLES[u.rol]}</span>
          ${u.activo ? '' : '<span class="badge b-cerrado">Inactivo</span>'}</div>
      </a>`).join('')}</div></div>`;
  $('#nuevoU').onclick = () => usuarioForm();
  $$('[data-u]').forEach(a => a.onclick = e => { e.preventDefault(); usuarioForm(rows.find(u => u.id === a.dataset.u)); });
}

// Emoji de cada permiso (como en GIDT)
const ICONO_PERMISO = {
  avisos_ver_todos: '👁️', avisos_gestionar: '🛠️', partes_ver_todos: '📄', partes_validar: '✅',
  preventivos_gestionar: '📅', ver_importes: '💶', clientes_gestionar: '🏢', usuarios: '👤', borrar: '🗑️'
};

// Ventana de usuario con el mismo diseño que "Nuevo usuario" de GIDT: barra de
// título con Cerrar/Guardar, datos a la izquierda y permisos en columnas.
function usuarioForm(u = null) {
  const nuevo = !u;
  const yo = !nuevo && u.id === S.me.id;
  const tocaAdmin = !nuevo && u.rol === 'admin' && !esAdmin();   // un no-admin no puede tocar admins
  u = u || { rol: 'tecnico', activo: true, permisos: {} };
  const rolesDisponibles = esAdmin() ? ROLES : { oficina: ROLES.oficina, tecnico: ROLES.tecnico };
  const bloq = tocaAdmin ? 'disabled' : '';

  const columnas = CATALOGO_PERMISOS.map(g => `
    <div class="permisos-col"><h4>${esc(g.grupo)}</h4>
      ${g.permisos.map(([k, t, d]) => `<label class="permiso-item">
        <input type="checkbox" name="perm_${k}" ${u.permisos && u.permisos[k] ? 'checked' : ''} ${(k === 'usuarios' && !esAdmin()) || tocaAdmin ? 'disabled' : ''}>
        <span><b><i class="perm-ico">${ICONO_PERMISO[k] || '•'}</i>${esc(t)}</b><small>${esc(d)}</small></span></label>`).join('')}
    </div>`).join('');

  openModal(`<form id="fu" autocomplete="off" class="gm-form">
    <div class="gm-head">
      <div class="gm-head-txt">
        <h3 class="gm-title">${nuevo ? '➕ Nuevo usuario' : '✏️ Editar usuario'}</h3>
        <p class="gm-sub">${nuevo ? 'Rellena sus datos, elige el rol y marca sus permisos.' : `${esc(u.nombre)} · @${esc(u.usuario || '')}`}</p>
      </div>
      <div class="gm-acciones">
        ${!nuevo && !tocaAdmin ? '<button type="button" class="gbtn gbtn-apilado" id="cambiarPass"><span class="gbtn-ico">🔑</span><span class="gbtn-txt">Contraseña</span></button>' : ''}
        ${!nuevo && !yo && !tocaAdmin && tienePermiso('borrar') ? '<button type="button" class="gbtn gbtn-apilado gbtn-eliminar" id="borrarU"><span class="gbtn-ico">🗑️</span><span class="gbtn-txt">Eliminar</span></button>' : ''}
        <button type="button" class="gbtn gbtn-apilado" data-close><span class="gbtn-ico">✖️</span><span class="gbtn-txt">Cerrar</span></button>
        ${tocaAdmin ? '' : '<button type="submit" class="gbtn gbtn-primario gbtn-apilado sin-cambios" id="guardarU" disabled><span class="gbtn-ico">💾</span><span class="gbtn-txt">Guardar</span></button>'}
      </div>
    </div>

    <div class="gm-cuerpo">
      ${tocaAdmin ? '<p class="gm-aviso">Este usuario es administrador: solo otro administrador puede modificarlo.</p>' : ''}
      <div class="usuario-modal-grid">
        <div class="usuario-modal-campos">
          <div><label class="form-label">Nombre completo</label>
            <input class="form-input" name="nombre" required value="${esc(u.nombre)}" placeholder="Nombre y apellidos" ${bloq}></div>
          <div><label class="form-label">Usuario (para entrar en la app)</label>
            <input class="form-input" name="usuario" required minlength="3" maxlength="30" pattern="[a-zA-Z0-9._\-]{3,30}" value="${esc(u.usuario)}" placeholder="Ej.: juan.perez" autocapitalize="none" spellcheck="false" ${bloq}></div>
          ${nuevo
            ? `<div><label class="form-label">Correo electrónico</label>
                 <input class="form-input" name="email" type="email" required placeholder="Para recuperar la contraseña"></div>
               <div><label class="form-label">Contraseña</label>
                 <div class="gm-pass"><input class="form-input" name="password" type="password" minlength="8" required autocomplete="new-password" placeholder="Mínimo 8 caracteres">
                 <button type="button" class="gm-ojo" id="verPass" aria-label="Mostrar contraseña">👁️</button></div></div>`
            : `<div><label class="form-label">Correo electrónico</label>
                 <div class="gm-fila"><input class="form-input" value="${esc(u.email)}" disabled>
                 ${tocaAdmin ? '' : '<button type="button" class="gbtn gbtn-mini" id="cambiarEmail">Cambiar</button>'}</div></div>`}
          <div><label class="form-label">Teléfono</label>
            <input class="form-input" name="telefono" type="tel" value="${esc(u.telefono)}" placeholder="Opcional" ${bloq}></div>
          <div><label class="form-label">Rol</label>
            <div class="toggle-seg" id="segRol">${Object.entries(rolesDisponibles).map(([k, l]) =>
              `<button type="button" class="toggle-seg-btn${u.rol === k ? ' activo' : ''}" data-rol="${k}" ${yo || tocaAdmin ? 'disabled' : ''}>${k === 'admin' ? 'Admin' : l}</button>`).join('')}</div>
            ${yo ? '<small class="gm-nota">No puedes cambiar tu propio rol ni desactivarte.</small>' : ''}</div>
          ${nuevo ? '' : `<label class="gm-check"><input type="checkbox" name="activo" ${u.activo ? 'checked' : ''} ${yo || tocaAdmin ? 'disabled' : ''}> Usuario activo (puede entrar)</label>`}
        </div>

        <div class="permisos-panel">
          <div class="permisos-cabecera"><b>Permisos</b>
            <span id="permsTxt">Marca lo que este usuario puede hacer. Lo que no esté marcado no lo verá ni podrá usarlo.</span></div>
          <div class="permisos-admin" id="permsAdmin">👑 El administrador tiene acceso completo a todo.</div>
          <div class="permisos-columnas" id="permsList">${columnas}</div>
        </div>
      </div>
      <p class="gm-error" id="fuErr" hidden></p>
    </div>
  </form>`, m => {
    const f = $('#fu', m), btnG = $('#guardarU', m);
    let rol = u.rol;
    const pintarRol = () => {
      $$('#segRol .toggle-seg-btn', m).forEach(b => b.classList.toggle('activo', b.dataset.rol === rol));
      $('#permsAdmin', m).style.display = rol === 'admin' ? '' : 'none';
      $('#permsList', m).style.display = rol === 'admin' ? 'none' : '';
      $('#permsTxt', m).style.display = rol === 'admin' ? 'none' : '';
    };
    // Guardar se enciende al cambiar algo (como en GIDT)
    const marcarCambios = () => { if (btnG) { btnG.disabled = false; btnG.classList.remove('sin-cambios'); } };
    f.addEventListener('input', marcarCambios);
    f.addEventListener('change', marcarCambios);
    pintarRol();
    $$('#segRol .toggle-seg-btn', m).forEach(b => b.onclick = () => {
      if (b.dataset.rol === rol) return;
      rol = b.dataset.rol;
      const pre = PERMISOS_POR_ROL[rol] || {};
      CLAVES_PERMISOS.forEach(k => { const cb = f.elements['perm_' + k]; if (cb && !cb.disabled) cb.checked = !!pre[k]; });
      pintarRol(); marcarCambios();
    });
    if ($('#verPass', m)) $('#verPass', m).onclick = () => {
      const p = f.elements.password; p.type = p.type === 'password' ? 'text' : 'password';
    };

    const leerPermisos = () => {
      if (rol === 'admin') return {};
      const out = {};
      CLAVES_PERMISOS.forEach(k => { if (f.elements['perm_' + k]?.checked) out[k] = true; });
      if (!esAdmin()) { if (u.permisos && u.permisos.usuarios) out.usuarios = true; else delete out.usuarios; }
      return out;
    };
    const mostrarError = msg => { const e = $('#fuErr', m); e.textContent = msg; e.hidden = !msg; };

    f.onsubmit = async e => {
      e.preventDefault();
      mostrarError('');
      if (!f.reportValidity()) return;
      btnG.disabled = true;
      try {
        if (nuevo) {
          await llamarUsuariosAdmin({
            accion: 'crear', nombre: f.elements.nombre.value.trim(), usuario: f.elements.usuario.value.trim().toLowerCase(),
            email: f.elements.email.value.trim(), password: f.elements.password.value,
            telefono: f.elements.telefono.value.trim(), rol, permisos: leerPermisos()
          });
          toast('Usuario creado');
        } else {
          const d = { nombre: f.elements.nombre.value.trim(), usuario: f.elements.usuario.value.trim().toLowerCase(),
            telefono: f.elements.telefono.value.trim() || null, permisos: leerPermisos() };
          if (!yo) { d.rol = rol; d.activo = f.elements.activo.checked; }
          await q(sb.from('perfiles').update(d).eq('id', u.id));
          if (yo) { S.me = { ...S.me, ...d }; }
          toast('Usuario guardado');
        }
        S.cache.tecnicos = null;
        modal.close(); route();
      } catch (err) {
        let msg = err.message || String(err);
        if (/perfiles_usuario_unico|duplicate/i.test(msg)) msg = 'Ya existe ese nombre de usuario';
        else if (/perfiles_usuario_formato/i.test(msg)) msg = 'El usuario solo puede tener letras, números, punto, guion o guion bajo (3 a 30 caracteres)';
        mostrarError('⚠️ ' + msg);
        btnG.disabled = false;
      }
    };

    if ($('#cambiarPass', m)) $('#cambiarPass', m).onclick = () => pedirTexto({
      titulo: '🔑 Cambiar contraseña', texto: `Nueva contraseña para ${u.nombre}.`, etiqueta: 'Nueva contraseña (mín. 8 caracteres)',
      tipo: 'password', min: 8, boton: 'Cambiar contraseña'
    }, async valor => { await llamarUsuariosAdmin({ accion: 'cambiar_password', id: u.id, password: valor }); toast('Contraseña cambiada'); });

    if ($('#cambiarEmail', m)) $('#cambiarEmail', m).onclick = () => pedirTexto({
      titulo: '✉️ Cambiar correo electrónico', texto: `Nuevo correo electrónico de ${u.nombre}. Se usa para recuperar la contraseña.`, etiqueta: 'Correo electrónico',
      tipo: 'email', valor: u.email, boton: 'Cambiar correo'
    }, async valor => { await llamarUsuariosAdmin({ accion: 'cambiar_email', id: u.id, email: valor }); toast('Correo electrónico cambiado'); route(); });

    if ($('#borrarU', m)) $('#borrarU', m).onclick = async () => {
      if (!(await confirmar(`¿Eliminar a ${u.nombre}? No se puede deshacer. Si ya tiene partes o avisos, mejor desactívalo.`))) return;
      try { await llamarUsuariosAdmin({ accion: 'borrar', id: u.id }); toast('Usuario eliminado'); S.cache.tecnicos = null; route(); }
      catch (err) { fail(err); }
    };
  }, { clase: 'modal-gidt modal-usuario' });
}

// Pequeña ventana para pedir un dato (contraseña, email…) y ejecutar una acción con él
function pedirTexto(o, accion) {
  openModal(`<form id="fpt" autocomplete="off" class="gm-mini">
      <h3 class="gm-title">${esc(o.titulo)}</h3><p class="gm-sub">${esc(o.texto)}</p>
      <label class="form-label">${esc(o.etiqueta)}</label>
      <input class="form-input" name="v" type="${o.tipo || 'text'}" ${o.min ? `minlength="${o.min}"` : ''} required value="${esc(o.valor || '')}" autocomplete="${o.tipo === 'password' ? 'new-password' : 'off'}">
      <div class="gm-pie"><button type="button" class="gbtn" data-close>Cancelar</button><button class="gbtn gbtn-primario">${esc(o.boton)}</button></div></form>`, m => {
    const f = $('#fpt', m); f.elements.v.focus();
    f.onsubmit = async e => {
      e.preventDefault();
      const b = $('.gbtn-primario', f); b.disabled = true;
      try { await accion(f.elements.v.value.trim()); modal.close(); }
      catch (err) { fail(err); b.disabled = false; }
    };
  });
}
