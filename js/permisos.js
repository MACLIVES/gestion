// ---------------------------------------------------------------
// MACLIVE · js/permisos.js — Rol y permisos de la sesión (esAdmin, tienePermiso)
//
//   admin   → acceso completo a todo.
//   oficina / tecnico → solo lo que tengan marcado en su ficha de usuario
//   (Usuarios → Editar). Ver CATALOGO_PERMISOS en js/config.js.
//
// A diferencia de GIDT, aquí esto NO es solo una ayuda de interfaz: la base
// de datos comprueba los mismos permisos (RLS, función private.tiene_permiso),
// así que aunque alguien se saltara la interfaz no podría hacer nada más.
// ---------------------------------------------------------------
'use strict';

function esAdmin() { return !!(S.me && S.me.activo && S.me.rol === 'admin'); }

// tienePermiso('clientes_gestionar') → true para admin siempre; para el resto,
// solo si lo tiene marcado.
function tienePermiso(clave) {
  if (!S.me || !S.me.activo) return false;
  if (esAdmin()) return true;
  return !!(S.me.permisos && S.me.permisos[clave]);
}
