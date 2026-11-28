(function () {
  'use strict';

  var RUTA_JSON = 'glosario_sst.json';

  // Iconos en SVG (24x24, trazo). La clave coincide con el campo "icono" del JSON.
  var ICONOS = {
    'shield-check': '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M8.5 12l2.5 2.5 4.5-5"/>',
    'alert-triangle': '<path d="M12 3L2 21h20z"/><path d="M12 10v5M12 18v.5"/>',
    'bar-chart': '<path d="M4 20V10M10 20V4M16 20v-8M22 20H2"/>',
    'zap': '<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>',
    'activity': '<path d="M3 12h4l3-8 4 16 3-8h4"/>',
    'bandage': '<rect x="2" y="9" width="20" height="6" rx="3" transform="rotate(-45 12 12)"/><path d="M10.5 10.5l3 3M9.5 13.5h.01M14.5 10.5h.01"/>',
    'alert-circle': '<circle cx="12" cy="12" r="9"/><path d="M12 7v6M12 16.5v.5"/>',
    'stethoscope': '<path d="M6 3v6a4 4 0 008 0V3"/><path d="M10 13v2a5 5 0 0010 0v-2"/><circle cx="20" cy="11" r="2"/>',
    'user-x': '<circle cx="9" cy="8" r="4"/><path d="M2 21c0-4 3-6 7-6s7 2 7 6"/><path d="M17 8l5 5M22 8l-5 5"/>',
    'plug': '<path d="M9 2v5M15 2v5M6 7h12v4a6 6 0 01-12 0z"/><path d="M12 17v5"/>',
    'search': '<circle cx="11" cy="11" r="7"/><path d="M21 21l-5-5"/>',
    'scale': '<path d="M12 3v18M5 21h14M5 7h14"/><path d="M5 7l-3 7a3 3 0 006 0zM19 7l-3 7a3 3 0 006 0z"/>',
    'table': '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M3 15h18M9 3v18M15 3v18"/>',
    'accessibility': '<circle cx="12" cy="4" r="2"/><path d="M5 8h14M12 8v6M9 21l3-7 3 7"/>',
    'armchair': '<path d="M5 11V8a3 3 0 013-3h8a3 3 0 013 3v3"/><path d="M3 13a2 2 0 014 0v3h10v-3a2 2 0 014 0v6H3z"/><path d="M6 19v2M18 19v2"/>',
    'brain': '<path d="M9 4a3 3 0 00-3 3 3 3 0 00-2 5 3 3 0 002 5 3 3 0 006 1V4a3 3 0 00-3 0z"/><path d="M15 4a3 3 0 013 3 3 3 0 012 5 3 3 0 01-2 5 3 3 0 01-6 1"/>',
    'eye': '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    'hand': '<path d="M8 13V5a1.5 1.5 0 013 0v6M11 11V3.5a1.5 1.5 0 013 0V11M14 11V5a1.5 1.5 0 013 0v8a6 6 0 01-6 6h-1a5 5 0 01-4-2l-3-4a1.5 1.5 0 012-2l2 2"/>',
    'message-circle': '<path d="M21 12a8 8 0 01-11.5 7.2L4 20l1-4.5A8 8 0 1121 12z"/>',
    'gauge': '<path d="M4 18a8 8 0 1116 0"/><path d="M12 18l4-6"/>',
    'layers': '<path d="M12 3L2 8l10 5 10-5z"/><path d="M2 13l10 5 10-5"/>',
    'pause-circle': '<circle cx="12" cy="12" r="9"/><path d="M10 8v8M14 8v8"/>',
    'users': '<circle cx="9" cy="8" r="3.5"/><circle cx="17" cy="9" r="2.5"/><path d="M2 20c0-4 3-6 7-6s7 2 7 6M16 14c3 0 6 1.5 6 5"/>',
    'heart': '<path d="M12 21s-8-5-8-11a4.5 4.5 0 018-3 4.5 4.5 0 018 3c0 6-8 11-8 11z"/>',
    'siren': '<path d="M7 18v-6a5 5 0 0110 0v6M5 18h14M12 2v2M3 5l1.5 1.5M21 5l-1.5 1.5M8 21h8"/>',
    'log-out': '<path d="M9 21H5V3h4M16 17l5-5-5-5M21 12H9"/>',
    'hard-hat': '<path d="M3 17h18v3H3z"/><path d="M5 17a7 7 0 0114 0M12 5v5M9 7v3M15 7v3"/>',
    'pyramid': '<path d="M12 3L3 21h18z"/><path d="M7.5 14h9M10 8.5h4"/>',
    'heart-pulse': '<path d="M12 21s-8-5-8-11a4.5 4.5 0 018-3 4.5 4.5 0 018 3c0 6-8 11-8 11z"/><path d="M6 12h3l2-3 2 5 2-2h3"/>',
    'graduation-cap': '<path d="M2 9l10-5 10 5-10 5z"/><path d="M6 11.5V16c0 1.5 3 3 6 3s6-1.5 6-3v-4.5M22 9v6"/>'
  };
  var ICONO_DEFECTO = '<circle cx="12" cy="12" r="9"/><path d="M12 8v4M12 16v.5"/>';

  var estado = { datos: [], categoria: 'Todas', texto: '' };
  var el = {
    tarjetas: document.getElementById('tarjetas'),
    filtros: document.getElementById('filtros'),
    buscador: document.getElementById('buscador'),
    contador: document.getElementById('contador'),
    vacio: document.getElementById('vacio'),
    error: document.getElementById('error')
  };

  function sinTildes(s) {
    return String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  }
  function escapar(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  // Resalta la búsqueda ignorando tildes y mayúsculas, sin romper el HTML.
  function resaltar(texto) {
    var seguro = escapar(texto);
    var q = estado.texto.trim();
    if (!q || /^\d+$/.test(q)) return seguro; // búsqueda numérica: sin resaltar
    var plano = sinTildes(texto), qp = sinTildes(q);
    var res = '', i = 0, j;
    while ((j = plano.indexOf(qp, i)) !== -1) {
      res += escapar(texto.slice(i, j)) + '<mark>' + escapar(texto.slice(j, j + qp.length)) + '</mark>';
      i = j + qp.length;
    }
    return res + escapar(texto.slice(i));
  }

  function coincide(t) {
    if (estado.categoria !== 'Todas' && t.categoria !== estado.categoria) return false;
    var q = sinTildes(estado.texto.trim());
    if (!q) return true;
    // Búsqueda numérica: coincidencia exacta con el número (id) del término.
    if (/^\d+$/.test(q)) return t.id === parseInt(q, 10);
    var pajar = sinTildes([t.termino, t.definicion, t.ejemplo, t.consecuencia, t.medida_control, t.categoria].join(' '));
    return q.split(/\s+/).every(function (p) { return pajar.indexOf(p) !== -1; });
  }

  function tarjeta(t) {
    var tipo = t.tipo_definicion || '';
    var clase = sinTildes(tipo);
    var etiquetaTipo = tipo ? '<span class="tag ' + escapar(clase) + '">Definición ' + escapar(tipo) + '</span>' : '';
    var base = t.base_normativa ? '<p class="base"><strong>Base:</strong> ' + escapar(t.base_normativa) + '</p>' : '';
    return '<article class="card" id="termino-' + t.id + '">' +
      '<div class="card-head">' +
        '<div class="icon"><svg viewBox="0 0 24 24" aria-hidden="true">' + (ICONOS[t.icono] || ICONO_DEFECTO) + '</svg></div>' +
        '<div><span class="num">Término ' + t.id + ' de 30</span><h2>' + resaltar(t.termino) + '</h2>' +
        '<div class="meta"><span class="tag">' + escapar(t.categoria) + '</span>' + etiquetaTipo + '</div></div>' +
      '</div>' +
      '<p class="def">' + resaltar(t.definicion) + '</p>' +
      '<div class="blk ej"><h3>Ejemplo en la empresa</h3><p>' + resaltar(t.ejemplo) + '</p></div>' +
      '<div class="blk co"><h3>Consecuencia posible</h3><p>' + resaltar(t.consecuencia) + '</p></div>' +
      '<div class="blk me"><h3>Medida de control</h3><p>' + resaltar(t.medida_control) + '</p></div>' +
      base +
    '</article>';
  }

  function pintar() {
    var lista = estado.datos.filter(coincide);
    el.tarjetas.innerHTML = lista.map(tarjeta).join('');
    el.vacio.hidden = lista.length !== 0;
    if (!el.vacio.dataset.base) el.vacio.dataset.base = el.vacio.textContent;
    el.vacio.textContent = /^\d+$/.test(estado.texto.trim())
      ? 'No se encontró ningún término con ese número' + (estado.categoria !== 'Todas' ? ' en la categoría seleccionada.' : '.')
      : el.vacio.dataset.base;
    el.contador.textContent = 'Mostrando ' + lista.length + ' de ' + estado.datos.length + ' términos' +
      (estado.categoria !== 'Todas' ? ' · ' + estado.categoria : '');
  }

  function pintarFiltros() {
    var cuenta = {};
    estado.datos.forEach(function (t) { cuenta[t.categoria] = (cuenta[t.categoria] || 0) + 1; });
    var cats = ['Todas'].concat(Object.keys(cuenta));
    el.filtros.innerHTML = cats.map(function (c) {
      var n = c === 'Todas' ? estado.datos.length : cuenta[c];
      return '<button type="button" class="chip" data-cat="' + escapar(c) + '" aria-pressed="' + (c === estado.categoria) + '">' +
        escapar(c) + '<small>' + n + '</small></button>';
    }).join('');
  }

  el.filtros.addEventListener('click', function (e) {
    var b = e.target.closest('.chip');
    if (!b) return;
    estado.categoria = b.getAttribute('data-cat');
    pintarFiltros();
    pintar();
  });
  el.buscador.addEventListener('input', function () {
    estado.texto = el.buscador.value;
    pintar();
  });

  function mostrarError(msg) {
    el.error.hidden = false;
    el.error.textContent = msg;
  }

  function cargar(datos) {
    if (!Array.isArray(datos)) throw new Error('El JSON no contiene una lista de términos.');
    estado.datos = datos;
    el.error.hidden = true;
    pintarFiltros();
    pintar();
  }

  // Plan B cuando el navegador bloquea fetch con file:// (doble clic sobre el HTML):
  // el usuario elige glosario_sst.json y se lee desde el disco.
  function ofrecerSelectorLocal() {
    var p = document.createElement('p');
    var lbl = document.createElement('label');
    lbl.textContent = 'O selecciona el archivo glosario_sst.json: ';
    var inp = document.createElement('input');
    inp.type = 'file';
    inp.accept = '.json,application/json';
    inp.addEventListener('change', function () {
      var f = inp.files && inp.files[0];
      if (!f) return;
      var fr = new FileReader();
      fr.onload = function () {
        try { cargar(JSON.parse(fr.result)); }
        catch (e) { mostrarError('El archivo seleccionado no es un JSON válido: ' + e.message); }
      };
      fr.readAsText(f, 'utf-8');
    });
    lbl.appendChild(inp);
    p.appendChild(lbl);
    el.error.appendChild(p);
  }

  fetch(RUTA_JSON)
    .then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    })
    .then(cargar)
    .catch(function (err) {
      var local = location.protocol === 'file:';
      mostrarError('No se pudo cargar ' + RUTA_JSON + ' (' + err.message + '). ' +
        (local ? 'Si abriste la página con doble clic, el navegador bloquea la lectura automática del JSON. Usa un servidor local (por ejemplo "python -m http.server" y abre http://localhost:8000/glosario_sst.html).' :
        'Verifica que el archivo esté en la misma carpeta que glosario_sst.html.'));
      if (local) ofrecerSelectorLocal();
    });
})();