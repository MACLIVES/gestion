// ---------------------------------------------------------------
// MACLIVE · js/config.js — Datos de la empresa, estado de la sesión y catálogos (estados, prioridades, tipos…)
// ---------------------------------------------------------------
'use strict';

// Datos de MACLIVE que salen en la cabecera del parte impreso.
const EMP = {
  nombre: 'MACLIVE',
  subtitulo: 'Climatización y mantenimiento',
  cif: '',
  direccion: 'Málaga',
  telefono: '',
  email: ''
};

// Versión de la app: la ÚNICA fuente del número es version.json (aquí no hay
// que escribirlo). Al arrancar, js/actualizaciones.js lo lee y lo deja en esta
// variable; se muestra en el login y en la cabecera.
let APP_VERSION_ACTUAL = null;

// Estado de la sesión: usuario de Supabase Auth, su perfil (rol) y cachés.
const S = { session: null, me: null, cache: {} };
const ESTADOS_AVISO = {
  nuevo: 'Nuevo', asignado: 'Asignado', en_curso: 'En curso', pendiente_material: 'Pend. material',
  resuelto: 'Resuelto', cerrado: 'Cerrado', cancelado: 'Cancelado'
};
const ESTADOS_PARTE = { borrador: 'Borrador', firmado: 'Firmado', validado: 'Validado', facturado: 'Facturado' };
const ESTADOS_REV = { pendiente: 'Pendiente', programada: 'Programada', realizada: 'Realizada', cancelada: 'Cancelada' };
const PRIORIDADES = { baja: 'Baja', normal: 'Normal', alta: 'Alta', urgente: 'Urgente' };
const TIPOS_AVISO = { averia: 'Avería', instalacion: 'Instalación', revision: 'Revisión', presupuesto: 'Presupuesto', otro: 'Otro' };
const TIPOS_PARTE = { correctivo: 'Correctivo / avería', preventivo: 'Preventivo', instalacion: 'Instalación', otro: 'Otro' };
const TIPOS_CLIENTE = { empresa: 'Empresa', particular: 'Particular', comunidad: 'Comunidad', administracion: 'Administración' };
const TIPOS_EQUIPO = ['split', 'multisplit', 'cassette', 'conductos', 'suelo-techo', 'VRV/VRF', 'enfriadora', 'bomba de calor', 'fancoil', 'rooftop', 'aerotermia', 'recuperador', 'cámara frigorífica', 'otro'];
const REFRIGERANTES = ['R32', 'R410A', 'R407C', 'R134a', 'R290', 'R454B', 'R744 (CO2)', 'R22', 'otro'];
const ROLES = { admin: 'Administrador', oficina: 'Oficina', tecnico: 'Técnico' };

// Permisos finos de cada usuario (columna perfiles.permisos). El administrador
// los tiene todos siempre; oficina y técnico, solo los que tengan marcados.
// La base de datos (RLS) comprueba estas mismas claves: no es solo interfaz.
const CATALOGO_PERMISOS = [
  { grupo: 'Avisos', permisos: [
    ['avisos_ver_todos', 'Ver todos los avisos', 'Si no, solo ve los que tiene asignados'],
    ['avisos_gestionar', 'Crear, editar y asignar avisos', 'Dar de alta avisos, cambiar prioridad y asignar técnico'] ] },
  { grupo: 'Partes de trabajo', permisos: [
    ['partes_ver_todos', 'Ver todos los partes', 'Si no, solo ve los suyos'],
    ['partes_validar', 'Validar y facturar partes', 'Editar partes de otros, validarlos y marcarlos como facturados'] ] },
  { grupo: 'Mantenimiento preventivo', permisos: [
    ['preventivos_gestionar', 'Gestionar preventivos', 'Crear contratos, generar revisiones y asignar técnicos'],
    ['ver_importes', 'Ver importes de los contratos', 'Importe anual de cada contrato'] ] },
  { grupo: 'Clientes', permisos: [
    ['clientes_gestionar', 'Gestionar clientes', 'Crear y editar clientes, instalaciones y equipos'] ] },
  { grupo: 'Administración', permisos: [
    ['usuarios', 'Gestionar usuarios', 'Crear y editar usuarios (solo un administrador puede dar este permiso)'],
    ['borrar', 'Borrar', 'Eliminar clientes, instalaciones, equipos, avisos, partes y usuarios'] ] }
];
const CLAVES_PERMISOS = CATALOGO_PERMISOS.flatMap(g => g.permisos.map(p => p[0]));

// Casillas que se marcan solas al elegir un rol (luego se pueden cambiar)
const PERMISOS_POR_ROL = {
  admin: {},
  oficina: { avisos_ver_todos: true, avisos_gestionar: true, partes_ver_todos: true, partes_validar: true,
             preventivos_gestionar: true, ver_importes: true, clientes_gestionar: true },
  tecnico: {}
};
