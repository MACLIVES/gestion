// ---------------------------------------------------------------
// MACLIVE · js/inicio-panel.js — Pantalla de Inicio: saludo, indicadores, agenda de hoy, partes sin terminar, avisos y preventivos
// ---------------------------------------------------------------
'use strict';

// Día en hora local (AAAA-MM-DD), para comparar con "hoy" sin desfases de UTC
const diaLocal = d => new Date(d).toLocaleDateString('sv');
const MESES_CORTOS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const PRIO_ORDEN = { urgente: 0, alta: 1, normal: 2, baja: 3 };

async function viewPanel(v) {
  const hoy = new Date().toLocaleDateString('sv');
  const en7 = new Date(Date.now() + 7 * 864e5).toLocaleDateString('sv');
  const en30 = new Date(Date.now() + 30 * 864e5).toLocaleDateString('sv');
  const verTodos = tienePermiso('avisos_ver_todos');

  const avQ = sb.from('avisos').select('id,numero,titulo,estado,prioridad,fecha_programada,clientes(nombre),instalaciones(nombre,poblacion),tecnico:perfiles!avisos_tecnico_id_fkey(nombre)')
    .not('estado', 'in', '(resuelto,cerrado,cancelado)').order('creado_en', { ascending: true }).limit(60);
  if (!verTodos) avQ.eq('tecnico_id', S.me.id);
  const revQ = sb.from('revisiones').select('id,fecha_prevista,estado,tecnico_id,contratos(id,referencia,clientes(nombre),instalaciones(nombre,poblacion)),tecnico:perfiles!revisiones_tecnico_id_fkey(nombre)')
    .in('estado', ['pendiente', 'programada']).lte('fecha_prevista', en30).order('fecha_prevista').limit(40);
  if (!tienePermiso('preventivos_gestionar')) revQ.eq('tecnico_id', S.me.id);
  // Partes que el usuario dejó a medias (si falla, la pantalla sigue funcionando)
  const borrQ = q(sb.from('partes').select('id,numero,fecha,clientes(nombre),instalaciones(nombre)')
    .eq('estado', 'borrador').eq('tecnico_id', S.me.id).order('fecha', { ascending: false }).limit(10)).catch(() => []);

  const [avisos, revs, resumen, borradores] = await Promise.all([q(avQ), q(revQ),
    verTodos ? q(sb.from('v_resumen').select('*').single()).catch(() => null) : null, borrQ]);

  avisos.sort((a, b) => PRIO_ORDEN[a.prioridad] - PRIO_ORDEN[b.prioridad]);
  const urgentes = avisos.filter(a => a.prioridad === 'urgente');
  const sinAsignar = avisos.filter(a => !a.tecnico);
  const vencidas = revs.filter(r => r.fecha_prevista < hoy);
  const semana = revs.filter(r => r.fecha_prevista >= hoy && r.fecha_prevista <= en7);
  const despues = revs.filter(r => r.fecha_prevista > en7);

  // Agenda de hoy: avisos programados para hoy + preventivos con fecha de hoy
  const agenda = [
    ...avisos.filter(a => a.fecha_programada && diaLocal(a.fecha_programada) === hoy)
      .map(a => ({ hora: new Date(a.fecha_programada).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' }), a })),
    ...revs.filter(r => r.fecha_prevista === hoy).map(r => ({ hora: '', r }))
  ].sort((x, y) => (x.hora || '99').localeCompare(y.hora || '99'));

  // Indicadores: los de la oficina vienen del resumen; si no, se calculan con lo del usuario
  const k = resumen ? [
    ['🆕', resumen.avisos_nuevos, 'Avisos sin asignar', '#/avisos?estado=nuevo', resumen.avisos_nuevos > 0 ? 'aviso' : ''],
    ['🛠️', resumen.avisos_abiertos, 'Avisos en marcha', '#/avisos', ''],
    ['🚨', resumen.avisos_urgentes, 'Urgentes abiertos', '#/avisos?prioridad=urgente', resumen.avisos_urgentes > 0 ? 'alerta' : ''],
    ['⏰', resumen.revisiones_vencidas, 'Preventivos vencidos', '#/preventivos?f=vencidas', resumen.revisiones_vencidas > 0 ? 'alerta' : ''],
    ['📅', resumen.revisiones_30d, 'Preventivos 30 días', '#/preventivos', ''],
    ['📄', resumen.partes_mes, 'Partes este mes', '#/partes', 'ok']
  ] : [
    ['🛠️', avisos.length, 'Mis avisos abiertos', '#/avisos', ''],
    ['🚨', urgentes.length, 'Urgentes', '#/avisos?prioridad=urgente', urgentes.length ? 'alerta' : ''],
    ['📍', agenda.length, 'Para hoy', '#/avisos', agenda.length ? 'aviso' : ''],
    ['⏰', vencidas.length, 'Preventivos vencidos', '#/preventivos', vencidas.length ? 'alerta' : ''],
    ['📅', revs.length - vencidas.length, 'Preventivos 30 días', '#/preventivos', ''],
    ['📝', borradores.length, 'Partes sin terminar', '#/partes', borradores.length ? 'aviso' : '']
  ];

  // Frase resumen bajo el saludo
  const nUrg = resumen ? resumen.avisos_urgentes : urgentes.length;
  const nVenc = resumen ? resumen.revisiones_vencidas : vencidas.length;
  const partesFrase = [nUrg ? `<b class="ini-rojo">${nUrg} aviso${nUrg > 1 ? 's' : ''} urgente${nUrg > 1 ? 's' : ''}</b>` : '',
    nVenc ? `<b class="ini-rojo">${nVenc} preventivo${nVenc > 1 ? 's' : ''} vencido${nVenc > 1 ? 's' : ''}</b>` : '',
    agenda.length ? `<b>${agenda.length} cosa${agenda.length > 1 ? 's' : ''} para hoy</b>` : ''].filter(Boolean);
  const frase = partesFrase.length ? 'Hay ' + partesFrase.join(partesFrase.length > 2 ? ', ' : ' y ').replace(/, ([^,]*)$/, ' y $1') + '.' : '✅ Todo al día, no hay nada urgente.';

  const h = new Date().getHours();
  const saludo = h < 6 ? 'Buenas noches' : h < 14 ? 'Buenos días' : h < 21 ? 'Buenas tardes' : 'Buenas noches';
  const fechaTxt = new Date().toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' });
  const nombre = (S.me.nombre || '').split(' ')[0];

  v.innerHTML = `
    <div class="cli-hero card ini-hero">
      <div class="cli-avatar">${esc(iniciales(S.me.nombre || '?'))}</div>
      <div class="cli-hero-txt">
        <div class="ini-fecha">${esc(fechaTxt.charAt(0).toUpperCase() + fechaTxt.slice(1))}</div>
        <h1>${saludo}, ${esc(nombre)}</h1>
        <div class="ini-frase">${frase}</div>
      </div>
      <div class="cli-hero-acc">
        ${tienePermiso('avisos_gestionar') ? '<a class="gbtn gbtn-naranja" href="#/avisos?nuevo=1">➕ Aviso</a>' : ''}
        <a class="gbtn gbtn-primario" href="#/parte-editar">📝 Parte</a>
      </div>
    </div>

    <div class="ini-kpis">${k.map(([ico, n, l, href, cls]) => `
      <a class="ini-kpi ${cls}" href="${href}"><span class="ini-kpi-ico">${ico}</span><div><b>${n ?? 0}</b><span>${l}</span></div></a>`).join('')}
    </div>

    <div class="cli-grid${borradores.length ? '' : ' ini-una'}">
      <div class="card usr-card">
        <div class="cli-bloque-t cli-pad">📍 Hoy <span class="usr-num">${agenda.length}</span></div>
        ${agenda.length ? `<div class="ini-lista">${agenda.map(x => x.a ? `
          <a class="ini-fila" href="#/aviso/${x.a.id}"><span class="ini-hora">${x.hora}</span>
            <div class="ini-txt"><b>${esc(x.a.titulo)}</b><span>${esc([x.a.clientes?.nombre, x.a.instalaciones?.nombre].filter(Boolean).join(' · '))}${x.a.tecnico ? ' · 👷 ' + esc(x.a.tecnico.nombre) : ''}</span></div>
            <div class="ini-dcha">${x.a.prioridad !== 'normal' ? badge(x.a.prioridad, PRIORIDADES, 'p-') : ''}</div></a>` : `
          <div class="ini-fila"><span class="ini-hora ini-hora-rev">🔧</span>
            <div class="ini-txt"><b>Preventivo · ${esc(x.r.contratos?.clientes?.nombre || '')}</b><span>${esc(x.r.contratos?.instalaciones?.nombre || '')}${x.r.tecnico ? ' · 👷 ' + esc(x.r.tecnico.nombre) : ''}</span></div>
            <div class="ini-dcha"><a class="gbtn gbtn-mini" href="#/parte-editar?revision=${x.r.id}">Hacer parte</a></div></div>`).join('')}</div>`
          : '<div class="cli-vacio">Nada programado para hoy</div>'}
      </div>
      ${borradores.length ? `<div class="card usr-card">
        <div class="cli-bloque-t cli-pad">📝 Partes sin terminar <span class="usr-num">${borradores.length}</span></div>
        <div class="ini-lista">${borradores.map(p => `
          <a class="ini-fila" href="#/parte-editar/${p.id}"><span class="ini-hora ini-hora-rev">📝</span>
            <div class="ini-txt"><b>${esc(p.numero || 'Parte')}</b><span>${esc([p.clientes?.nombre, p.instalaciones?.nombre].filter(Boolean).join(' · '))} · ${fDate(p.fecha)}</span></div>
            <div class="ini-dcha"><span class="gbtn gbtn-mini">Continuar</span></div></a>`).join('')}</div>
      </div>` : ''}
    </div>

    <div class="cli-grid">
      <div class="card usr-card" id="bAv">
        <div class="cli-bloque-t cli-pad">⚠️ ${verTodos ? 'Avisos abiertos' : 'Mis avisos'} <span class="usr-num">${avisos.length}</span>
          <a class="ini-ver" href="#/avisos">Ver todos ›</a></div>
        ${avisos.length ? `<div class="ini-chips">
          <button type="button" class="ini-chip activo" data-f="">Todos <span class="usr-num">${avisos.length}</span></button>
          <button type="button" class="ini-chip" data-f="urgente">🚨 Urgentes <span class="usr-num">${urgentes.length}</span></button>
          ${verTodos ? `<button type="button" class="ini-chip" data-f="sin">Sin asignar <span class="usr-num">${sinAsignar.length}</span></button>` : ''}
        </div>
        <div class="ini-lista" id="avLista"></div>` : '<div class="cli-vacio">No hay avisos abiertos 👍</div>'}
      </div>
      <div class="card usr-card">
        <div class="cli-bloque-t cli-pad">🔧 ${tienePermiso('preventivos_gestionar') ? 'Preventivos próximos' : 'Mis preventivos'} <span class="usr-num">${revs.length}</span>
          <a class="ini-ver" href="#/preventivos">Ver todos ›</a></div>
        ${revs.length ? `<div class="ini-lista">
          ${[['Vencidos', vencidas, 'rojo'], ['Próximos 7 días', semana, ''], ['Más adelante', despues, '']].filter(g => g[1].length).map(([t, lista, cls]) => `
            <div class="ini-grupo ${cls}">${t} <span class="usr-num">${lista.length}</span></div>
            ${lista.slice(0, 8).map(r => revFila(r, hoy)).join('')}`).join('')}
        </div>` : '<div class="cli-vacio">Nada en los próximos 30 días</div>'}
      </div>
    </div>`;

  // Filtro rápido de avisos (sin recargar)
  const pintarAvisos = f => {
    const lista = f === 'urgente' ? urgentes : f === 'sin' ? sinAsignar : avisos;
    $('#avLista').innerHTML = lista.length ? lista.slice(0, 15).map(avisoFila).join('')
      + (lista.length > 15 ? `<a class="ini-mas" href="#/avisos">Ver los ${lista.length} avisos ›</a>` : '')
      : '<div class="cli-vacio">Ninguno 👍</div>';
  };
  if ($('#avLista')) {
    pintarAvisos('');
    $$('#bAv .ini-chip').forEach(b => b.onclick = () => {
      $$('#bAv .ini-chip').forEach(x => x.classList.toggle('activo', x === b));
      pintarAvisos(b.dataset.f);
    });
  }
}

// Fila de aviso en Inicio: franja de color según prioridad
function avisoFila(a) {
  const prog = a.fecha_programada ? fDateTime(a.fecha_programada) : '';
  return `<a class="ini-fila prio-${a.prioridad}" href="#/aviso/${a.id}">
    <div class="ini-txt"><b>${esc(a.titulo)}</b>
      <span>${esc(a.numero)} · ${esc([a.clientes?.nombre, a.instalaciones?.nombre].filter(Boolean).join(' · '))}</span>
      <span>${a.tecnico ? '👷 ' + esc(a.tecnico.nombre) : '<i class="ini-sin">Sin asignar</i>'}${prog ? ' · 📅 ' + prog : ''}</span></div>
    <div class="ini-dcha">${a.prioridad !== 'normal' ? badge(a.prioridad, PRIORIDADES, 'p-') : ''}${badge(a.estado, ESTADOS_AVISO)}</div></a>`;
}

// Fila de preventivo en Inicio: cuadradito con día y mes
function revFila(r, hoy) {
  const c = r.contratos || {};
  const venc = r.fecha_prevista < hoy;
  const [, m, d] = r.fecha_prevista.split('-');
  return `<div class="ini-fila">
    <span class="ini-dia${venc ? ' venc' : r.fecha_prevista === hoy ? ' hoy' : ''}"><b>${+d}</b>${MESES_CORTOS[+m - 1]}</span>
    <div class="ini-txt"><b>${esc(c.clientes?.nombre || '')}</b>
      <span>${esc([c.instalaciones?.nombre, c.referencia].filter(Boolean).join(' · '))}</span>
      <span>${r.tecnico ? '👷 ' + esc(r.tecnico.nombre) : '<i class="ini-sin">Sin asignar</i>'}</span></div>
    <div class="ini-dcha"><a class="gbtn gbtn-mini" href="#/parte-editar?revision=${r.id}">Hacer parte</a></div></div>`;
}

function avisoItem(a) {
  return `<a class="item" href="#/aviso/${a.id}"><div class="main">
      <div class="t">${esc(a.titulo)}</div>
      <div class="s">${esc(a.numero)} · ${esc(a.clientes?.nombre)}${a.instalaciones ? ' · ' + esc(a.instalaciones.nombre) : ''}</div>
      <div class="s">${a.tecnico ? '👷 ' + esc(a.tecnico.nombre) : '<i>Sin asignar</i>'}${a.fecha_programada ? ' · 📅 ' + fDateTime(a.fecha_programada) : ''}</div>
    </div><div class="r">${badge(a.prioridad, PRIORIDADES, 'p-')}${badge(a.estado, ESTADOS_AVISO)}</div></a>`;
}
function revItem(r, hoy = today()) {
  const venc = r.fecha_prevista < hoy && ['pendiente', 'programada'].includes(r.estado);
  const c = r.contratos || {};
  return `<div class="item"><div class="main">
      <div class="t">${esc(c.clientes?.nombre)}${c.instalaciones ? ' · ' + esc(c.instalaciones.nombre) : ''}</div>
      <div class="s">📅 ${fDate(r.fecha_prevista)} · ${r.tecnico ? '👷 ' + esc(r.tecnico.nombre) : '<i>Sin asignar</i>'}${c.referencia ? ' · ' + esc(c.referencia) : ''}</div>
    </div><div class="r">${venc ? '<span class="badge b-vencida">Vencida</span>' : badge(r.estado, ESTADOS_REV)}
      ${['pendiente', 'programada'].includes(r.estado) ? `<a class="btn btn-sm btn-ice" href="#/parte-editar?revision=${r.id}">Hacer parte</a>` : ''}</div></div>`;
}
