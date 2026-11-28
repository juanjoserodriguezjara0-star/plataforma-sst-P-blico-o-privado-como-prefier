/* Plataforma SST – navegación, Actividad 4 (peligros, plan de mejora, flujogramas).
   El glosario (Actividad 2) sigue en glosario_sst.js sin cambios. */
(function () {
  'use strict';

  var RUTA_DATOS = 'datos/actividad4.json';
  var RUTA_GLOSARIO = 'glosario_sst.json';
  var RUTAS = ['inicio', 'matriz', 'pausas', 'temporizador', 'galeria', 'glosario', 'puesto', 'qa', 'info', 'peligros', 'plan', 'flujogramas'];
  var TITULOS = { inicio: 'Inicio', matriz: 'Matriz de peligros', pausas: 'Pausas activas', temporizador: 'Temporizador de fatiga', galeria: 'Galería antes/después', glosario: 'Glosario SST', puesto: 'Puesto de trabajo ideal', qa: 'Lista de chequeo QA', info: 'Información del proyecto', peligros: 'Registro de peligros', plan: 'Plan de mejora', flujogramas: 'Flujogramas de emergencias' };
  var PRIORIDADES = ['Alta', 'Media', 'Baja'];

  var datos = null;          // contenido de actividad4.json
  var totalGlosario = null;  // nº de términos del glosario
  var errorDatos = '';
  var $ = function (id) { return document.getElementById(id); };

  function sinTildes(s) { return String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase(); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function slug(s) { return sinTildes(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); }
  function claseCat(c) { return 'cat-' + slug(c); }
  function clasePrio(p) { return 'prio-' + sinTildes(p); }

  /* ---------- Navegación ---------- */
  function rutaActual() {
    var m = (location.hash || '').match(/^#\/([a-z]+)/);
    return m && RUTAS.indexOf(m[1]) !== -1 ? m[1] : 'inicio';
  }
  function mostrarRuta() {
    var r = rutaActual();
    document.querySelectorAll('.vista').forEach(function (v) { v.hidden = v.getAttribute('data-vista') !== r; });
    document.querySelectorAll('.menu-lista a').forEach(function (a) {
      if (a.getAttribute('data-ruta') === r) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    document.title = TITULOS[r] + ' · Plataforma SST – TecnoSoluciones Digitales S.A.S.';
    if ($('top-tit')) $('top-tit').textContent = TITULOS[r];
    if (window.SST_ACT5) window.SST_ACT5.alMostrar(r);
    $('menu').classList.remove('abierto');
    $('btn-menu').setAttribute('aria-expanded', 'false');
    window.scrollTo(0, 0);
  }
  $('btn-menu').addEventListener('click', function () {
    var abierto = $('menu').classList.toggle('abierto');
    this.setAttribute('aria-expanded', abierto);
  });
  window.addEventListener('hashchange', mostrarRuta);
  document.addEventListener('click', function (e) {
    if ($('menu').classList.contains('abierto') && !e.target.closest('#menu') && !e.target.closest('#btn-menu')) { $('menu').classList.remove('abierto'); $('btn-menu').setAttribute('aria-expanded', 'false'); }
  });

  /* ---------- Utilidades de filtros ---------- */
  function chips(contenedor, items, activo, extraClase) {
    contenedor.innerHTML = items.map(function (it) {
      return '<button type="button" class="chip ' + (it.clase || '') + (extraClase ? ' ' + extraClase : '') + '" data-v="' + esc(it.valor) + '" aria-pressed="' + (it.valor === activo) + '">' +
        esc(it.etiqueta) + '<small>' + it.n + '</small></button>';
    }).join('');
  }
  function contar(lista, fn) { var o = {}; lista.forEach(function (x) { var k = fn(x); o[k] = (o[k] || 0) + 1; }); return o; }
  function coincideTexto(p, q) {
    q = sinTildes(q.trim());
    if (!q) return true;
    if (/^\d+$/.test(q)) return p.numero === parseInt(q, 10); // número exacto, igual que el glosario
    var pl = p.plan;
    var pajar = sinTildes([p.nombre, p.categoria, p.area, p.descripcion, p.peligro, p.condicion, p.expuestos, p.consecuencias, p.atel,
      pl.medida, pl.jerarquia, pl.responsable, pl.recursos, pl.resultado, pl.prioridad].join(' '));
    return q.split(/\s+/).every(function (t) { return pajar.indexOf(t) !== -1; });
  }

  /* ---------- Estado de cada vista ---------- */
  var est = {
    peligros: { cat: 'Todas', area: 'Todas', texto: '' },
    plan: { cat: 'Todas', prio: 'Todas', texto: '', modo: 'fichas' }
  };
  function listaPeligros() {
    var e = est.peligros;
    return datos.peligros.filter(function (p) {
      return (e.cat === 'Todas' || p.categoria === e.cat) && (e.area === 'Todas' || p.area === e.area) && coincideTexto(p, e.texto);
    });
  }
  function listaPlan() {
    var e = est.plan;
    return datos.peligros.filter(function (p) {
      return (e.cat === 'Todas' || p.categoria === e.cat) && (e.prio === 'Todas' || p.plan.prioridad === e.prio) && coincideTexto(p, e.texto);
    });
  }

  /* ---------- Inicio ---------- */
  function pintarInicio() {
    var k = $('indicadores');
    if (!datos) {
      k.innerHTML = '<div class="kpi"><b>' + (totalGlosario == null ? '–' : totalGlosario) + '</b><span>Términos del glosario</span></div>';
      $('accesos').innerHTML = '';
      return;
    }
    var P = datos.peligros;
    var altas = P.filter(function (p) { return p.plan.prioridad === 'Alta'; }).length;
    var fotosOk = 0;
    P.forEach(function (p) { if (p.foto_antes.estado === 'insertada') fotosOk++; if (p.foto_despues.estado === 'insertada') fotosOk++; });
    var medias = P.filter(function (p) { return p.plan.prioridad === 'Media'; }).length;
    k.innerHTML =
      '<div class="kpi"><b>' + P.length + '</b><span>Peligros registrados</span></div>' +
      '<div class="kpi kpi-alto"><b>' + altas + '</b><span>Riesgo alto (prioridad alta)</span></div>' +
      '<div class="kpi medio"><b>' + medias + '</b><span>Riesgo medio</span></div>' +
      '<div class="kpi bajo"><b>' + (P.length - altas - medias) + '</b><span>Riesgo bajo</span></div>' +
      '<div class="kpi"><b>' + (totalGlosario == null ? '–' : totalGlosario) + '</b><span>Términos del glosario</span></div>' +
      '<div class="kpi pend"><b>' + fotosOk + '/' + (P.length * 2) + '</b><span>Imágenes antes/después insertadas</span></div>';
    $('accesos').innerHTML = [
      ['matriz', 'Actividad 5', 'Matriz de peligros', 'Tabla interactiva con filtros por nivel y tipo, búsqueda, expuestos, consecuencias, medidas y responsables.'],
      ['pausas', 'Actividad 5', 'Pausas activas', '15 ejercicios para manos, cuello, tronco y vista, con rutina guiada.'],
      ['temporizador', 'Actividad 5', 'Temporizador de fatiga', 'Recordatorios de descanso visual (20-20-20) y pausas activas con intervalos configurables.'],
      ['galeria', 'Actividad 5', 'Galería antes/después', 'Compara cada peligro antes y después con deslizador o lado a lado.'],
      ['glosario', 'Actividad 2', 'Glosario SST', 'Los 30 términos con buscador numérico exacto, búsqueda por palabras y filtros por categoría.'],
      ['puesto', 'Actividad 5', 'Puesto de trabajo ideal', 'Ilustración interactiva y recomendaciones técnicas, separadas de los requisitos normativos.'],
      ['qa', 'Actividad 5', 'Lista de chequeo QA', '32 preguntas por categoría con porcentaje de cumplimiento, hallazgos e informe imprimible.'],
      ['info', 'Proyecto', 'Información del proyecto', 'Alcance, cobertura visual real, datos pendientes y cómo ejecutar o publicar.'],
      ['peligros', 'Actividad 4', 'Registro de peligros', 'Fichas de los 25 peligros con condición insegura, expuestos y posible ATEL.'],
      ['plan', 'Actividad 4', 'Plan de mejora', 'Antes y después, jerarquía de controles, responsables y prioridad, con tabla general.'],
      ['flujogramas', 'Actividad 4', 'Flujogramas de emergencias', 'Cortocircuito, incendio en servidores y evacuación por sismo.']
    ].map(function (a) {
      return '<a class="acceso" href="#/' + a[0] + '"><small>' + a[1] + '</small><h3>' + a[2] + '</h3><p>' + a[3] + '</p><span>Abrir →</span></a>';
    }).join('');

    function barras(titulo, cuenta, ordenFn, claseFn) {
      var max = Math.max.apply(null, Object.keys(cuenta).map(function (c) { return cuenta[c]; }));
      return '<div class="graf"><h3>' + titulo + '</h3>' + Object.keys(cuenta).sort(ordenFn).map(function (c) {
        return '<div class="fila ' + claseFn(c) + '"><span>' + esc(c) + '</span><div class="barra"><i style="width:' + (cuenta[c] / max * 100) + '%;background:var(--cc,var(--brand))"></i></div><b>' + cuenta[c] + '</b></div>';
      }).join('') + '</div>';
    }
    var porCat = contar(P, function (p) { return p.categoria; });
    var porPrio = contar(P, function (p) { return p.plan.prioridad; });
    var porJer = contar(P, function (p) { return p.plan.jerarquia; });
    $('graficos').innerHTML =
      barras('Peligros por categoría de riesgo', porCat, function () { return 0; }, claseCat) +
      barras('Planes por prioridad', porPrio, function (a, b) { return PRIORIDADES.indexOf(a) - PRIORIDADES.indexOf(b); }, function (c) { return c === 'Alta' ? 'cat-electrico-y-de-seguridad' : c === 'Media' ? 'cat-fisico' : 'cat-biologico'; }) +
      barras('Control principal (jerarquía)', porJer, function (a, b) { return porJer[b] - porJer[a]; }, function () { return ''; });
    $('aviso-fotos').innerHTML = fotosOk < P.length * 2
      ? '<strong>Cobertura visual:</strong> ' + fotosOk + ' de ' + (P.length * 2) + ' insertadas (ilustraciones generadas, recortadas de láminas de referencia; no son fotografías reales de la empresa). Las ' + (P.length * 2 - fotosOk) + ' restantes están pendientes de evidencia visual, con su motivo en cada ficha (ver <code>fotos/LEEME.txt</code>).'
      : 'Todas las fotografías están incorporadas.';
  }

  /* ---------- Peligros ---------- */
  function pintarFiltrosPeligros() {
    var P = datos.peligros, e = est.peligros;
    var cuenta = contar(P, function (p) { return p.categoria; });
    var items = [{ valor: 'Todas', etiqueta: 'Todas', n: P.length }].concat(Object.keys(cuenta).map(function (c) { return { valor: c, etiqueta: c, n: cuenta[c], clase: 'cat ' + claseCat(c) }; }));
    chips($('fil-peligros'), items, e.cat);
  }
  function pintarPeligros() {
    var L = listaPeligros();
    $('lista-peligros').innerHTML = L.map(function (p) {
      return '<article class="pcard ' + claseCat(p.categoria) + '" id="peligro-' + p.numero + '">' +
        '<div class="top"><div class="pnum">' + p.numero + '</div><div><h2>' + esc(p.nombre) + '</h2></div></div>' +
        '<div class="meta"><span class="badge-cat">' + esc(p.categoria) + '</span><span class="area">' + esc(p.area) + '</span></div>' +
        '<p class="resumen">' + esc(p.descripcion) + '</p>' +
        '<button type="button" class="card-btn" data-abrir="peligro" data-n="' + p.numero + '">Ver ficha completa</button></article>';
    }).join('');
    $('vacio-peligros').hidden = L.length !== 0;
    var q = est.peligros.texto.trim();
    $('vacio-peligros').textContent = /^\d+$/.test(q) ? 'No se encontró ningún peligro con ese número.' : 'No hay peligros con esos filtros.';
    $('cont-peligros').textContent = 'Mostrando ' + L.length + ' de ' + datos.peligros.length + ' peligros' + (est.peligros.cat !== 'Todas' ? ' · ' + est.peligros.cat : '');
  }

  /* ---------- Plan de mejora ---------- */
  function pintarFiltrosPlan() {
    var P = datos.peligros, e = est.plan;
    var cuenta = contar(P, function (p) { return p.categoria; });
    chips($('fil-plan-cat'), [{ valor: 'Todas', etiqueta: 'Todas las categorías', n: P.length }].concat(Object.keys(cuenta).map(function (c) { return { valor: c, etiqueta: c, n: cuenta[c], clase: 'cat ' + claseCat(c) }; })), e.cat);
    var cp = contar(P, function (p) { return p.plan.prioridad; });
    chips($('fil-plan-prio'), [{ valor: 'Todas', etiqueta: 'Toda prioridad', n: P.length }].concat(PRIORIDADES.map(function (x) { return { valor: x, etiqueta: 'Prioridad ' + x.toLowerCase(), n: cp[x] || 0, clase: 'p-' + sinTildes(x) }; })), e.prio);
  }
  function pintarPlan() {
    var L = listaPlan(), e = est.plan;
    $('lista-plan').hidden = e.modo !== 'fichas';
    $('tabla-plan').hidden = e.modo !== 'tabla';
    $('modo-fichas').setAttribute('aria-pressed', e.modo === 'fichas');
    $('modo-tabla').setAttribute('aria-pressed', e.modo === 'tabla');
    $('lista-plan').innerHTML = L.map(function (p) {
      var pl = p.plan;
      return '<article class="pcard ' + claseCat(p.categoria) + '" id="plan-' + p.numero + '">' +
        '<div class="top"><div class="pnum">' + p.numero + '</div><div><h2>' + esc(p.nombre) + '</h2></div></div>' +
        '<div class="meta"><span class="badge-cat">' + esc(p.categoria) + '</span><span class="prio ' + clasePrio(pl.prioridad) + '">Prioridad ' + esc(pl.prioridad) + '</span><span class="jer">' + esc(pl.jerarquia) + '</span></div>' +
        '<p class="resumen"><strong>Medida:</strong> ' + esc(pl.medida) + '</p>' +
        '<p class="area">Responsable: ' + esc(pl.responsable) + '</p>' +
        '<button type="button" class="card-btn" data-abrir="plan" data-n="' + p.numero + '">Ver antes y después</button></article>';
    }).join('');
    $('tabla-plan').innerHTML = '<table class="tabla"><caption class="sr-only" style="position:absolute;left:-999px">Tabla general de planes de mejora</caption><thead><tr>' +
      ['N.º', 'Área', 'Peligro', 'Categoría', 'Consecuencia / ATEL', 'Medida de intervención', 'Jerarquía', 'Responsable', 'Prioridad'].map(function (h) { return '<th scope="col">' + h + '</th>'; }).join('') + '</tr></thead><tbody>' +
      L.map(function (p) {
        var pl = p.plan;
        return '<tr class="fila-clic ' + claseCat(p.categoria) + '" data-abrir="plan" data-n="' + p.numero + '" tabindex="0">' +
          '<td class="n">' + p.numero + '</td><td>' + esc(p.area) + '</td><td><strong>' + esc(p.nombre) + '</strong></td>' +
          '<td><span class="badge-cat">' + esc(p.categoria) + '</span></td><td>' + esc(p.consecuencias) + '<br><em>' + esc(p.atel) + '</em></td>' +
          '<td>' + esc(pl.medida) + '</td><td>' + esc(pl.jerarquia) + '</td><td>' + esc(pl.responsable) + '</td>' +
          '<td><span class="prio ' + clasePrio(pl.prioridad) + '">' + esc(pl.prioridad) + '</span></td></tr>';
      }).join('') + '</tbody></table>';
    $('vacio-plan').hidden = L.length !== 0;
    var q = e.texto.trim();
    $('vacio-plan').textContent = /^\d+$/.test(q) ? 'No se encontró ningún plan con ese número.' : 'No hay planes con esos filtros.';
    $('cont-plan').textContent = 'Mostrando ' + L.length + ' de ' + datos.peligros.length + ' planes de mejora';
  }

  /* ---------- Ficha emergente ---------- */
  var modal = { tipo: null, ids: [], i: 0, lastFocus: null };
  function campo(t, v) { return '<div class="campo"><h3>' + t + '</h3><p>' + esc(v) + '</p></div>'; }
  var refActual = [], pendActual = false;
  function textoRef(pendiente) {
    if (pendiente || !refActual.length) return '<span class="ref pend"><b>Pendiente de evidencia visual:</b> no hay una situación equivalente en las láminas de referencia.</span>';
    return '<span class="ref"><b>Referencia visual:</b> ' + refActual.map(function (r) {
      return 'lámina ' + r.lamina + ', n.º ' + r.situacion + ' (' + esc(r.titulo) + ')' + (r.ajuste === 'parcial' ? ' – <em>parcial: ' + esc(r.nota) + '</em>' : '');
    }).join('; ') + '</span>';
  }
  function bloqueFoto(f, etiqueta) {
    if (f.estado === 'insertada' && f.ruta) {
      return '<figure class="foto con-img"><strong class="et">' + etiqueta + '</strong><img src="' + esc(f.ruta) + '" width="' + f.ancho + '" height="' + f.alto + '" loading="lazy" alt="' + esc(etiqueta + ': ' + f.debe_mostrar) + '">' +
        '<figcaption>Ilustración generada, no es una fotografía real de la empresa · ' + esc(f.origen) + (f.nota ? '<br><em>Nota: ' + esc(f.nota) + '</em>' : '') + '</figcaption></figure>';
    }
    return '<div class="foto pendiente"><strong>' + etiqueta + ' · PENDIENTE DE EVIDENCIA VISUAL</strong><span class="deb"><b>Motivo:</b> ' + esc(f.nota) + '</span><span class="arch">' + esc(f.archivo) + '</span><span class="deb"><b>Debe mostrar:</b> ' + esc(f.debe_mostrar) + '</span></div>';
  }
  function contenidoPeligro(p) {
    return '<div class="campos2">' + campo('Categoría de riesgo', p.categoria) + campo('Área de la empresa', p.area) + '</div>' +
      campo('Descripción de la situación', p.descripcion) + campo('Peligro', p.peligro) +
      campo('Condición insegura o acto inseguro', p.condicion) + campo('Trabajadores expuestos', p.expuestos) +
      campo('Posibles consecuencias', p.consecuencias) + campo('Posible ATEL', p.atel) +
      '<div class="fotos">' + bloqueFoto(p.foto_antes, 'ANTES') + bloqueFoto(p.foto_despues, 'DESPUÉS') + '</div>' +
      '<p><a href="#/plan" data-ir-plan="' + p.numero + '">Ver plan de mejora de este peligro →</a></p>';
  }
  function contenidoPlan(p) {
    var pl = p.plan;
    return '<div class="meta"><span class="badge-cat">' + esc(p.categoria) + '</span> <span class="prio ' + clasePrio(pl.prioridad) + '">Prioridad ' + esc(pl.prioridad) + '</span> <span class="area">' + esc(p.area) + '</span></div>' +
      '<div class="ad"><div class="antes"><h3 class="ttl">ANTES</h3>' +
        campo('Peligro identificado', p.peligro) + campo('Situación inicial', pl.situacion_inicial) + campo('Posibles accidentes o enfermedades laborales', pl.posibles_accidentes_enfermedades + ' ' + p.atel) +
      '</div><div class="desp"><h3 class="ttl">DESPUÉS</h3>' +
        campo('Medida de intervención', pl.medida) + campo('Jerarquía de control aplicada', pl.jerarquia + (pl.complemento ? ' · ' + pl.complemento : '')) +
        campo('Recursos necesarios', pl.recursos) + campo('Responsable', pl.responsable) + campo('Resultado esperado', pl.resultado) +
      '</div></div>' +
      campo('Situación esperada después de la intervención', pl.situacion_final) +
      campo('Justificación de la prioridad', pl.justificacion_prioridad) +
      campo('Referencia normativa / técnica', pl.norma) +
      '<div class="fotos">' + bloqueFoto(p.foto_antes, 'ANTES') + bloqueFoto(p.foto_despues, 'DESPUÉS') + '</div>';
  }
  function pintarModal() {
    var n = modal.ids[modal.i];
    var p = datos.peligros.filter(function (x) { return x.numero === n; })[0];
    refActual = p.referencia_lamina || [];
    pendActual = !!p.evidencia_visual_pendiente;
    var d = $('modal');
    d.className = 'modal ' + claseCat(p.categoria);
    $('modal-titulo').textContent = (modal.tipo === 'plan' ? 'Plan de mejora ' : 'Peligro ') + p.numero + '. ' + p.nombre;
    $('modal-cuerpo').innerHTML = modal.tipo === 'plan' ? contenidoPlan(p) : contenidoPeligro(p);
    $('modal-cuerpo').scrollTop = 0;
    $('modal-ant').disabled = modal.i === 0;
    $('modal-sig').disabled = modal.i === modal.ids.length - 1;
  }
  function abrirModal(tipo, n) {
    var L = tipo === 'plan' ? listaPlan() : listaPeligros();
    modal.tipo = tipo; modal.ids = L.map(function (p) { return p.numero; });
    modal.i = Math.max(0, modal.ids.indexOf(n));
    modal.lastFocus = document.activeElement;
    pintarModal();
    if (!$('modal').open) $('modal').showModal();
  }
  function abrirFichaPlan(n) {
    est.plan = { cat: 'Todas', prio: 'Todas', texto: '', modo: est.plan.modo };
    $('bus-plan').value = '';
    pintarFiltrosPlan(); pintarPlan();
    abrirModal('plan', n);
  }
  $('modal-cerrar').addEventListener('click', function () { $('modal').close(); });
  $('modal').addEventListener('click', function (e) { if (e.target === this) this.close(); });
  $('modal').addEventListener('close', function () { if (modal.lastFocus && modal.lastFocus.focus) modal.lastFocus.focus(); });
  $('modal-ant').addEventListener('click', function () { if (modal.i > 0) { modal.i--; pintarModal(); } });
  $('modal-sig').addEventListener('click', function () { if (modal.i < modal.ids.length - 1) { modal.i++; pintarModal(); } });
  $('modal-cuerpo').addEventListener('click', function (e) {
    var a = e.target.closest('[data-ir-plan]');
    if (!a) return;
    e.preventDefault();
    var n = parseInt(a.getAttribute('data-ir-plan'), 10);
    est.plan = { cat: 'Todas', prio: 'Todas', texto: '', modo: est.plan.modo };
    $('bus-plan').value = '';
    pintarFiltrosPlan(); pintarPlan();
    abrirModal('plan', n);
  });

  /* ---------- Flujogramas con visor ---------- */
  var flujo = { id: null, vista: 0, zoom: 1, ajustar: true };
  function pintarSelectorFlujo() {
    chips($('sel-flujo'), datos.flujogramas.map(function (f) { return { valor: f.id, etiqueta: 'Escenario ' + f.id + ' · ' + f.titulo, n: '' }; }), flujo.id);
    // n vacío: quitar el <small> vacío
    $('sel-flujo').querySelectorAll('small').forEach(function (s) { s.remove(); });
  }
  function pintarFlujo() {
    var f = datos.flujogramas.filter(function (x) { return x.id === flujo.id; })[0];
    $('flujo-detalle').innerHTML =
      '<div class="flujo-info"><div class="panel"><h2>Escenario ' + f.id + ' · ' + esc(f.titulo) + '</h2><p>' + esc(f.resumen) + '</p>' +
        '<p><strong>Inicio:</strong> ' + esc(f.inicio) + ' &nbsp;·&nbsp; <strong>Fin:</strong> ' + esc(f.fin) + '</p>' +
        '<h3>Decisiones SÍ/NO</h3><ul>' + f.decisiones.map(function (d) { return '<li>' + esc(d) + '</li>'; }).join('') + '</ul>' +
        '<details class="pasos"><summary>Resumen en texto de los pasos</summary><ol>' + f.pasos.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('') + '</ol></details></div>' +
        '<div><div class="panel prohib"><h3>Prohibiciones clave</h3><ul>' + f.prohibiciones.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('') + '</ul></div>' +
        '<div class="panel" style="margin-top:14px"><h3>Actores (carriles)</h3><div class="carriles">' + f.carriles.map(function (c) { return '<span>' + esc(c) + '</span>'; }).join('') + '</div></div></div></div>' +
      '<div class="visor" id="visor"><div class="visor-bar" id="visor-bar"></div><div class="visor-area" id="visor-area"><img id="visor-img" alt=""></div>' +
      '<p class="visor-ayuda">Arrastra para mover el diagrama · Ctrl + rueda del ratón para acercar · En el celular usa los botones + y − . Los detalles 1 y 2 muestran el diagrama por partes, más grande.</p></div>';
    pintarBarraVisor(f);
    cargarVista(f);
  }
  function pintarBarraVisor(f) {
    var v = f.vistas[flujo.vista];
    $('visor-bar').innerHTML =
      f.vistas.map(function (x, i) { return '<button type="button" class="chip" data-vista="' + i + '" aria-pressed="' + (i === flujo.vista) + '">' + esc(x.nombre) + '</button>'; }).join('') +
      '<span class="sp"></span>' +
      '<button type="button" class="btn" data-z="-" aria-label="Alejar">−</button><span class="zoom" id="zoom-txt">' + Math.round(flujo.zoom * 100) + '%</span><button type="button" class="btn" data-z="+" aria-label="Acercar">+</button>' +
      '<button type="button" class="btn" data-z="fit">Ajustar</button><button type="button" class="btn" data-z="100">100%</button>' +
      '<button type="button" class="btn" data-z="full" id="btn-full">Pantalla completa</button>' +
      '<a class="btn" href="' + esc(v.archivo) + '" target="_blank" rel="noopener" style="text-decoration:none">Abrir en pestaña</a>' +
      '<a class="btn" href="' + esc(v.archivo) + '" download style="text-decoration:none">Descargar SVG</a>';
  }
  function cargarVista(f) {
    var img = $('visor-img');
    var v = f.vistas[flujo.vista];
    img.alt = 'Flujograma ' + f.titulo + ' – ' + v.nombre + ' (diagrama con carriles, actividades, decisiones SÍ/NO, inicio y fin)';
    img.onload = function () { if (flujo.ajustar) ajustar(); else aplicarZoom(flujo.zoom); };
    img.onerror = function () { $('visor-area').innerHTML = '<p class="error">No se pudo cargar ' + esc(v.archivo) + '.</p>'; };
    img.src = v.archivo;
  }
  function aplicarZoom(z) {
    var img = $('visor-img');
    if (!img || !img.naturalWidth) return;
    flujo.zoom = Math.min(4, Math.max(0.1, z));
    img.style.width = Math.round(img.naturalWidth * flujo.zoom) + 'px';
    var t = $('zoom-txt'); if (t) t.textContent = Math.round(flujo.zoom * 100) + '%';
  }
  function ajustar() {
    var img = $('visor-img'), area = $('visor-area');
    if (!img || !img.naturalWidth) return;
    flujo.ajustar = true;
    aplicarZoom((area.clientWidth - 4) / img.naturalWidth);
    area.scrollLeft = 0; area.scrollTop = 0;
  }
  function pantallaCompleta(on) {
    var v = $('visor');
    v.classList.toggle('pantalla', on);
    document.body.classList.toggle('sin-scroll', on);
    var b = $('btn-full'); if (b) b.textContent = on ? 'Cerrar pantalla completa' : 'Pantalla completa';
    if (flujo.ajustar) ajustar();
  }
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && $('visor') && $('visor').classList.contains('pantalla')) pantallaCompleta(false);
  });
  $('flujo-detalle').addEventListener('click', function (e) {
    var f = datos.flujogramas.filter(function (x) { return x.id === flujo.id; })[0];
    var b = e.target.closest('button'); if (!b) return;
    if (b.hasAttribute('data-vista')) {
      flujo.vista = parseInt(b.getAttribute('data-vista'), 10); flujo.ajustar = true;
      pintarBarraVisor(f); cargarVista(f); return;
    }
    var z = b.getAttribute('data-z'); if (!z) return;
    if (z === '+') { flujo.ajustar = false; aplicarZoom(flujo.zoom * 1.25); }
    else if (z === '-') { flujo.ajustar = false; aplicarZoom(flujo.zoom / 1.25); }
    else if (z === 'fit') ajustar();
    else if (z === '100') { flujo.ajustar = false; aplicarZoom(1); }
    else if (z === 'full') pantallaCompleta(!$('visor').classList.contains('pantalla'));
  });
  // Arrastrar para mover (ratón) y Ctrl + rueda para acercar
  (function () {
    var drag = null;
    $('flujo-detalle').addEventListener('pointerdown', function (e) {
      var a = e.target.closest('#visor-area');
      if (!a || e.pointerType !== 'mouse' || e.button !== 0) return;
      drag = { x: e.clientX, y: e.clientY, sl: a.scrollLeft, st: a.scrollTop, a: a };
      a.classList.add('arrastrando'); e.preventDefault();
    });
    window.addEventListener('pointermove', function (e) {
      if (!drag) return;
      drag.a.scrollLeft = drag.sl - (e.clientX - drag.x); drag.a.scrollTop = drag.st - (e.clientY - drag.y);
    });
    window.addEventListener('pointerup', function () { if (drag) { drag.a.classList.remove('arrastrando'); drag = null; } });
    $('flujo-detalle').addEventListener('wheel', function (e) {
      if (!e.ctrlKey || !e.target.closest('#visor-area')) return;
      e.preventDefault(); flujo.ajustar = false; aplicarZoom(flujo.zoom * (e.deltaY < 0 ? 1.15 : 1 / 1.15));
    }, { passive: false });
  })();
  $('sel-flujo').addEventListener('click', function (e) {
    var b = e.target.closest('.chip'); if (!b) return;
    flujo.id = b.getAttribute('data-v'); flujo.vista = 0; flujo.ajustar = true;
    pintarSelectorFlujo(); pintarFlujo();
  });
  window.addEventListener('resize', function () { if (flujo.ajustar && $('visor-img') && $('visor-img').naturalWidth) ajustar(); });

  /* ---------- Eventos de filtros y buscadores ---------- */
  $('fil-peligros').addEventListener('click', function (e) { var b = e.target.closest('.chip'); if (!b) return; est.peligros.cat = b.getAttribute('data-v'); pintarFiltrosPeligros(); pintarPeligros(); });
  $('area-peligros').addEventListener('change', function () { est.peligros.area = this.value; pintarPeligros(); });
  $('bus-peligros').addEventListener('input', function () { est.peligros.texto = this.value; pintarPeligros(); });
  $('fil-plan-cat').addEventListener('click', function (e) { var b = e.target.closest('.chip'); if (!b) return; est.plan.cat = b.getAttribute('data-v'); pintarFiltrosPlan(); pintarPlan(); });
  $('fil-plan-prio').addEventListener('click', function (e) { var b = e.target.closest('.chip'); if (!b) return; est.plan.prio = b.getAttribute('data-v'); pintarFiltrosPlan(); pintarPlan(); });
  $('bus-plan').addEventListener('input', function () { est.plan.texto = this.value; pintarPlan(); });
  $('modo-fichas').addEventListener('click', function () { est.plan.modo = 'fichas'; pintarPlan(); });
  $('modo-tabla').addEventListener('click', function () { est.plan.modo = 'tabla'; pintarPlan(); });
  function abrirDesdeClick(e) {
    var t = e.target.closest('[data-abrir]'); if (!t) return;
    abrirModal(t.getAttribute('data-abrir'), parseInt(t.getAttribute('data-n'), 10));
  }
  $('lista-peligros').addEventListener('click', abrirDesdeClick);
  $('lista-plan').addEventListener('click', abrirDesdeClick);
  $('tabla-plan').addEventListener('click', abrirDesdeClick);
  $('tabla-plan').addEventListener('keydown', function (e) { if (e.key === 'Enter') abrirDesdeClick(e); });

  /* ---------- Carga de datos ---------- */
  function errorVista(msg) {
    ['lista-peligros', 'lista-plan', 'flujo-detalle'].forEach(function (id) {
      $(id).innerHTML = '<p class="error" style="grid-column:1/-1">' + esc(msg) + '</p>';
    });
  }
  function iniciar(d) {
    datos = d;
    var areas = Object.keys(contar(d.peligros, function (p) { return p.area; }));
    $('area-peligros').innerHTML = '<option value="Todas">Todas las áreas</option>' + areas.map(function (a) { return '<option>' + esc(a) + '</option>'; }).join('');
    flujo.id = d.flujogramas[0].id;
    pintarFiltrosPeligros(); pintarPeligros();
    pintarFiltrosPlan(); pintarPlan();
    pintarSelectorFlujo(); pintarFlujo();
    pintarInicio();
    if (window.SST_ACT5) window.SST_ACT5.init(d, { abrirFicha: abrirFichaPlan, totalGlosario: function () { return totalGlosario; } });
  }
  mostrarRuta();
  Promise.all([
    fetch(RUTA_GLOSARIO).then(function (r) { return r.json(); }).then(function (g) { totalGlosario = Array.isArray(g) ? g.length : null; }).catch(function () {}),
    fetch(RUTA_DATOS).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
  ]).then(function (res) { iniciar(res[1]); }).catch(function (err) {
    errorDatos = 'No se pudo cargar ' + RUTA_DATOS + ' (' + err.message + '). ' + (location.protocol === 'file:'
      ? 'Abre la aplicación con un servidor local: en esta carpeta ejecuta "python -m http.server 8000" y entra a http://localhost:8000/glosario_sst.html.'
      : 'Verifica que la carpeta "datos" esté junto a glosario_sst.html.');
    errorVista(errorDatos); pintarInicio();
    if (window.SST_ACT5) window.SST_ACT5.errorDatos(errorDatos);
  });
})();