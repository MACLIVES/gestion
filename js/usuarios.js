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

function usuarioForm(u = null) {
  const nuevo = !u;
  const yo = !nuevo && u.id === S.me.id;
  const tocaAdmin = !nuevo && u.rol === 'admin' && !esAdmin();   // un no-admin no puede tocar admins
  u = u || { rol: 'tecnico', activo: true, permisos: {} };
  const rolesDisponibles = esAdmin() ? ROLES : { oficina: ROLES.oficina, tecnico: ROLES.tecnico };

  const casillas = CATALOGO_PERMISOS.map(g => `
    <div class="perm-grupo"><div class="perm-grupo-t">${esc(g.grupo)}</div>
      ${g.permisos.map(([k, t, d]) => `<label class="perm-check">
        <input type="checkbox" name="perm_${k}" ${u.permisos && u.permisos[k] ? 'checked' : ''} ${k === 'usuarios' && !esAdmin() ? 'disabled' : ''}>
        <span><b>${esc(t)}</b><small>${esc(d)}</small></span></label>`).join('')}
    </div>`).join('');

  openModal(`<h2>${nuevo ? 'Nuevo usuario' : 'Editar usuario'}</h2>
    ${tocaAdmin ? '<div class="notice">Este usuario es administrador: solo otro administrador puede modificarlo.</div>' : ''}
    <form id="fu" autocomplete="off">
      <div class="field"><label>Nombre *</label><input name="nombre" required value="${esc(u.nombre)}" ${tocaAdmin ? 'disabled' : ''}></div>
      <div class="field"><label>Usuario * <span class="muted">(para entrar en la app)</span></label>
        <input name="usuario" required minlength="3" maxlength="30" pattern="[a-zA-Z0-9._\-]{3,30}" value="${esc(u.usuario)}" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="Ej.: juan.perez" ${tocaAdmin ? 'disabled' : ''}>
        <div class="small muted" style="margin-top:4px">Letras, números, punto, guion o guion bajo. Sin espacios ni tildes.</div></div>
      ${nuevo
        ? `<div class="field"><label>Correo electrónico * <span class="muted">(para recuperar la contraseña)</span></label><input name="email" type="email" required autocomplete="off"></div>
           <div class="field"><label>Contraseña * <span class="muted">(mín. 8 caracteres)</span></label>
             <div class="pass-wrap"><input name="password" type="password" minlength="8" required autocomplete="new-password"><button type="button" class="btn-ghost btn-sm" id="verPass">Ver</button></div></div>`
        : `<div class="field"><label>Correo electrónico</label><div class="row" style="flex-wrap:nowrap"><input value="${esc(u.email)}" disabled style="flex:1">
             ${tocaAdmin ? '' : '<button type="button" class="btn-ghost btn-sm" id="cambiarEmail">Cambiar</button>'}</div></div>`}
      <div class="field"><label>Teléfono</label><input name="telefono" type="tel" value="${esc(u.telefono)}" ${tocaAdmin ? 'disabled' : ''}></div>

      <div class="field"><label>Rol</label>
        <div class="seg" id="segRol">${Object.entries(rolesDisponibles).map(([k, l]) =>
          `<button type="button" data-rol="${k}" class="${u.rol === k ? 'on' : ''}" ${yo || tocaAdmin ? 'disabled' : ''}>${l}</button>`).join('')}</div>
        ${yo ? '<div class="small muted" style="margin-top:4px">No puedes cambiar tu propio rol ni desactivarte.</div>' : ''}</div>
      ${nuevo ? '' : `<label class="check"><input type="checkbox" name="activo" ${u.activo ? 'checked' : ''} ${yo || tocaAdmin ? 'disabled' : ''}>Usuario activo (puede entrar en la app)</label>`}

      <div class="field" id="permsBox">
        <label>Permisos</label>
        <div class="notice small" id="permsAdmin">El administrador tiene acceso completo a todo.</div>
        <div id="permsList" class="${tocaAdmin ? 'deshabilitado' : ''}">${casillas}</div>
      </div>

      <div class="actions">
        ${!nuevo && !tocaAdmin ? '<button type="button" class="btn-ghost" id="cambiarPass">Contraseña</button>' : ''}
        ${!nuevo && !yo && !tocaAdmin && tienePermiso('borrar') ? '<button type="button" class="btn-danger" id="borrarU">Eliminar</button>' : ''}
        <button type="button" class="btn-ghost" data-close>Cancelar</button>
        ${tocaAdmin ? '' : `<button>${nuevo ? 'Crear usuario' : 'Guardar'}</button>`}
      </div>
    </form>`, m => {
    const f = $('#fu', m);
    let rol = u.rol;
    const pintarRol = () => {
      $$('#segRol button', m).forEach(b => b.classList.toggle('on', b.dataset.rol === rol));
      $('#permsAdmin', m).style.display = rol === 'admin' ? '' : 'none';
      $('#permsList', m).style.display = rol === 'admin' ? 'none' : '';
    };
    pintarRol();
    $$('#segRol button', m).forEach(b => b.onclick = () => {
      if (b.dataset.rol === rol) return;
      rol = b.dataset.rol;
      // Al cambiar de rol se marcan las casillas por defecto de ese rol
      const pre = PERMISOS_POR_ROL[rol] || {};
      CLAVES_PERMISOS.forEach(k => { const cb = f.elements['perm_' + k]; if (cb && !cb.disabled) cb.checked = !!pre[k]; });
      pintarRol();
    });
    if ($('#verPass', m)) $('#verPass', m).onclick = e => {
      const p = f.elements.password; p.type = p.type === 'password' ? 'text' : 'password';
      e.target.textContent = p.type === 'password' ? 'Ver' : 'Ocultar';
    };

    const leerPermisos = () => {
      if (rol === 'admin') return {};
      const out = {};
      CLAVES_PERMISOS.forEach(k => { if (f.elements['perm_' + k]?.checked) out[k] = true; });
      // Un no-admin conserva el permiso "usuarios" tal como estaba (no puede darlo ni quitarlo)
      if (!esAdmin()) { if (u.permisos && u.permisos.usuarios) out.usuarios = true; else delete out.usuarios; }
      return out;
    };

    f.onsubmit = async e => {
      e.preventDefault();
      if (!f.reportValidity()) return;
      const btn = $('.actions button:not([type])', f); btn.disabled = true;
      try {
        if (nuevo) {
          await llamarUsuariosAdmin({
            accion: 'crear', nombre: f.elements.nombre.value.trim(), usuario: f.elements.usuario.value.trim().toLowerCase(), email: f.elements.email.value.trim(),
            password: f.elements.password.value, telefono: f.elements.telefono.value.trim(), rol, permisos: leerPermisos()
          });
          toast('Usuario creado');
        } else {
          const d = { nombre: f.elements.nombre.value.trim(), usuario: f.elements.usuario.value.trim().toLowerCase(), telefono: f.elements.telefono.value.trim() || null, permisos: leerPermisos() };
          if (!yo) { d.rol = rol; d.activo = f.elements.activo.checked; }
          await q(sb.from('perfiles').update(d).eq('id', u.id));
          if (yo) { S.me = { ...S.me, ...d }; }
          toast('Usuario guardado');
        }
        S.cache.tecnicos = null;
        modal.close(); route();
      } catch (err) {
        if (/perfiles_usuario_unico|duplicate/i.test(err.message)) err = new Error('Ya existe ese nombre de usuario');
        else if (/perfiles_usuario_formato/i.test(err.message)) err = new Error('El usuario solo puede tener letras, números, punto, guion o guion bajo (3 a 30 caracteres)');
        fail(err); btn.disabled = false;
      }
    };

    if ($('#cambiarPass', m)) $('#cambiarPass', m).onclick = () => pedirTexto({
      titulo: 'Cambiar contraseña', texto: `Nueva contraseña para ${u.nombre}.`, etiqueta: 'Nueva contraseña (mín. 8 caracteres)',
      tipo: 'password', min: 8, boton: 'Cambiar contraseña'
    }, async valor => { await llamarUsuariosAdmin({ accion: 'cambiar_password', id: u.id, password: valor }); toast('Contraseña cambiada'); });

    if ($('#cambiarEmail', m)) $('#cambiarEmail', m).onclick = () => pedirTexto({
      titulo: 'Cambiar correo electrónico', texto: `Nuevo correo electrónico de ${u.nombre}. Se usa para recuperar la contraseña.`, etiqueta: 'Correo electrónico',
      tipo: 'email', valor: u.email, boton: 'Cambiar correo'
    }, async valor => { await llamarUsuariosAdmin({ accion: 'cambiar_email', id: u.id, email: valor }); toast('Correo electrónico cambiado'); route(); });

    if ($('#borrarU', m)) $('#borrarU', m).onclick = async () => {
      if (!(await confirmar(`¿Eliminar a ${u.nombre}? No se puede deshacer. Si ya tiene partes o avisos, mejor desactívalo.`))) return;
      try { await llamarUsuariosAdmin({ accion: 'borrar', id: u.id }); toast('Usuario eliminado'); S.cache.tecnicos = null; route(); }
      catch (err) { fail(err); }
    };
  });
}

// Pequeña ventana para pedir un dato (contraseña, email…) y ejecutar una acción con él
function pedirTexto(o, accion) {
  openModal(`<h2>${esc(o.titulo)}</h2><p class="muted">${esc(o.texto)}</p>
    <form id="fpt" autocomplete="off"><div class="field"><label>${esc(o.etiqueta)}</label>
      <input name="v" type="${o.tipo || 'text'}" ${o.min ? `minlength="${o.min}"` : ''} required value="${esc(o.valor || '')}" autocomplete="${o.tipo === 'password' ? 'new-password' : 'off'}"></div>
      <div class="actions"><button type="button" class="btn-ghost" data-close>Cancelar</button><button>${esc(o.boton)}</button></div></form>`, m => {
    const f = $('#fpt', m); f.elements.v.focus();
    f.onsubmit = async e => {
      e.preventDefault();
      const b = $('button:not([type])', f); b.disabled = true;
      try { await accion(f.elements.v.value.trim()); modal.close(); }
      catch (err) { fail(err); b.disabled = false; }
    };
  });
}
