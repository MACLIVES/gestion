// ---------------------------------------------------------------
// MACLIVE · js/clientes.js — Clientes, instalaciones y equipos
// ---------------------------------------------------------------
'use strict';

// Filtros del listado (se recuerdan mientras la app está abierta)
const FILTRO_CLI = { texto: '', tipo: '', estado: 'activos' };

async function viewClientes(v) {
  const rows = await q(sb.from('clientes')
    .select('*,instalaciones(id,equipos(id,activo)),contratos(id,activo),avisos(id,estado)').order('nombre'));
  rows.forEach(c => {
    c._inst = (c.instalaciones || []).length;
    c._eq = (c.instalaciones || []).reduce((s, i) => s + (i.equipos || []).filter(e => e.activo !== false).length, 0);
    c._contrato = (c.contratos || []).some(k => k.activo);
    c._abiertos = (c.avisos || []).filter(a => !['resuelto', 'cerrado', 'cancelado'].includes(a.estado)).length;
  });
  const n = { todos: rows.length, activos: rows.filter(r => r.activo).length };
  n.inactivos = n.todos - n.activos;
  const puede = tienePermiso('clientes_gestionar');

  v.innerHTML = `<div class="page-head usr-head">
      <div><h1>🏢 Clientes</h1><p class="muted small" style="margin:2px 0 0">Clientes, sus instalaciones y los equipos de cada una.</p></div>
      <div class="row" style="flex-wrap:nowrap">
        <button class="gbtn usr-recargar" id="recargarC" title="Recargar" aria-label="Recargar">🔄</button>
        <button class="gbtn" id="excelC" title="Exportar todos los clientes a Excel">📥 <span class="txt-ocultable">Exportar </span>Excel</button>
        ${puede ? '<button class="gbtn gbtn-primario" id="nuevo">➕ Nuevo cliente</button>' : ''}
      </div>
    </div>
    <div class="card usr-card">
      <div class="usr-filtros">
        <div class="usr-buscar"><span aria-hidden="true">🔍</span>
          <input class="form-input" id="fCliTxt" type="search" placeholder="Buscar por nombre, CIF, teléfono, población o contacto" value="${esc(FILTRO_CLI.texto)}"></div>
        <select class="form-input usr-sel" id="fCliTipo"><option value="">Todos los tipos</option>${opts(TIPOS_CLIENTE, FILTRO_CLI.tipo)}</select>
        <div class="toggle-seg usr-estado" id="fCliEstado">
          ${[['activos', 'Activos', n.activos], ['inactivos', 'Inactivos', n.inactivos], ['todos', 'Todos', n.todos]].map(([k, l, c]) =>
            `<button type="button" class="toggle-seg-btn${FILTRO_CLI.estado === k ? ' activo' : ''}" data-e="${k}">${l} <span class="usr-num">${c}</span></button>`).join('')}
        </div>
      </div>
      <div class="usr-tabla-wrap">
        <table class="tabla-usuarios tabla-clientes">
          <thead><tr><th>Cliente</th><th>Tipo</th><th class="cli-col-pob">Población</th><th class="cli-col-tel">Teléfono</th><th class="cli-col-cont">Contacto</th>
            <th class="num" title="Instalaciones">Instal.</th><th class="num">Equipos</th><th>Contrato</th><th class="num" title="Avisos abiertos">Avisos</th></tr></thead>
          <tbody id="cliBody"></tbody>
        </table>
      </div>
      <div class="usr-pie" id="cliPie"></div>
    </div>`;

  function pintar() {
    const t = sinTildes(FILTRO_CLI.texto.trim());
    const lista = rows.filter(c =>
      (!FILTRO_CLI.tipo || c.tipo === FILTRO_CLI.tipo) &&
      (FILTRO_CLI.estado === 'todos' || (FILTRO_CLI.estado === 'activos' ? c.activo : !c.activo)) &&
      (!t || sinTildes([c.nombre, c.cif, c.telefono, c.poblacion, c.contacto, c.email].join(' ')).includes(t)));
    $('#cliBody').innerHTML = lista.length ? lista.map(c => `
      <tr class="fila-click ${c.activo ? '' : 'usr-inactivo'}" data-cli="${c.id}">
        <td data-label="Nombre"><b>${esc(c.nombre)}</b>${c.cif ? `<div class="usr-tel">${esc(c.cif)}</div>` : ''}</td>
        <td><span class="badge-tipo t-${c.tipo}">${esc(TIPOS_CLIENTE[c.tipo] || c.tipo)}</span></td>
        <td class="cli-col-pob usr-perm">${esc(c.poblacion || '—')}</td>
        <td class="cli-col-tel usr-perm">${esc(c.telefono || '—')}</td>
        <td class="cli-col-cont usr-perm">${esc(c.contacto || '—')}</td>
        <td class="num">${c._inst}</td>
        <td class="num">${c._eq}</td>
        <td>${c._contrato ? '<span class="badge-estado activo"><i></i>Sí</span>' : '<span class="muted small">—</span>'}</td>
        <td class="num">${c._abiertos ? `<span class="cli-abiertos">${c._abiertos}</span>` : '<span class="muted">0</span>'}</td>
        <td class="cli-movil"><span>${esc([TIPOS_CLIENTE[c.tipo], c.poblacion].filter(Boolean).join(' · '))}</span>
          <span class="muted">🏠 ${c._inst} · ❄️ ${c._eq}${c._contrato ? ' · 📅 Contrato' : ''}${c._abiertos ? ` · <b class="cli-abiertos-txt">${c._abiertos} aviso${c._abiertos > 1 ? 's' : ''}</b>` : ''}</span></td>
      </tr>`).join('') : `<tr><td colspan="9" class="usr-vacio">No hay clientes con estos filtros.</td></tr>`;
    $('#cliPie').textContent = lista.length === rows.length ? `${rows.length} cliente${rows.length === 1 ? '' : 's'}` : `${lista.length} de ${rows.length} clientes`;
    $$('#cliBody [data-cli]').forEach(tr => tr.onclick = () => { location.hash = '#/cliente/' + tr.dataset.cli; });
  }

  let tmr;
  $('#fCliTxt').oninput = e => { clearTimeout(tmr); tmr = setTimeout(() => { FILTRO_CLI.texto = e.target.value; pintar(); }, 150); };
  $('#fCliTipo').onchange = e => { FILTRO_CLI.tipo = e.target.value; pintar(); };
  $$('#fCliEstado .toggle-seg-btn').forEach(b => b.onclick = () => {
    FILTRO_CLI.estado = b.dataset.e;
    $$('#fCliEstado .toggle-seg-btn').forEach(x => x.classList.toggle('activo', x === b));
    pintar();
  });
  $('#recargarC').onclick = () => { S.cache.clientes = null; route(); };
  $('#excelC').onclick = e => exportarClientesExcel(e.currentTarget);
  if ($('#nuevo')) $('#nuevo').onclick = () => clienteForm({}, c => { S.cache.clientes = null; location.hash = '#/cliente/' + c.id; });
  pintar();
}

// ---------------------------------------------------------------
// Exportar a Excel todos los clientes (con sus instalaciones y equipos)
// Usa la misma librería que GIDT (ExcelJS), que se carga solo al exportar.
// ---------------------------------------------------------------
function cargarExcelJS() {
  if (window.ExcelJS) return Promise.resolve();
  return new Promise((res, rej) => {
    const s = document.createElement('script');
    s.src = 'https://cdn.jsdelivr.net/npm/exceljs@4.4.0/dist/exceljs.min.js';
    s.onload = () => res(); s.onerror = () => rej(new Error('No se pudo cargar la librería de Excel. Revisa la conexión.'));
    document.head.appendChild(s);
  });
}

async function exportarClientesExcel(btn) {
  const txt = btn.innerHTML; btn.disabled = true; btn.innerHTML = '⏳ Preparando…';
  try {
    const [, clientes, inst, equipos, contratos] = await Promise.all([
      cargarExcelJS(),
      q(sb.from('clientes').select('*').order('nombre')),
      q(sb.from('instalaciones').select('*').order('nombre')),
      q(sb.from('equipos').select('*')),
      q(sb.from('contratos').select('cliente_id,referencia,periodicidad_meses,fecha_inicio,fecha_fin,activo'))
    ]);
    const cliPorId = Object.fromEntries(clientes.map(c => [c.id, c]));
    const instPorId = Object.fromEntries(inst.map(i => [i.id, i]));
    const eqPorInst = {}; equipos.forEach(e => (eqPorInst[e.instalacion_id] = eqPorInst[e.instalacion_id] || []).push(e));
    const fecha = d => d ? new Date(d.length <= 10 ? d + 'T12:00:00' : d) : null;

    const wb = new window.ExcelJS.Workbook();
    wb.creator = 'MACLIVE'; wb.created = new Date();
    const estilo = (hoja, ultimaCol) => {
      const cab = hoja.getRow(1);
      cab.font = { bold: true, color: { argb: 'FFFFFFFF' } };
      cab.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0B3A5B' } };
      cab.alignment = { vertical: 'middle' }; cab.height = 22;
      hoja.views = [{ state: 'frozen', ySplit: 1 }];
      hoja.autoFilter = { from: 'A1', to: ultimaCol + '1' };
    };

    const h1 = wb.addWorksheet('Clientes');
    h1.columns = [
      { header: 'Cliente', key: 'nombre', width: 34 }, { header: 'CIF / NIF', key: 'cif', width: 14 },
      { header: 'Tipo', key: 'tipo', width: 14 }, { header: 'Teléfono', key: 'telefono', width: 14 },
      { header: 'Correo electrónico', key: 'email', width: 28 }, { header: 'Contacto', key: 'contacto', width: 22 },
      { header: 'Dirección', key: 'direccion', width: 34 }, { header: 'Población', key: 'poblacion', width: 16 },
      { header: 'CP', key: 'cp', width: 8 }, { header: 'Instalaciones', key: 'ninst', width: 13 },
      { header: 'Equipos', key: 'neq', width: 10 }, { header: 'Contrato activo', key: 'contrato', width: 15 },
      { header: 'Estado', key: 'estado', width: 11 }, { header: 'Alta', key: 'alta', width: 12, style: { numFmt: 'dd/mm/yyyy' } },
      { header: 'Notas', key: 'notas', width: 40 }
    ];
    clientes.forEach(c => {
      const susInst = inst.filter(i => i.cliente_id === c.id);
      h1.addRow({
        nombre: c.nombre, cif: c.cif || '', tipo: TIPOS_CLIENTE[c.tipo] || c.tipo, telefono: c.telefono || '', email: c.email || '',
        contacto: c.contacto || '', direccion: c.direccion || '', poblacion: c.poblacion || '', cp: c.cp || '',
        ninst: susInst.length, neq: susInst.reduce((s, i) => s + (eqPorInst[i.id] || []).length, 0),
        contrato: contratos.some(k => k.cliente_id === c.id && k.activo) ? 'Sí' : 'No',
        estado: c.activo ? 'Activo' : 'Inactivo', alta: fecha(c.creado_en), notas: c.notas || ''
      });
    });
    estilo(h1, 'O');

    const h2 = wb.addWorksheet('Instalaciones');
    h2.columns = [
      { header: 'Cliente', key: 'cliente', width: 34 }, { header: 'Instalación', key: 'nombre', width: 28 },
      { header: 'Dirección', key: 'direccion', width: 34 }, { header: 'Población', key: 'poblacion', width: 16 },
      { header: 'CP', key: 'cp', width: 8 }, { header: 'Provincia', key: 'provincia', width: 14 }, { header: 'Contacto', key: 'contacto', width: 22 },
      { header: 'Teléfono', key: 'telefono', width: 14 }, { header: 'Equipos', key: 'neq', width: 10 },
      { header: 'Acceso / observaciones', key: 'acceso', width: 40 }
    ];
    inst.slice().sort((a, b) => (cliPorId[a.cliente_id]?.nombre || '').localeCompare(cliPorId[b.cliente_id]?.nombre || '') || a.nombre.localeCompare(b.nombre))
      .forEach(i => h2.addRow({
        cliente: cliPorId[i.cliente_id]?.nombre || '', nombre: i.nombre, direccion: i.direccion || '', poblacion: i.poblacion || '',
        cp: i.cp || '', provincia: i.provincia || '', contacto: i.contacto || '', telefono: i.telefono || '', neq: (eqPorInst[i.id] || []).length, acceso: i.acceso || ''
      }));
    estilo(h2, 'J');

    const h3 = wb.addWorksheet('Equipos');
    h3.columns = [
      { header: 'Cliente', key: 'cliente', width: 30 }, { header: 'Instalación', key: 'inst', width: 24 },
      { header: 'Tipo', key: 'tipo', width: 14 }, { header: 'Marca', key: 'marca', width: 16 }, { header: 'Modelo', key: 'modelo', width: 18 },
      { header: 'Nº de serie', key: 'serie', width: 18 }, { header: 'Situado en', key: 'ubicacion', width: 20 },
      { header: 'Potencia (kW)', key: 'kw', width: 13 }, { header: 'Refrigerante', key: 'gas', width: 13 }, { header: 'Carga (kg)', key: 'kg', width: 11 },
      { header: 'Instalado', key: 'fi', width: 12, style: { numFmt: 'dd/mm/yyyy' } }, { header: 'Garantía hasta', key: 'gar', width: 14, style: { numFmt: 'dd/mm/yyyy' } },
      { header: 'Notas', key: 'notas', width: 30 }
    ];
    equipos.map(e => ({ e, i: instPorId[e.instalacion_id] })).filter(x => x.i)
      .sort((a, b) => (cliPorId[a.i.cliente_id]?.nombre || '').localeCompare(cliPorId[b.i.cliente_id]?.nombre || '') || a.i.nombre.localeCompare(b.i.nombre))
      .forEach(({ e, i }) => h3.addRow({
        cliente: cliPorId[i.cliente_id]?.nombre || '', inst: i.nombre, tipo: e.tipo, marca: e.marca || '', modelo: e.modelo || '',
        serie: e.num_serie || '', ubicacion: e.ubicacion || '', kw: e.potencia_kw != null ? Number(e.potencia_kw) : '',
        gas: e.refrigerante || '', kg: e.carga_kg != null ? Number(e.carga_kg) : '', fi: fecha(e.fecha_instalacion), gar: fecha(e.garantia_hasta), notas: e.notas || ''
      }));
    estilo(h3, 'M');

    const buf = await wb.xlsx.writeBuffer();
    const blob = new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = `clientes-maclive-${today()}.xlsx`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    toast(`Excel descargado · ${clientes.length} clientes`);
  } catch (e) { fail(e); }
  finally { btn.disabled = false; btn.innerHTML = txt; }
}

function clienteForm(c = {}, onSaved) {
  openModal(`<h2>${c.id ? 'Editar cliente' : 'Nuevo cliente'}</h2>
    <form id="fcl">
      <div class="field"><label>Nombre / razón social *</label><input name="nombre" required value="${esc(c.nombre)}"></div>
      <div class="row"><div class="field"><label>CIF / NIF</label><input name="cif" value="${esc(c.cif)}"></div>
        <div class="field"><label>Tipo</label><select name="tipo">${opts(TIPOS_CLIENTE, c.tipo || 'empresa')}</select></div></div>
      <div class="row"><div class="field"><label>Teléfono</label><input name="telefono" type="tel" value="${esc(c.telefono)}"></div>
        <div class="field"><label>Email</label><input name="email" type="email" value="${esc(c.email)}"></div></div>
      <div class="field"><label>Persona de contacto</label><input name="contacto" value="${esc(c.contacto)}"></div>
      <div class="field"><label>Dirección fiscal</label><input name="direccion" value="${esc(c.direccion)}"></div>
      <div class="row row-2"><div class="field"><label>Población</label><input name="poblacion" value="${esc(c.poblacion ?? 'Málaga')}"></div>
        <div class="field"><label>CP</label><input name="cp" value="${esc(c.cp)}"></div></div>
      <div class="field"><label>Notas</label><textarea name="notas">${esc(c.notas)}</textarea></div>
      ${c.id ? `<label class="check"><input type="checkbox" name="activo" ${c.activo ? 'checked' : ''}>Cliente activo</label>` :
        '<label class="check"><input type="checkbox" name="_crearInst" checked>Crear también la instalación en esta misma dirección</label>'}
      <div class="actions"><button type="button" class="btn-ghost" data-close>Cancelar</button><button>Guardar</button></div>
    </form>`, m => {
    $('#fcl', m).onsubmit = async e => {
      e.preventDefault();
      const d = formData(e.target); const crearInst = d._crearInst; delete d._crearInst;
      try {
        const saved = c.id ? await q(sb.from('clientes').update(d).eq('id', c.id).select().single())
          : await q(sb.from('clientes').insert(d).select().single());
        if (crearInst) await q(sb.from('instalaciones').insert({ cliente_id: saved.id, nombre: 'Principal', direccion: d.direccion, poblacion: d.poblacion, cp: d.cp, contacto: d.contacto, telefono: d.telefono }));
        S.cache.clientes = null; modal.close(); toast('Cliente guardado');
        onSaved ? onSaved(saved) : route();
      } catch (err) { fail(err); }
    };
  });
}

// Título de bloque compacto: lupa que abre el buscador al lado del título
// y botón "+" verde (solo icono) para añadir.
const cabLupa = ph => `<button type="button" class="cab-lupa" title="Buscar" aria-label="Buscar">🔍</button>
  <input class="form-input cab-buscar" type="search" placeholder="${ph}" aria-label="${ph}">`;
const btnMas = (id, txt) => `<button type="button" class="btn-mas" id="${id}" title="${txt}" aria-label="${txt}">+</button>`;

// Al pulsar la lupa aparece el buscador y filtra las filas [data-busca] del bloque
function activarLupa(bloque) {
  const btn = bloque && $('.cab-lupa', bloque), inp = bloque && $('.cab-buscar', bloque);
  if (!btn || !inp) return;
  const filtrar = () => {
    const t = sinTildes(inp.value.trim()); let n = 0;
    $$('[data-busca]', bloque).forEach(tr => { const ok = !t || tr.dataset.busca.includes(t); tr.hidden = !ok; if (ok) n++; });
    const sr = $('.sin-res', bloque); if (sr) sr.hidden = n > 0;
  };
  btn.onclick = () => {
    const abrir = !bloque.classList.contains('buscando');
    bloque.classList.toggle('buscando', abrir); btn.classList.toggle('activo', abrir);
    if (abrir) inp.focus(); else { inp.value = ''; filtrar(); }
  };
  inp.oninput = filtrar;
  inp.onkeydown = e => { if (e.key === 'Escape') btn.click(); };
}

// Ficha del cliente: cabecera con datos y accesos rápidos, cifras, contacto,
// instalaciones en tabla compacta (los contratos van en la ficha de cada instalación), y últimos avisos y partes.
async function viewCliente(v, id) {
  const [c, inst, contratos, avisos, partes] = await Promise.all([
    q(sb.from('clientes').select('*').eq('id', id).single()),
    q(sb.from('instalaciones').select('*,equipos(*)').eq('cliente_id', id).order('nombre')),
    q(sb.from('contratos').select('id,activo,instalacion_id').eq('cliente_id', id)),
    q(sb.from('avisos').select('id,numero,titulo,estado,prioridad,creado_en,instalaciones(nombre),tecnico:perfiles!avisos_tecnico_id_fkey(nombre)').eq('cliente_id', id).order('creado_en', { ascending: false }).limit(8)),
    q(sb.from('partes').select('id,numero,fecha,estado,tipo,horas,perfiles!partes_tecnico_id_fkey(nombre)').eq('cliente_id', id).order('fecha', { ascending: false }).limit(8))
  ]);
  const puedeCli = tienePermiso('clientes_gestionar');
  const nEq = inst.reduce((s, i) => s + (i.equipos || []).filter(e => e.activo !== false).length, 0);
  const contratosAct = contratos.filter(k => k.activo);
  const abiertos = avisos.filter(a => !['resuelto', 'cerrado', 'cancelado'].includes(a.estado)).length;
  const dir = [c.direccion, c.cp, c.poblacion].filter(Boolean).join(', ');
  const conContrato = new Set(contratosAct.map(k => k.instalacion_id).filter(Boolean));
  const nEqTxt = n => `${n} equipo${n === 1 ? '' : 's'}`;

  v.innerHTML = `<a class="back" href="#/clientes">← Clientes</a>
    <div class="cli-hero card">
      <div class="cli-avatar t-${c.tipo}">${esc(iniciales(c.nombre))}</div>
      <div class="cli-hero-txt">
        <h1>${esc(c.nombre)}</h1>
        <div class="cli-hero-badges">
          <span class="badge-tipo t-${c.tipo}">${esc(TIPOS_CLIENTE[c.tipo] || c.tipo)}</span>
          ${c.cif ? `<span class="cli-cif">${esc(c.cif)}</span>` : ''}
          ${c.activo ? '<span class="badge-estado activo"><i></i>Activo</span>' : '<span class="badge-estado inactivo"><i></i>Inactivo</span>'}
          ${contratosAct.length ? '<span class="cli-chip-contrato">📅 Con contrato de mantenimiento</span>' : ''}
        </div>
        <div class="cli-rapidos">
          ${c.telefono ? `<a class="gbtn gbtn-mini" href="tel:${esc(c.telefono)}">📞 Llamar</a>` : ''}
          ${c.email ? `<a class="gbtn gbtn-mini" href="mailto:${esc(c.email)}">✉️ Correo</a>` : ''}
          ${dir ? `<a class="gbtn gbtn-mini" target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(dir)}">📍 Mapa</a>` : ''}
        </div>
      </div>
      <div class="cli-hero-acc">
        ${puedeCli ? '<button class="gbtn" id="ed">✏️ Editar</button>' : ''}
        ${tienePermiso('avisos_gestionar') ? '<button class="gbtn gbtn-naranja" id="nav">➕ Aviso</button>' : ''}
      </div>
    </div>

    <div class="cli-kpis">
      <div class="cli-kpi"><span class="cli-kpi-ico">🏠</span><div><b>${inst.length}</b><span>Instala<span class="l-larga">ciones</span><span class="l-corta">c.</span></span></div></div>
      <div class="cli-kpi"><span class="cli-kpi-ico">❄️</span><div><b>${nEq}</b><span>Equipos</span></div></div>
      <div class="cli-kpi"><span class="cli-kpi-ico">📅</span><div><b>${contratosAct.length}</b><span>Contratos<span class="l-larga"> activos</span></span></div></div>
      <div class="cli-kpi ${abiertos ? 'alerta' : ''}"><span class="cli-kpi-ico">⚠️</span><div><b>${abiertos}</b><span>Avisos abiertos</span></div></div>
      <div class="cli-kpi"><span class="cli-kpi-ico">📄</span><div><b>${partes.length}${partes.length === 8 ? '+' : ''}</b><span>Partes</span></div></div>
    </div>

    <div class="card cli-bloque cli-inst">
        <div class="cli-bloque-t">📇 Datos de contacto</div>
        <div class="cli-datos ancho">
          <div><span>Teléfono</span><b>${c.telefono ? `<a href="tel:${esc(c.telefono)}">${esc(c.telefono)}</a>` : '—'}</b></div>
          <div><span>Correo electrónico</span><b>${c.email ? `<a href="mailto:${esc(c.email)}">${esc(c.email)}</a>` : '—'}</b></div>
          <div><span>Persona de contacto</span><b>${esc(c.contacto || '—')}</b></div>
          <div><span>Dirección fiscal</span><b>${esc(dir || '—')}</b></div>
          <div><span>Cliente desde</span><b>${fDate(c.creado_en)}</b></div>
        </div>
        ${c.notas ? `<div class="cli-notas">📝 ${esc(c.notas)}</div>` : ''}
    </div>

    <div class="card usr-card cli-inst" id="bInst">
      <div class="cli-bloque-t cli-pad">🏠 Instalaciones <span class="usr-num">${inst.length}</span>
        ${inst.length ? cabLupa('Buscar por nombre, dirección, población o provincia') : ''}
        ${puedeCli ? btnMas('ni', 'Nueva instalación') : ''}</div>
      ${inst.length ? `
      <div class="usr-tabla-wrap"><table class="tabla-usuarios tabla-inst">
        <thead><tr><th>Instalación</th><th>Dirección</th><th>Población</th><th class="inst-col-prov">Provincia</th><th class="num">Equipos</th><th></th></tr></thead>
        <tbody>${inst.map(i => {
          const n = (i.equipos || []).filter(e => e.activo !== false).length;
          const pob = [i.cp, i.poblacion].filter(Boolean).join(' ');
          return `<tr class="fila-click" data-inst="${i.id}" data-busca="${esc(sinTildes([i.nombre, i.direccion, i.poblacion, i.cp, i.provincia, i.contacto].join(' ')))}">
            <td data-label="Nombre"><b>📍 ${esc(i.nombre)}</b>${conContrato.has(i.id) ? ' <span class="inst-contrato" title="Con contrato de mantenimiento activo">📅 Contrato</span>' : ''}${i.contacto || i.telefono ? `<div class="usr-tel">${esc([i.contacto, i.telefono].filter(Boolean).join(' · '))}</div>` : ''}</td>
            <td class="usr-perm inst-dir">${esc(i.direccion || '—')}</td>
            <td class="usr-perm">${esc(pob || '—')}</td>
            <td class="usr-perm inst-col-prov">${esc(i.provincia || '—')}</td>
            <td class="num"><span class="inst-neq${n ? '' : ' cero'}">${n}</span></td>
            <td class="usr-acc"><span class="inst-flecha" aria-hidden="true">›</span></td>
            <td class="usr-movil"><span>${esc([i.direccion, pob, i.provincia].filter(Boolean).join(', ') || 'Sin dirección')}</span>
              <span class="muted">❄️ ${nEqTxt(n)}</span></td></tr>`;
        }).join('')}
          <tr class="sin-res" hidden><td colspan="6" class="usr-vacio">Ninguna instalación coincide con la búsqueda.</td></tr>
        </tbody></table></div>` : '<div class="cli-vacio">Sin instalaciones</div>'}
    </div>

    <div class="cli-grid">
      <div class="card usr-card">
        <div class="cli-bloque-t cli-pad">⚠️ Últimos avisos</div>
        ${avisos.length ? `<table class="tabla-usuarios tabla-mini"><tbody>${avisos.map(a => `
          <tr class="fila-click" data-av="${a.id}"><td><b>${esc(a.titulo)}</b><div class="usr-tel">${esc(a.numero)} · ${fDate(a.creado_en)}${a.tecnico ? ' · 👷 ' + esc(a.tecnico.nombre) : ''}</div></td>
            <td class="ta-r">${badge(a.prioridad, PRIORIDADES, 'p-')} ${badge(a.estado, ESTADOS_AVISO)}</td></tr>`).join('')}</tbody></table>`
          : '<div class="cli-vacio">Sin avisos</div>'}
      </div>
      <div class="card usr-card">
        <div class="cli-bloque-t cli-pad">📄 Últimos partes</div>
        ${partes.length ? `<table class="tabla-usuarios tabla-mini"><tbody>${partes.map(p => `
          <tr class="fila-click" data-pt="${p.id}"><td><b>${esc(p.numero)}</b> <span class="usr-tel">· ${esc(TIPOS_PARTE[p.tipo] || p.tipo)}</span><div class="usr-tel">${fDate(p.fecha)}${p.perfiles ? ' · 👷 ' + esc(p.perfiles.nombre) : ''}${p.horas ? ' · ' + p.horas + ' h' : ''}</div></td>
            <td class="ta-r">${badge(p.estado, ESTADOS_PARTE)}</td></tr>`).join('')}</tbody></table>`
          : '<div class="cli-vacio">Sin partes</div>'}
      </div>
    </div>`;

  if ($('#ed')) $('#ed').onclick = () => clienteForm(c);
  if ($('#nav')) $('#nav').onclick = () => avisoForm({}, { cliente_id: id });
  if ($('#ni')) $('#ni').onclick = () => instalacionForm({ cliente_id: id, poblacion: c.poblacion });
  $$('[data-inst]').forEach(tr => tr.onclick = () => { location.hash = '#/instalacion/' + tr.dataset.inst; });
  activarLupa($('#bInst'));
  $$('[data-av]').forEach(tr => tr.onclick = () => { location.hash = '#/aviso/' + tr.dataset.av; });
  $$('[data-pt]').forEach(tr => tr.onclick = () => { location.hash = '#/parte/' + tr.dataset.pt; });
}

// Ficha de una instalación: datos, equipos, contratos y últimos avisos/partes
async function viewInstalacion(v, id) {
  const [i, contratos, avisos, partes] = await Promise.all([
    q(sb.from('instalaciones').select('*,clientes(id,nombre,tipo),equipos(*)').eq('id', id).single()),
    // Contratos de esta instalación y los del cliente que no van a una instalación concreta
    q(sb.from('contratos').select('id,cliente_id,instalacion_id,referencia,periodicidad_meses,activo,revisiones(fecha_prevista,estado)').or(`instalacion_id.eq.${id},instalacion_id.is.null`)),
    q(sb.from('avisos').select('id,numero,titulo,estado,prioridad,creado_en,tecnico:perfiles!avisos_tecnico_id_fkey(nombre)').eq('instalacion_id', id).order('creado_en', { ascending: false }).limit(8)),
    q(sb.from('partes').select('id,numero,fecha,estado,tipo,horas,perfiles!partes_tecnico_id_fkey(nombre)').eq('instalacion_id', id).order('fecha', { ascending: false }).limit(8))
  ]);
  const puedeCli = tienePermiso('clientes_gestionar');
  const misContratos = contratos.filter(k => k.instalacion_id === id || k.cliente_id === i.cliente_id)
    .sort((a, b) => (b.activo - a.activo) || (a.instalacion_id ? 0 : 1) - (b.instalacion_id ? 0 : 1));
  const equipos = (i.equipos || []).slice().sort((a, b) => ((a.activo === false) - (b.activo === false)) || (a.tipo || '').localeCompare(b.tipo || '') || (a.ubicacion || '').localeCompare(b.ubicacion || ''));
  const cli = i.clientes || {};
  const nActivos = equipos.filter(e => e.activo !== false).length;
  const hoy = today();
  const dir = [i.direccion, [i.cp, i.poblacion].filter(Boolean).join(' '), i.provincia].filter(Boolean).join(', ');
  const proxRev = k => (k.revisiones || []).filter(r => ['pendiente', 'programada'].includes(r.estado)).map(r => r.fecha_prevista).sort()[0];
  const garantia = e => !e.garantia_hasta ? '<span class="muted small">—</span>' : e.garantia_hasta >= hoy
    ? `<span class="badge-estado activo" title="Hasta ${fDate(e.garantia_hasta)}"><i></i>En garantía</span>`
    : `<span class="badge-estado inactivo" title="Terminó el ${fDate(e.garantia_hasta)}"><i></i>Sin garantía</span>`;

  v.innerHTML = `<a class="back" href="#/cliente/${cli.id}">← ${esc(cli.nombre || 'Cliente')}</a>
    <div class="cli-hero card">
      <div class="cli-avatar inst-avatar">📍</div>
      <div class="cli-hero-txt">
        <h1>${esc(i.nombre)}</h1>
        <div class="cli-hero-badges">
          <a class="badge-tipo t-${cli.tipo}" href="#/cliente/${cli.id}">🏢 ${esc(cli.nombre || '')}</a>
          <span class="usr-tel">${esc(dir || 'Sin dirección')}</span>
        </div>
        <div class="cli-rapidos">
          ${i.telefono ? `<a class="gbtn gbtn-mini" href="tel:${esc(i.telefono)}">📞 Llamar</a>` : ''}
          ${dir ? `<a class="gbtn gbtn-mini" target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(dir)}">📍 Cómo llegar</a>` : ''}
        </div>
      </div>
      <div class="cli-hero-acc">
        ${puedeCli ? '<button class="gbtn" id="edI">✏️ Editar</button>' : ''}
        ${tienePermiso('avisos_gestionar') ? '<button class="gbtn gbtn-naranja" id="navI">➕ Aviso</button>' : ''}
      </div>
    </div>

    <div class="cli-grid">
      <div class="card cli-bloque">
        <div class="cli-bloque-t">📇 Datos de la instalación</div>
        <div class="cli-datos">
          <div><span>Dirección</span><b>${esc(i.direccion || '—')}</b></div>
          <div><span>Población</span><b>${esc([i.cp, i.poblacion].filter(Boolean).join(' ') || '—')}</b></div>
          <div><span>Provincia</span><b>${esc(i.provincia || '—')}</b></div>
          <div><span>Contacto en el sitio</span><b>${esc(i.contacto || '—')}</b></div>
          <div><span>Teléfono</span><b>${i.telefono ? `<a href="tel:${esc(i.telefono)}">${esc(i.telefono)}</a>` : '—'}</b></div>
        </div>
        ${i.acceso ? `<div class="cli-notas">🔑 ${esc(i.acceso)}</div>` : ''}
      </div>
      <div class="card cli-bloque">
        <div class="cli-bloque-t">📅 Contratos de mantenimiento <span class="usr-num">${misContratos.length}</span>
          ${tienePermiso('preventivos_gestionar') ? btnMas('nctI', 'Nuevo contrato de mantenimiento') : ''}</div>
        ${misContratos.length ? `<table class="tabla-usuarios tabla-mini"><tbody>${misContratos.map(k => {
          const px = proxRev(k);
          return `<tr class="fila-click" data-k="${k.id}"><td><b>${esc(k.referencia || 'Contrato')}</b><div class="usr-tel">Cada ${k.periodicidad_meses} meses${k.instalacion_id ? '' : ' · Todas las instalaciones del cliente'}</div></td>
            <td class="usr-perm">${px ? `Próxima revisión<br><b class="${px < hoy ? 'txt-vencida' : ''}">${fDate(px)}</b>` : '—'}</td>
            <td class="ta-r">${k.activo ? '<span class="badge-estado activo"><i></i>Activo</span>' : '<span class="badge-estado inactivo"><i></i>Inactivo</span>'}</td></tr>`;
        }).join('')}</tbody></table>` : '<div class="cli-vacio">Sin contrato de mantenimiento</div>'}
      </div>
    </div>

    <div class="card usr-card cli-inst" id="bEq">
      <div class="cli-bloque-t cli-pad">❄️ Equipos <span class="usr-num">${nActivos}</span>
        ${equipos.length ? cabLupa('Buscar por tipo, marca, modelo, situación o nº de serie') : ''}
        ${puedeCli ? btnMas('neI', 'Nuevo equipo') : ''}</div>
      ${equipos.length ? `<div class="usr-tabla-wrap"><table class="tabla-usuarios tabla-eqs">
        <thead><tr><th>Equipo</th><th title="Dónde está el equipo dentro de la instalación">Situado en</th><th class="eq-col-serie">Nº de serie</th><th class="eq-col-gas">Gas</th><th>Garantía</th><th></th></tr></thead>
        <tbody>${equipos.map(e => `<tr class="${e.activo === false ? 'usr-inactivo eq-baja' : ''}" data-busca="${esc(sinTildes([e.tipo, e.marca, e.modelo, e.ubicacion, e.num_serie, e.refrigerante].join(' ')))}">
          <td data-label="Nombre"><b>${esc(e.tipo)}</b> ${esc([e.marca, e.modelo].filter(Boolean).join(' '))}${e.potencia_kw ? ` <span class="usr-tel">· ${e.potencia_kw} kW</span>` : ''}</td>
          <td class="usr-perm">${esc(e.ubicacion || '—')}</td>
          <td class="usr-usuario eq-col-serie">${esc(e.num_serie || '—')}</td>
          <td class="usr-perm eq-col-gas">${esc(e.refrigerante || '—')}${e.carga_kg ? ' · ' + e.carga_kg + ' kg' : ''}</td>
          <td>${e.activo === false ? '<span class="badge-estado inactivo"><i></i>De baja</span>' : garantia(e)}</td>
          <td class="usr-acc">${puedeCli ? `<button type="button" class="usr-ico editar" data-ee="${e.id}" title="Editar equipo" aria-label="Editar equipo">${USR_ICO.editar}</button>` : ''}</td>
          <td class="usr-movil"><span>${e.activo === false ? '<b class="eq-baja-txt">De baja</b> · ' : ''}${esc([e.ubicacion, e.num_serie ? 'Nº ' + e.num_serie : '', e.refrigerante].filter(Boolean).join(' · ') || '—')}</span></td></tr>`).join('')}
          <tr class="sin-res" hidden><td colspan="6" class="usr-vacio">Ningún equipo coincide con la búsqueda.</td></tr>
        </tbody></table></div>` : '<div class="cli-vacio">Sin equipos registrados</div>'}
    </div>

    <div class="cli-grid">
      <div class="card usr-card">
        <div class="cli-bloque-t cli-pad">⚠️ Últimos avisos</div>
        ${avisos.length ? `<table class="tabla-usuarios tabla-mini"><tbody>${avisos.map(a => `
          <tr class="fila-click" data-av="${a.id}"><td><b>${esc(a.titulo)}</b><div class="usr-tel">${esc(a.numero)} · ${fDate(a.creado_en)}${a.tecnico ? ' · 👷 ' + esc(a.tecnico.nombre) : ''}</div></td>
            <td class="ta-r">${badge(a.prioridad, PRIORIDADES, 'p-')} ${badge(a.estado, ESTADOS_AVISO)}</td></tr>`).join('')}</tbody></table>`
          : '<div class="cli-vacio">Sin avisos</div>'}
      </div>
      <div class="card usr-card">
        <div class="cli-bloque-t cli-pad">📄 Últimos partes</div>
        ${partes.length ? `<table class="tabla-usuarios tabla-mini"><tbody>${partes.map(p => `
          <tr class="fila-click" data-pt="${p.id}"><td><b>${esc(p.numero)}</b> <span class="usr-tel">· ${esc(TIPOS_PARTE[p.tipo] || p.tipo)}</span><div class="usr-tel">${fDate(p.fecha)}${p.perfiles ? ' · 👷 ' + esc(p.perfiles.nombre) : ''}${p.horas ? ' · ' + p.horas + ' h' : ''}</div></td>
            <td class="ta-r">${badge(p.estado, ESTADOS_PARTE)}</td></tr>`).join('')}</tbody></table>`
          : '<div class="cli-vacio">Sin partes</div>'}
      </div>
    </div>`;

  if ($('#edI')) $('#edI').onclick = () => instalacionForm(i);
  if ($('#navI')) $('#navI').onclick = () => avisoForm({}, { cliente_id: cli.id, instalacion_id: id });
  if ($('#neI')) $('#neI').onclick = () => equipoForm({ instalacion_id: id }, () => route());
  if ($('#nctI')) $('#nctI').onclick = () => contratoForm({}, { cliente_id: cli.id, instalacion_id: id });
  activarLupa($('#bEq'));
  $$('[data-ee]').forEach(b => b.onclick = () => equipoForm(equipos.find(e => e.id === b.dataset.ee), () => route()));
  $$('[data-k]').forEach(tr => tr.onclick = () => { location.hash = '#/contrato/' + tr.dataset.k; });
  $$('[data-av]').forEach(tr => tr.onclick = () => { location.hash = '#/aviso/' + tr.dataset.av; });
  $$('[data-pt]').forEach(tr => tr.onclick = () => { location.hash = '#/parte/' + tr.dataset.pt; });
}

function instalacionForm(i = {}) {
  openModal(`<h2>${i.id ? 'Editar instalación' : 'Nueva instalación'}</h2>
    <form id="fi">
      <div class="field"><label>Nombre *</label><input name="nombre" required value="${esc(i.nombre)}" placeholder="Ej.: Local C/ Larios, Planta 2…"></div>
      <div class="field"><label>Dirección</label><input name="direccion" value="${esc(i.direccion)}"></div>
      <div class="row row-2"><div class="field"><label>Población</label><input name="poblacion" value="${esc(i.poblacion ?? 'Málaga')}"></div>
        <div class="field"><label>CP</label><input name="cp" value="${esc(i.cp)}"></div></div>
      <div class="field"><label>Provincia</label><input name="provincia" value="${esc(i.provincia ?? 'Málaga')}"></div>
      <div class="row"><div class="field"><label>Contacto en sitio</label><input name="contacto" value="${esc(i.contacto)}"></div>
        <div class="field"><label>Teléfono</label><input name="telefono" type="tel" value="${esc(i.telefono)}"></div></div>
      <div class="field"><label>Acceso / horarios / observaciones</label><textarea name="acceso">${esc(i.acceso)}</textarea></div>
      <div class="actions">${i.id && tienePermiso('borrar') ? '<button type="button" class="btn-danger" id="del" style="margin-right:auto">Eliminar</button>' : ''}
        <button type="button" class="btn-ghost" data-close>Cancelar</button><button>Guardar</button></div>
    </form>`, m => {
    $('#fi', m).onsubmit = async e => {
      e.preventDefault();
      const d = formData(e.target);
      try {
        if (i.id) await q(sb.from('instalaciones').update(d).eq('id', i.id));
        else await q(sb.from('instalaciones').insert({ ...d, cliente_id: i.cliente_id }));
        modal.close(); toast('Instalación guardada'); route();
      } catch (err) { fail(err); }
    };
    if ($('#del', m)) $('#del', m).onclick = async () => {
      if (!(await confirmar('¿Eliminar la instalación y todos sus equipos?'))) return;
      try { await q(sb.from('instalaciones').delete().eq('id', i.id)); modal.close(); toast('Instalación eliminada'); if (location.hash.startsWith('#/instalacion/')) location.hash = '#/cliente/' + i.cliente_id; else route(); } catch (err) { fail(err); }
    };
  });
}

function equipoForm(e = {}, onSaved) {
  openModal(`<h2>${e.id ? 'Editar equipo' : 'Nuevo equipo'}</h2>
    <form id="feq">
      <div class="row"><div class="field"><label>Tipo *</label><select name="tipo" required>${optsArr(TIPOS_EQUIPO, e.tipo || 'split')}</select></div>
        <div class="field"><label>Situado en</label><input name="ubicacion" value="${esc(e.ubicacion)}" placeholder="Dónde está dentro de la instalación: cubierta, sala de reuniones…"></div></div>
      <div class="row"><div class="field"><label>Marca</label><input name="marca" value="${esc(e.marca)}" list="marcas"></div>
        <div class="field"><label>Modelo</label><input name="modelo" value="${esc(e.modelo)}"></div></div>
      <datalist id="marcas">${['Daikin', 'Mitsubishi Electric', 'Fujitsu', 'LG', 'Samsung', 'Panasonic', 'Toshiba', 'Hitachi', 'Carrier', 'Gree', 'Haier', 'Midea', 'Hisense', 'Baxi', 'Saunier Duval', 'Ferroli', 'Vaillant'].map(m => `<option value="${m}">`).join('')}</datalist>
      <div class="row row-2"><div class="field"><label>Nº de serie</label><input name="num_serie" value="${esc(e.num_serie)}"></div>
        <div class="field"><label>Potencia (kW)</label><input name="potencia_kw" type="number" step="0.01" value="${e.potencia_kw ?? ''}"></div></div>
      <div class="row row-2"><div class="field"><label>Refrigerante</label><select name="refrigerante">${optsArr(REFRIGERANTES, e.refrigerante, '—')}</select></div>
        <div class="field"><label>Carga (kg)</label><input name="carga_kg" type="number" step="0.01" value="${e.carga_kg ?? ''}"></div></div>
      <div class="row row-2"><div class="field"><label>Fecha instalación</label><input name="fecha_instalacion" type="date" value="${esc(e.fecha_instalacion)}"></div>
        <div class="field"><label>Garantía hasta</label><input name="garantia_hasta" type="date" value="${esc(e.garantia_hasta)}"></div></div>
      <div class="field"><label>Notas</label><textarea name="notas">${esc(e.notas)}</textarea></div>
      ${e.id && e.activo === false ? '<div class="eq-aviso-baja">Este equipo está <b>dado de baja</b>: no sale al elegir equipo en avisos y partes, pero se conserva su historial.</div>' : ''}
      <div class="actions eq-acciones">
        ${e.id && tienePermiso('borrar') ? '<button type="button" class="btn-danger" id="delEq">Eliminar</button>' : ''}
        ${e.id && tienePermiso('clientes_gestionar') ? `<button type="button" class="btn-ghost eq-btn-baja" id="bajaEq">${e.activo === false ? '↩️ Reactivar' : '⛔ Dar de baja'}</button>` : ''}
        <span class="eq-hueco"></span>
        <button type="button" class="btn-ghost" data-close>Cancelar</button><button>Guardar</button></div>
    </form>`, m => {
    if ($('#bajaEq', m)) $('#bajaEq', m).onclick = async () => {
      const baja = e.activo !== false;
      if (baja && !(await confirmar('¿Dar de baja este equipo? Dejará de salir al elegir equipo en avisos y partes, pero se conserva todo su historial. Se puede reactivar cuando quieras.'))) return;
      try {
        await q(sb.from('equipos').update({ activo: !baja }).eq('id', e.id));
        modal.close(); toast(baja ? 'Equipo dado de baja' : 'Equipo reactivado'); onSaved && onSaved();
      } catch (err) { fail(err); }
    };
    if ($('#delEq', m)) $('#delEq', m).onclick = async () => {
      try {
        // Si el equipo ya sale en avisos o partes, se avisa: mejor darlo de baja
        const [{ count: nAv }, { count: nPt }] = await Promise.all([
          sb.from('avisos').select('id', { count: 'exact', head: true }).eq('equipo_id', e.id),
          sb.from('partes').select('id', { count: 'exact', head: true }).eq('equipo_id', e.id)]);
        const usos = [nAv ? `${nAv} aviso${nAv > 1 ? 's' : ''}` : '', nPt ? `${nPt} parte${nPt > 1 ? 's' : ''}` : ''].filter(Boolean).join(' y ');
        const msg = usos
          ? `Este equipo aparece en ${usos}. Si lo eliminas, esos se quedarán sin equipo asociado. Si ya no está en servicio, es mejor "Dar de baja". ¿Eliminarlo de todas formas?`
          : '¿Eliminar este equipo definitivamente? No se puede deshacer.';
        if (!(await confirmar(msg))) return;
        await q(sb.from('equipos').delete().eq('id', e.id));
        toast('Equipo eliminado'); onSaved && onSaved();
      } catch (err) { fail(err); }
    };
    $('#feq', m).onsubmit = async ev => {
      ev.preventDefault();
      const d = formData(ev.target);
      try {
        const saved = e.id ? await q(sb.from('equipos').update(d).eq('id', e.id).select().single())
          : await q(sb.from('equipos').insert({ ...d, instalacion_id: e.instalacion_id }).select().single());
        modal.close(); toast('Equipo guardado'); onSaved && onSaved(saved);
      } catch (err) { fail(err); }
    };
  });
}
