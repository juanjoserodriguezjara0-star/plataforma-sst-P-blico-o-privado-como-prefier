/* Plataforma SST – Actividad 5.
   Módulos: matriz de peligros, pausas activas, temporizador de fatiga, galería antes/después,
   puesto de trabajo ideal, lista de chequeo QA e información del proyecto.
   Se carga antes de app.js y se conecta con él mediante window.SST_ACT5 (init / alMostrar).
   Datos propios: datos/actividad5.json. Los datos de peligros vienen de datos/actividad4.json (los pasa app.js). */
(function () {
  'use strict';

  var RUTA_DATOS5 = 'datos/actividad5.json';
  var $ = function (id) { return document.getElementById(id); };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function sinTildes(s) { return String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase(); }
  function slug(s) { return sinTildes(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function mmss(seg) { seg = Math.max(0, Math.ceil(seg)); var h = Math.floor(seg / 3600), m = Math.floor((seg % 3600) / 60), s = seg % 60; return (h ? h + ':' + pad2(m) : m) + ':' + pad2(s); }
  function guardar(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* almacenamiento no disponible */ } }
  function leer(k, def) { try { var v = localStorage.getItem(k); return v == null ? def : JSON.parse(v); } catch (e) { return def; } }
  function hoy() { var d = new Date(); return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }

  var D5 = null;      // datos/actividad5.json
  var D4 = null;      // datos/actividad4.json
  var API = null;     // utilidades de app.js
  var rutaVista = 'inicio';

  /* ---------- Iconos del menú ---------- */
  var ICONOS = {
    home: '<path d="M4 11l8-7 8 7"/><path d="M6 10v10h12V10"/>',
    matriz: '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M4 10h16M4 15h16M10 4v16"/>',
    pausas: '<circle cx="12" cy="6" r="2.4"/><path d="M12 9v5l-3 5M12 14l3 5M7 11l5-2 5 2"/>',
    reloj: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l3 2M9 3h6"/>',
    galeria: '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="10" r="1.6"/><path d="M4 18l5-5 4 4 3-3 4 4"/>',
    libro: '<path d="M5 4h10a3 3 0 013 3v13H8a3 3 0 01-3-3z"/><path d="M5 17a3 3 0 013-3h10"/>',
    silla: '<path d="M8 4h6l1 8H8zM6 12h12M12 12v5M7 20h10M9 17l-2 3M15 17l2 3"/>',
    check: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 9l2 2 3-4M8 16h8"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>'
  };
  function pintarIconosMenu() {
    document.querySelectorAll('.menu-lista i[data-ico]').forEach(function (i) {
      i.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + (ICONOS[i.getAttribute('data-ico')] || '') + '</svg>';
    });
  }

  /* =====================================================================
     TEMPORIZADOR DE FATIGA (estado global: no se reinicia al cambiar de módulo)
     ===================================================================== */
  var CFG_DEF = { visualMin: 20, descVisualSeg: 20, pausaMin: 60, pausaDurMin: 5, sonido: false, notif: false };
  var LIM = { visualMin: [1, 120], descVisualSeg: [5, 120], pausaMin: [5, 240], pausaDurMin: [1, 30] };
  var tm = {
    cfg: Object.assign({}, CFG_DEF, leer('sst.timer.cfg', {})),
    activo: false, enPausaUsuario: false,
    inicio: 0, pausadoDesde: 0, acumPausado: 0,
    sigVisual: 0, sigPausa: 0, restVisual: 0, restPausa: 0,
    alertaVisual: null, alertaPausa: null,      // {desde}
    descVisual: null, pausaActiva: null,        // {fin, restante}
    stats: leer('sst.timer.stats', null),
    errorCfg: ''
  };
  if (!tm.stats || tm.stats.fecha !== hoy()) tm.stats = { fecha: hoy(), visuales: 0, pausas: 0, omitidas: 0, rutinas: 0 };
  function guardarStats() { guardar('sst.timer.stats', tm.stats); }

  function pitar() {
    if (!tm.cfg.sonido) return;
    try {
      var AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      var c = new AC(), o = c.createOscillator(), g = c.createGain();
      o.type = 'sine'; o.frequency.value = 660; g.gain.value = 0.06;
      o.connect(g); g.connect(c.destination); o.start(); o.stop(c.currentTime + 0.25);
      setTimeout(function () { c.close(); }, 600);
    } catch (e) { /* sin audio */ }
  }
  function notificar(titulo, cuerpo) {
    if (!tm.cfg.notif || !('Notification' in window) || Notification.permission !== 'granted') return;
    try { new Notification(titulo, { body: cuerpo }); } catch (e) { /* ignorar */ }
  }
  function aviso(texto) {
    var cont = $('alertas'); if (!cont) return;
    var d = document.createElement('div');
    d.className = 'toast'; d.setAttribute('role', 'status'); d.textContent = texto;
    cont.appendChild(d);
    setTimeout(function () { if (d.parentNode) d.parentNode.removeChild(d); }, 6000);
  }

  function tmIniciar() {
    var t = Date.now();
    tm.activo = true; tm.enPausaUsuario = false; tm.inicio = t; tm.acumPausado = 0;
    tm.sigVisual = t + tm.cfg.visualMin * 60000; tm.sigPausa = t + tm.cfg.pausaMin * 60000;
    tm.alertaVisual = tm.alertaPausa = tm.descVisual = tm.pausaActiva = null;
    pintarAlertas(); tmPintar();
  }
  function tmPausar() {
    if (!tm.activo || tm.enPausaUsuario) return;
    var t = Date.now();
    tm.enPausaUsuario = true; tm.pausadoDesde = t;
    tm.restVisual = tm.sigVisual - t; tm.restPausa = tm.sigPausa - t;
    if (tm.descVisual) tm.descVisual.restante = tm.descVisual.fin - t;
    if (tm.pausaActiva) tm.pausaActiva.restante = tm.pausaActiva.fin - t;
    tmPintar();
  }
  function tmReanudar() {
    if (!tm.activo || !tm.enPausaUsuario) return;
    var t = Date.now();
    tm.enPausaUsuario = false; tm.acumPausado += t - tm.pausadoDesde;
    tm.sigVisual = t + tm.restVisual; tm.sigPausa = t + tm.restPausa;
    if (tm.descVisual) tm.descVisual.fin = t + tm.descVisual.restante;
    if (tm.pausaActiva) tm.pausaActiva.fin = t + tm.pausaActiva.restante;
    tmPintar();
  }
  function tmReiniciar() {
    tm.activo = false; tm.enPausaUsuario = false;
    tm.alertaVisual = tm.alertaPausa = tm.descVisual = tm.pausaActiva = null;
    pintarAlertas(); tmPintar();
  }
  function iniciarDescansoVisual() {
    tm.alertaVisual = null;
    tm.descVisual = { fin: Date.now() + tm.cfg.descVisualSeg * 1000 };
    pintarAlertas(); tmPintar();
  }
  function iniciarPausaActiva() {
    tm.alertaPausa = null; tm.alertaVisual = null; tm.descVisual = null;
    tm.pausaActiva = { fin: Date.now() + tm.cfg.pausaDurMin * 60000 };
    pintarAlertas(); tmPintar();
  }
  function posponerPausa() {
    tm.alertaPausa = null; tm.sigPausa = Date.now() + 5 * 60000;
    aviso('Pausa activa pospuesta 5 minutos.'); pintarAlertas(); tmPintar();
  }
  function omitirAlerta(tipo) {
    var t = Date.now();
    tm.stats.omitidas++; guardarStats();
    if (tipo === 'visual') { tm.alertaVisual = null; tm.sigVisual = t + tm.cfg.visualMin * 60000; }
    else { tm.alertaPausa = null; tm.sigPausa = t + tm.cfg.pausaMin * 60000; }
    pintarAlertas(); tmPintar();
  }
  function tmAplicarConfig(nueva) {
    var errores = [];
    Object.keys(LIM).forEach(function (k) {
      var v = Number(nueva[k]);
      if (!isFinite(v) || Math.floor(v) !== v || v < LIM[k][0] || v > LIM[k][1]) errores.push(k);
      nueva[k] = v;
    });
    if (errores.length) {
      var nombres = { visualMin: 'Recordatorio visual (1 a 120 min)', descVisualSeg: 'Descanso visual (5 a 120 s)', pausaMin: 'Pausa activa cada (5 a 240 min)', pausaDurMin: 'Duración de la pausa (1 a 30 min)' };
      tm.errorCfg = 'Revisa estos valores (enteros dentro del rango): ' + errores.map(function (k) { return nombres[k]; }).join('; ') + '.';
      return false;
    }
    tm.errorCfg = '';
    tm.cfg = Object.assign({}, tm.cfg, nueva); guardar('sst.timer.cfg', tm.cfg);
    if (tm.activo && !tm.enPausaUsuario) {
      var t = Date.now(); tm.sigVisual = t + tm.cfg.visualMin * 60000; tm.sigPausa = t + tm.cfg.pausaMin * 60000;
    } else if (tm.activo) { tm.restVisual = tm.cfg.visualMin * 60000; tm.restPausa = tm.cfg.pausaMin * 60000; }
    return true;
  }

  function tmTick() {
    var t = Date.now();
    if (tm.stats.fecha !== hoy()) { tm.stats = { fecha: hoy(), visuales: 0, pausas: 0, omitidas: 0, rutinas: 0 }; guardarStats(); }
    if (tm.activo && !tm.enPausaUsuario) {
      if (tm.pausaActiva) {
        if (t >= tm.pausaActiva.fin) {
          tm.pausaActiva = null; tm.stats.pausas++; guardarStats();
          tm.sigVisual = t + tm.cfg.visualMin * 60000; tm.sigPausa = t + tm.cfg.pausaMin * 60000;
          aviso('Pausa activa completada. ¡Buen trabajo! El temporizador continúa.'); pitar(); pintarAlertas();
        }
      } else {
        if (tm.descVisual && t >= tm.descVisual.fin) {
          tm.descVisual = null; tm.stats.visuales++; guardarStats();
          tm.sigVisual = t + tm.cfg.visualMin * 60000;
          aviso('Descanso visual completado.'); pitar(); pintarAlertas();
        }
        if (tm.alertaVisual && t - tm.alertaVisual.desde > 60000) { omitirAlerta('visual'); }  // no insiste
        if (tm.alertaPausa && t - tm.alertaPausa.desde > 300000) { omitirAlerta('pausa'); }
        if (!tm.alertaPausa && !tm.pausaActiva && t >= tm.sigPausa) {
          tm.alertaPausa = { desde: t }; tm.alertaVisual = null; tm.descVisual = null;
          notificar('Pausa activa', 'Han pasado ' + tm.cfg.pausaMin + ' minutos. Es hora de una pausa activa de ' + tm.cfg.pausaDurMin + ' min.'); pitar(); pintarAlertas();
        } else if (!tm.alertaVisual && !tm.alertaPausa && !tm.descVisual && t >= tm.sigVisual) {
          tm.alertaVisual = { desde: t };
          notificar('Descanso visual 20-20-20', 'Mira un punto lejano durante ' + tm.cfg.descVisualSeg + ' segundos.'); pitar(); pintarAlertas();
        }
      }
    }
    tmPintar();
  }

  function pintarAlertas() {
    var cont = $('alertas'); if (!cont) return;
    cont.querySelectorAll('.alerta').forEach(function (n) { n.parentNode.removeChild(n); });
    if (tm.alertaPausa) {
      var d = document.createElement('div'); d.className = 'alerta alerta-pausa'; d.setAttribute('role', 'alert');
      d.innerHTML = '<div><strong>Hora de una pausa activa</strong><span>Llevas ' + tm.cfg.pausaMin + ' minutos de trabajo. Haz una pausa de ' + tm.cfg.pausaDurMin + ' min para mover manos, cuello y vista.</span></div>' +
        '<div class="alerta-btns"><button type="button" class="btn" data-acc="pausa-iniciar">Iniciar pausa</button><button type="button" class="btn sec" data-acc="pausa-posponer">Posponer 5 min</button><button type="button" class="btn sec" data-acc="pausa-omitir">Omitir</button></div>';
      cont.insertBefore(d, cont.firstChild);
    } else if (tm.alertaVisual) {
      var v = document.createElement('div'); v.className = 'alerta alerta-visual'; v.setAttribute('role', 'alert');
      v.innerHTML = '<div><strong>Descanso visual 20-20-20</strong><span>Aparta la vista de la pantalla y mira un punto lejano (unos 6 m) durante ' + tm.cfg.descVisualSeg + ' segundos.</span></div>' +
        '<div class="alerta-btns"><button type="button" class="btn" data-acc="visual-iniciar">Empezar descanso</button><button type="button" class="btn sec" data-acc="visual-omitir">Omitir</button></div>';
      cont.insertBefore(v, cont.firstChild);
    }
  }
  if ($('alertas')) $('alertas').addEventListener('click', function (e) {
    var b = e.target.closest('[data-acc]'); if (!b) return;
    var a = b.getAttribute('data-acc');
    if (a === 'pausa-iniciar') { iniciarPausaActiva(); location.hash = '#/pausas'; }
    else if (a === 'pausa-posponer') posponerPausa();
    else if (a === 'pausa-omitir') omitirAlerta('pausa');
    else if (a === 'visual-iniciar') iniciarDescansoVisual();
    else if (a === 'visual-omitir') omitirAlerta('visual');
  });

  /* Estado resumido (se usa en barra superior, temporizador e inicio) */
  function tmEstado() {
    var t = tm.enPausaUsuario ? tm.pausadoDesde : Date.now();
    if (!tm.activo) return { clave: 'detenido', texto: 'Temporizador detenido' };
    if (tm.pausaActiva) return { clave: 'pausa-activa', texto: 'Pausa activa en curso', resta: (tm.enPausaUsuario ? tm.pausaActiva.restante : tm.pausaActiva.fin - t) / 1000 };
    if (tm.descVisual) return { clave: 'desc-visual', texto: 'Descanso visual en curso', resta: (tm.enPausaUsuario ? tm.descVisual.restante : tm.descVisual.fin - t) / 1000 };
    if (tm.alertaPausa) return { clave: 'alerta-pausa', texto: 'Hora de pausa activa' };
    if (tm.alertaVisual) return { clave: 'alerta-visual', texto: 'Hora del descanso visual' };
    var rv = (tm.enPausaUsuario ? tm.restVisual : tm.sigVisual - t) / 1000, rp = (tm.enPausaUsuario ? tm.restPausa : tm.sigPausa - t) / 1000;
    return { clave: tm.enPausaUsuario ? 'en-pausa' : 'trabajo', texto: tm.enPausaUsuario ? 'Temporizador en pausa' : 'Trabajando', restVisual: rv, restPausa: rp };
  }
  function tmTrabajoSeg() {
    if (!tm.activo) return 0;
    var t = tm.enPausaUsuario ? tm.pausadoDesde : Date.now();
    return Math.max(0, (t - tm.inicio - tm.acumPausado) / 1000);
  }

  function anillo(frac, texto, sub, color) {
    var r = 70, c = 2 * Math.PI * r, f = Math.min(1, Math.max(0, frac));
    return '<svg class="anillo" viewBox="0 0 180 180" role="img" aria-label="' + esc(sub + ': ' + texto) + '">' +
      '<circle cx="90" cy="90" r="' + r + '" fill="none" stroke="#e6ecf5" stroke-width="14"/>' +
      '<circle cx="90" cy="90" r="' + r + '" fill="none" stroke="' + color + '" stroke-width="14" stroke-linecap="round" stroke-dasharray="' + (c * f).toFixed(1) + ' ' + c.toFixed(1) + '" transform="rotate(-90 90 90)"/>' +
      '<text x="90" y="92" text-anchor="middle" class="anillo-t">' + esc(texto) + '</text><text x="90" y="116" text-anchor="middle" class="anillo-s">' + esc(sub) + '</text></svg>';
  }

  function tmPintar() {
    var e = tmEstado(), mini = $('mini-timer-txt'), mt = $('mini-timer');
    if (mini) {
      var txt;
      if (e.clave === 'trabajo' || e.clave === 'en-pausa') txt = 'Visual ' + mmss(e.restVisual) + ' · Pausa ' + mmss(e.restPausa) + (e.clave === 'en-pausa' ? ' (en pausa)' : '');
      else if (e.resta != null) txt = e.texto + ' ' + mmss(e.resta);
      else txt = e.texto;
      if (mini.textContent !== txt) mini.textContent = txt;
      mt.setAttribute('data-estado', e.clave);
    }
    if (rutaVista === 'temporizador') pintarPanelTimer(e);
    if (rutaVista === 'inicio') pintarEstadoPausas(e);
  }

  var panelListo = false;
  function pintarPanelTimer(e) {
    var p = $('timer-panel'); if (!p) return;
    if (!panelListo) { construirPanelTimer(); panelListo = true; }
    var tot = tm.cfg.pausaMin * 60, tv = tm.cfg.visualMin * 60;
    var a, b;
    if (e.clave === 'pausa-activa') { a = anillo(e.resta / (tm.cfg.pausaDurMin * 60), mmss(e.resta), 'Pausa activa', '#0a8f5b'); b = ''; }
    else if (e.clave === 'desc-visual') { a = anillo(e.resta / tm.cfg.descVisualSeg, mmss(e.resta), 'Descanso visual', '#0b5fff'); b = ''; }
    else if (e.restPausa != null) { a = anillo(e.restPausa / tot, mmss(e.restPausa), 'Próxima pausa activa', '#f28c00'); b = anillo(e.restVisual / tv, mmss(e.restVisual), 'Próximo descanso visual', '#0b5fff'); }
    else { a = anillo(0, mmss(tot), 'Pausa activa', '#f28c00'); b = anillo(0, mmss(tv), 'Descanso visual', '#0b5fff'); }
    $('timer-anillos').innerHTML = a + b;
    var est = $('timer-estado');
    est.textContent = e.texto + (e.clave === 'trabajo' || e.clave === 'en-pausa' ? ' · tiempo de trabajo ' + mmss(tmTrabajoSeg()) : '');
    est.setAttribute('data-estado', e.clave);
    $('t-iniciar').hidden = tm.activo;
    $('t-pausar').hidden = !tm.activo || tm.enPausaUsuario;
    $('t-reanudar').hidden = !(tm.activo && tm.enPausaUsuario);
    $('t-reiniciar').disabled = !tm.activo;
    $('timer-stats').innerHTML = '<div><b>' + tm.stats.visuales + '</b><span>descansos visuales hoy</span></div><div><b>' + tm.stats.pausas + '</b><span>pausas activas hoy</span></div><div><b>' + tm.stats.omitidas + '</b><span>alertas omitidas hoy</span></div>';
    var acc = $('timer-acciones');
    var html = '';
    if (e.clave === 'alerta-visual') html = '<button type="button" class="btn" data-acc="visual-iniciar">Empezar descanso visual</button>';
    else if (e.clave === 'alerta-pausa') html = '<button type="button" class="btn" data-acc="pausa-iniciar">Iniciar pausa activa</button>';
    else if (tm.activo && !tm.enPausaUsuario && !tm.pausaActiva && !tm.descVisual) html = '<button type="button" class="btn sec" data-acc="visual-ahora">Hacer descanso visual ahora</button><button type="button" class="btn sec" data-acc="pausa-ahora">Hacer pausa activa ahora</button>';
    if (acc.getAttribute('data-h') !== html) { acc.innerHTML = html; acc.setAttribute('data-h', html); }
  }
  function construirPanelTimer() {
    var c = tm.cfg;
    $('timer-panel').innerHTML =
      '<div class="panel timer-main">' +
        '<h2 class="sec-tit sin-m">Estado</h2><p id="timer-estado" class="timer-estado" role="status"></p>' +
        '<div id="timer-anillos" class="anillos"></div>' +
        '<div class="timer-btns"><button type="button" class="btn grande" id="t-iniciar">Iniciar</button><button type="button" class="btn grande" id="t-pausar" hidden>Pausar</button><button type="button" class="btn grande" id="t-reanudar" hidden>Reanudar</button><button type="button" class="btn sec grande" id="t-reiniciar">Reiniciar</button></div>' +
        '<div id="timer-acciones" class="timer-btns"></div>' +
        '<div id="timer-stats" class="timer-stats"></div>' +
        '<p class="nota-chica">El temporizador corre en esta ventana: sigue activo al cambiar de módulo, pero se detiene si cierras o recargas la página. Las alertas son visuales y no bloquean el uso de la aplicación.</p>' +
      '</div>' +
      '<form id="timer-cfg" class="panel timer-cfg" novalidate>' +
        '<h2 class="sec-tit sin-m">Configuración de intervalos</h2>' +
        '<label>Recordatorio visual cada (min)<input type="number" id="c-visualMin" min="1" max="120" step="1" value="' + c.visualMin + '"></label>' +
        '<label>Descanso visual de (segundos)<input type="number" id="c-descVisualSeg" min="5" max="120" step="1" value="' + c.descVisualSeg + '"></label>' +
        '<label>Pausa activa cada (min)<input type="number" id="c-pausaMin" min="5" max="240" step="1" value="' + c.pausaMin + '"></label>' +
        '<label>Duración de la pausa activa (min)<input type="number" id="c-pausaDurMin" min="1" max="30" step="1" value="' + c.pausaDurMin + '"></label>' +
        '<label class="chk"><input type="checkbox" id="c-sonido"' + (c.sonido ? ' checked' : '') + '> Sonido suave al avisar</label>' +
        '<label class="chk"><input type="checkbox" id="c-notif"' + (c.notif ? ' checked' : '') + '> Notificaciones del navegador (pedirá permiso)</label>' +
        '<p id="cfg-msg" class="cfg-msg" role="status"></p>' +
        '<div class="timer-btns"><button type="submit" class="btn" id="c-guardar">Guardar configuración</button><button type="button" class="btn sec" id="c-defecto">Valores sugeridos</button></div>' +
        '<p class="nota-chica">Valores sugeridos: recordatorio visual cada 20 min, descanso visual de 20 s, pausa activa cada 60 min y pausa de 5 min. Al guardar con el temporizador en marcha, los conteos se reinician con los nuevos valores.</p>' +
      '</form>';
    $('t-iniciar').addEventListener('click', tmIniciar);
    $('t-pausar').addEventListener('click', tmPausar);
    $('t-reanudar').addEventListener('click', tmReanudar);
    $('t-reiniciar').addEventListener('click', tmReiniciar);
    $('timer-acciones').addEventListener('click', function (ev) {
      var b = ev.target.closest('[data-acc]'); if (!b) return;
      var a = b.getAttribute('data-acc');
      if (a === 'visual-iniciar' || a === 'visual-ahora') iniciarDescansoVisual();
      else if (a === 'pausa-iniciar') { iniciarPausaActiva(); location.hash = '#/pausas'; }
      else if (a === 'pausa-ahora') { iniciarPausaActiva(); location.hash = '#/pausas'; }
    });
    $('timer-cfg').addEventListener('submit', function (ev) {
      ev.preventDefault();
      var ok = tmAplicarConfig({
        visualMin: $('c-visualMin').value, descVisualSeg: $('c-descVisualSeg').value,
        pausaMin: $('c-pausaMin').value, pausaDurMin: $('c-pausaDurMin').value
      });
      if (ok) {
        tm.cfg.sonido = $('c-sonido').checked; tm.cfg.notif = $('c-notif').checked; guardar('sst.timer.cfg', tm.cfg);
        if (tm.cfg.notif && 'Notification' in window && Notification.permission === 'default') Notification.requestPermission();
      }
      $('cfg-msg').textContent = ok ? 'Configuración guardada.' : tm.errorCfg;
      $('cfg-msg').className = 'cfg-msg ' + (ok ? 'ok' : 'mal');
      tmTick();
    });
    $('c-defecto').addEventListener('click', function () {
      $('c-visualMin').value = CFG_DEF.visualMin; $('c-descVisualSeg').value = CFG_DEF.descVisualSeg;
      $('c-pausaMin').value = CFG_DEF.pausaMin; $('c-pausaDurMin').value = CFG_DEF.pausaDurMin;
      $('cfg-msg').textContent = 'Se cargaron los valores sugeridos. Pulsa «Guardar configuración» para aplicarlos.'; $('cfg-msg').className = 'cfg-msg';
    });
  }

  function pintarEstadoPausas(e) {
    var p = $('estado-pausas'); if (!p) return;
    var det;
    if (e.restPausa != null) det = 'Próxima pausa activa en <b>' + mmss(e.restPausa) + '</b> · próximo descanso visual en <b>' + mmss(e.restVisual) + '</b>';
    else if (e.resta != null) det = e.texto + ': <b>' + mmss(e.resta) + '</b>';
    else det = e.clave === 'detenido' ? 'El temporizador está detenido. Inícialo para recibir recordatorios.' : e.texto;
    var h = '<h3>Pausas activas y fatiga</h3><p class="panel-estado" data-estado="' + e.clave + '">' + esc(e.texto) + '</p><p>' + det + '</p>' +
      '<p class="mut">Hoy: ' + tm.stats.pausas + ' pausas activas · ' + tm.stats.visuales + ' descansos visuales</p>' +
      '<div class="panel-btns"><a class="btn" href="#/temporizador">Temporizador</a><a class="btn sec" href="#/pausas">Ejercicios</a></div>';
    if (p.getAttribute('data-h') !== h) { p.innerHTML = h; p.setAttribute('data-h', h); }
  }

  setInterval(tmTick, 500);

  /* =====================================================================
     PAUSAS ACTIVAS
     ===================================================================== */
  // Pictogramas esquemáticos dibujados con SVG (no son fotografías ni imágenes generadas).
  var S = 'stroke="#0a3fa8" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"';
  var AR = 'stroke="#f28c00" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" fill="none"';
  var SK = 'fill="#ffe0bd" ' + S;
  function mano(x, y, rot, esc_) {
    return '<g transform="translate(' + x + ' ' + y + ') rotate(' + (rot || 0) + ') scale(' + (esc_ || 1) + ')">' +
      '<rect x="-15" y="0" width="30" height="26" rx="9" ' + SK + '/>' +
      [-13, -5, 3, 11].map(function (dx, i) { return '<rect x="' + dx + '" y="' + (-22 + (i === 0 || i === 3 ? 5 : 0)) + '" width="7" height="' + (26 - (i === 0 || i === 3 ? 5 : 0)) + '" rx="3.5" ' + SK + '/>'; }).join('') +
      '<rect x="-27" y="8" width="7" height="18" rx="3.5" transform="rotate(-28 -23 14)" ' + SK + '/></g>';
  }
  function flecha(x1, y1, x2, y2) {
    var a = Math.atan2(y2 - y1, x2 - x1), l = 8;
    return '<path d="M' + x1 + ' ' + y1 + 'L' + x2 + ' ' + y2 + '" ' + AR + '/><path d="M' + (x2 - l * Math.cos(a - .5)) + ' ' + (y2 - l * Math.sin(a - .5)) + 'L' + x2 + ' ' + y2 + 'L' + (x2 - l * Math.cos(a + .5)) + ' ' + (y2 - l * Math.sin(a + .5)) + '" ' + AR + '/>';
  }
  function giro(cx, cy, r, a0, a1) { // arco con punta de flecha
    var p = function (a) { return [cx + r * Math.cos(a * Math.PI / 180), cy + r * Math.sin(a * Math.PI / 180)]; };
    var s = p(a0), e = p(a1), large = Math.abs(a1 - a0) > 180 ? 1 : 0, sw = a1 > a0 ? 1 : 0;
    var d = a1 > a0 ? 1 : -1, ta = (a1 + d * 90) * Math.PI / 180, h = 7;
    return '<path d="M' + s[0].toFixed(1) + ' ' + s[1].toFixed(1) + ' A' + r + ' ' + r + ' 0 ' + large + ' ' + sw + ' ' + e[0].toFixed(1) + ' ' + e[1].toFixed(1) + '" ' + AR + '/>' +
      '<path d="M' + (e[0] - h * Math.cos(ta - .55)).toFixed(1) + ' ' + (e[1] - h * Math.sin(ta - .55)).toFixed(1) + 'L' + e[0].toFixed(1) + ' ' + e[1].toFixed(1) + 'L' + (e[0] - h * Math.cos(ta + .55)).toFixed(1) + ' ' + (e[1] - h * Math.sin(ta + .55)).toFixed(1) + '" ' + AR + '/>';
  }
  function persona(cabx, caby, inclina, extra) { // busto simple sentado de frente
    return '<g transform="rotate(' + (inclina || 0) + ' 80 92)"><circle cx="' + cabx + '" cy="' + caby + '" r="12" ' + SK + '/>' +
      '<path d="M58 100 Q58 66 80 66 Q102 66 102 100 Z" fill="#cfe0ff" ' + S + '/>' + (extra || '') + '</g>';
  }
  function ojo(cx, cy, w, cerrado) {
    if (cerrado) return '<path d="M' + (cx - w) + ' ' + cy + ' Q' + cx + ' ' + (cy + w * .55) + ' ' + (cx + w) + ' ' + cy + '" fill="none" ' + S + '/>' + [-.6, -.2, .2, .6].map(function (k) { return '<path d="M' + (cx + k * w) + ' ' + (cy + w * .32) + 'l' + (k * 3) + ' 7" ' + S + '/>'; }).join('');
    return '<path d="M' + (cx - w) + ' ' + cy + ' Q' + cx + ' ' + (cy - w * .8) + ' ' + (cx + w) + ' ' + cy + ' Q' + cx + ' ' + (cy + w * .8) + ' ' + (cx - w) + ' ' + cy + 'Z" fill="#fff" ' + S + '/><circle cx="' + cx + '" cy="' + cy + '" r="' + (w * .32) + '" fill="#0b5fff"/><circle cx="' + cx + '" cy="' + cy + '" r="' + (w * .13) + '" fill="#14213d"/>';
  }
  var ILU = {
    dedos: function () { return mano(66, 58, 0, 1.2) + flecha(94, 34, 118, 18); },
    munecas: function () { return '<rect x="14" y="62" width="64" height="24" rx="12" ' + SK + '/>' + mano(104, 74, 90, 1) + giro(86, 74, 26, 215, 505); },
    apertura: function () { return mano(48, 58, 0, 1) + '<rect x="96" y="44" width="40" height="38" rx="13" ' + SK + '/><path d="M104 56h24M104 66h24" ' + S + '/>' + flecha(70, 22, 100, 22) + flecha(100, 94, 70, 94); },
    antebrazos: function () { return '<rect x="14" y="52" width="76" height="26" rx="13" ' + SK + '/>' + mano(112, 66, 90, 1) + flecha(118, 98, 118, 84) + '<path d="M130 40q14 10 4 26" ' + AR + '/>'; },
    relajmanos: function () { return mano(54, 62, -12, 1) + mano(108, 62, 12, 1) + '<path d="M26 30q-8 8 0 16M134 30q8 8 0 16M20 24q-12 12 0 28M140 24q12 12 0 28" ' + AR + '/>'; },
    cervical: function () { return persona(80, 46, 0, '') + giro(80, 48, 34, 215, 325) + '<path d="M80 58v10" ' + S + '/>'; },
    hombros: function () { return persona(80, 44, 0, '') + giro(46, 78, 13, 200, 520) + giro(114, 78, 13, -20, -340); },
    espalda: function () { return '<path d="M30 98h70" ' + S + '/><path d="M44 96 Q40 72 66 58 Q80 52 92 58" fill="none" stroke="#6fa8ff" stroke-width="18" stroke-linecap="round"/><circle cx="104" cy="46" r="12" ' + SK + '/><path d="M92 62 L138 62" fill="none" stroke="#ffe0bd" stroke-width="9" stroke-linecap="round"/><circle cx="142" cy="62" r="7" ' + SK + '/>' + flecha(30, 62, 22, 82) + '<path d="M26 58Q14 70 26 88" ' + AR + '/>'; },
    tronco: function () { return persona(80, 42, 0, '<path d="M62 84 Q80 94 98 84" fill="none" ' + S + '/>') + '<path d="M32 96 Q80 116 128 96" ' + AR + '/>' + flecha(120, 92, 130, 94) + flecha(40, 92, 30, 94); },
    relajhombros: function () { return persona(80, 52, 0, '') + flecha(46, 84, 46, 62) + flecha(114, 84, 114, 62) + '<path d="M34 94h24M102 94h24" ' + S + '/>'; },
    regla: function () { return '<rect x="10" y="34" width="50" height="34" rx="4" fill="#cfe0ff" ' + S + '/><path d="M28 68v10h14V68M20 78h30" ' + S + '/>' + flecha(64, 50, 98, 50) + '<path d="M104 80 L126 40 L148 80 Z" fill="#bfe3d2" ' + S + '/><path d="M126 80v10" ' + S + '/><text x="80" y="24" text-anchor="middle" font-size="14" font-weight="700" fill="#f28c00">20 - 20 - 20</text><text x="126" y="104" text-anchor="middle" font-size="11" fill="#14213d">6 m · 20 s</text>'; },
    parpadeo: function () { return ojo(48, 52, 24, false) + ojo(112, 52, 24, true); },
    descansovisual: function () { return '<ellipse cx="50" cy="52" rx="20" ry="26" ' + SK + '/><ellipse cx="110" cy="52" rx="20" ry="26" ' + SK + '/>' + ojo(80, 56, 22, true) + '<path d="M30 92q50 14 100 0" ' + AR + '/>'; },
    enfoque: function () { return ojo(34, 56, 20, false) + '<rect x="66" y="42" width="7" height="30" rx="3.5" ' + SK + '/><path d="M106 80 L124 46 L142 80Z" fill="#bfe3d2" ' + S + '/>' + flecha(80, 52, 100, 52) + flecha(100, 66, 80, 66); },
    relajocular: function () { return ojo(80, 56, 32, false) + flecha(80, 28, 80, 10) + flecha(80, 84, 80, 102) + flecha(40, 56, 20, 56) + flecha(120, 56, 140, 56); }
  };
  function svgEj(e) {
    var f = ILU[e.ilustracion] || ILU.dedos;
    return '<svg class="ej-svg" viewBox="0 0 160 110" role="img" aria-label="Pictograma esquemático: ' + esc(e.nombre) + '"><rect width="160" height="110" rx="12" fill="#f4f8ff"/>' + f() + '</svg>';
  }

  var P = { cat: 'todas', ej: {}, rutina: null };   // ej[id] = {rest, fin, corriendo}
  function ejercicios() { return D5.pausas.ejercicios.filter(function (e) { return P.cat === 'todas' || e.categoria === P.cat; }); }
  function ejEstado(e) { if (!P.ej[e.id]) P.ej[e.id] = { rest: e.duracion_seg, fin: 0, corriendo: false }; return P.ej[e.id]; }
  function ejResta(e) { var s = ejEstado(e); return s.corriendo ? Math.max(0, (s.fin - Date.now()) / 1000) : s.rest; }
  function ejIniciar(e) { var s = ejEstado(e); if (s.corriendo) return; if (s.rest <= 0) s.rest = e.duracion_seg; s.fin = Date.now() + s.rest * 1000; s.corriendo = true; }
  function ejPausar(e) { var s = ejEstado(e); if (!s.corriendo) return; s.rest = Math.max(0, (s.fin - Date.now()) / 1000); s.corriendo = false; }
  function ejReiniciar(e) { var s = ejEstado(e); s.rest = e.duracion_seg; s.corriendo = false; s.fin = 0; }
  function ejPorId(id) { return D5.pausas.ejercicios.filter(function (e) { return e.id === id; })[0]; }

  function pintarFiltrosPausas() {
    var cats = D5.pausas.categorias, tot = D5.pausas.ejercicios.length;
    var items = [{ id: 'todas', nombre: 'Todas', n: tot }].concat(cats.map(function (c) { return { id: c.id, nombre: c.nombre, n: D5.pausas.ejercicios.filter(function (e) { return e.categoria === c.id; }).length }; }));
    $('fil-pausas').innerHTML = items.map(function (c) { return '<button type="button" class="chip" data-v="' + c.id + '" aria-pressed="' + (c.id === P.cat) + '">' + esc(c.nombre) + '<small>' + c.n + '</small></button>'; }).join('');
  }
  function pintarPausas() {
    $('aviso-pausas').textContent = D5.pausas.aviso;
    pintarFiltrosPausas();
    var L = ejercicios();
    $('lista-pausas').innerHTML = L.map(function (e) {
      var cat = D5.pausas.categorias.filter(function (c) { return c.id === e.categoria; })[0];
      return '<article class="ej" id="ej-' + e.id + '" data-id="' + e.id + '"><div class="ej-fig">' + svgEj(e) + '</div>' +
        '<div class="ej-cuerpo"><p class="ej-cat">' + esc(cat.nombre) + '</p><h3>' + esc(e.nombre) + '</h3>' +
        '<p class="ej-dur"><b>Duración recomendada:</b> ' + e.duracion_seg + ' s · ' + esc(e.repeticiones) + '</p>' +
        '<ol class="ej-pasos">' + e.pasos.map(function (p) { return '<li>' + esc(p) + '</li>'; }).join('') + '</ol>' +
        '<div class="ej-seg"><b>Seguridad</b><ul>' + e.seguridad.map(function (p) { return '<li>' + esc(p) + '</li>'; }).join('') + '</ul></div>' +
        '<div class="ej-ctl"><span class="ej-reloj" data-reloj="' + e.id + '" role="timer" aria-label="Tiempo restante de ' + esc(e.nombre) + '"></span>' +
        '<button type="button" class="btn" data-a="iniciar">Iniciar</button><button type="button" class="btn sec" data-a="pausar">Pausar</button><button type="button" class="btn sec" data-a="reiniciar">Reiniciar</button></div></div></article>';
    }).join('');
    pintarRutina(true);
    refrescarEjercicios();
  }
  function refrescarEjercicios() {
    ejercicios().forEach(function (e) {
      var art = $('ej-' + e.id); if (!art) return;
      var s = ejEstado(e), rest = ejResta(e);
      var rl = art.querySelector('.ej-reloj'); var tx = mmss(rest);
      if (rl.textContent !== tx) rl.textContent = tx;
      art.classList.toggle('en-curso', s.corriendo);
      art.classList.toggle('terminado', !s.corriendo && rest === 0);
      art.querySelector('[data-a=iniciar]').textContent = s.corriendo ? 'En curso…' : (rest > 0 && rest < e.duracion_seg ? 'Continuar' : 'Iniciar');
      art.querySelector('[data-a=iniciar]').disabled = s.corriendo;
      art.querySelector('[data-a=pausar]').disabled = !s.corriendo;
    });
  }
  function ejTick() {
    if (!D5) return;
    var hubo = false;
    D5.pausas.ejercicios.forEach(function (e) {
      var s = P.ej[e.id]; if (!s || !s.corriendo) return;
      hubo = true;
      if (Date.now() >= s.fin) { s.corriendo = false; s.rest = 0; if (!(P.rutina && P.rutina.corriendo)) { pitar(); aviso('Ejercicio completado: ' + e.nombre + '.'); } }
    });
    rutinaTick();
    if (rutaVista === 'pausas') { if (hubo) refrescarEjercicios(); pintarRutina(false); }
  }
  setInterval(ejTick, 300);

  /* Rutina: recorre en orden los ejercicios de la categoría seleccionada */
  function rutinaIds() { return ejercicios().map(function (e) { return e.id; }); }
  function rutinaNueva() { var ids = rutinaIds(); return { ids: ids, i: 0, corriendo: false, fin: 0, rest: ejPorId(ids[0]).duracion_seg, terminada: false }; }
  function rutinaTick() {
    var r = P.rutina; if (!r || !r.corriendo) return;
    if (Date.now() < r.fin) return;
    if (r.i < r.ids.length - 1) {
      r.i++; var e = ejPorId(r.ids[r.i]); r.rest = e.duracion_seg; r.fin = Date.now() + r.rest * 1000; pitar();
    } else { r.corriendo = false; r.terminada = true; r.rest = 0; tm.stats.rutinas++; guardarStats(); pitar(); aviso('Rutina completada. ¡Bien hecho!'); }
  }
  function rutinaResta() { var r = P.rutina; return r.corriendo ? Math.max(0, (r.fin - Date.now()) / 1000) : r.rest; }
  function pintarRutina(forzar) {
    var el = $('rutina'); if (!el || !D5) return;
    if (!P.rutina || P.rutina.ids.join() !== rutinaIds().join()) P.rutina = rutinaNueva();
    var r = P.rutina, e = ejPorId(r.ids[r.i]);
    var total = r.ids.reduce(function (a, id) { return a + ejPorId(id).duracion_seg; }, 0);
    var h = '<div class="rutina-cab"><div><h2 class="sec-tit sin-m">Rutina guiada</h2><p class="mut">' + r.ids.length + ' ejercicios · ' + mmss(total) + ' min en total (' + (P.cat === 'todas' ? 'todas las categorías' : esc(D5.pausas.categorias.filter(function (c) { return c.id === P.cat; })[0].nombre)) + ')</p></div>' +
      '<div class="rutina-btns"><button type="button" class="btn" data-r="iniciar"' + (r.corriendo ? ' disabled' : '') + '>' + (r.terminada ? 'Repetir rutina' : (r.corriendo ? 'En curso…' : (r.i > 0 || r.rest < e.duracion_seg ? 'Continuar' : 'Iniciar rutina'))) + '</button>' +
      '<button type="button" class="btn sec" data-r="pausar"' + (r.corriendo ? '' : ' disabled') + '>Pausar</button><button type="button" class="btn sec" data-r="reiniciar">Reiniciar</button></div></div>' +
      '<p class="rutina-act" role="status">' + (r.terminada ? 'Rutina completada.' : 'Ejercicio ' + (r.i + 1) + ' de ' + r.ids.length + ': <b>' + esc(e.nombre) + '</b> · <span class="rutina-reloj" id="rutina-reloj">' + mmss(rutinaResta()) + '</span>') + '</p>' +
      '<div class="rutina-puntos" aria-hidden="true">' + r.ids.map(function (id, k) { return '<i class="' + (k < r.i || r.terminada ? 'hecho' : (k === r.i ? 'actual' : '')) + '"></i>'; }).join('') + '</div>';
    var clave = h.replace(/id="rutina-reloj">[^<]*/, 'id="rutina-reloj">');
    if (forzar || el.getAttribute('data-h') !== clave) { el.innerHTML = h; el.setAttribute('data-h', clave); }
    else { var rl = $('rutina-reloj'); if (rl) rl.textContent = mmss(rutinaResta()); }
    document.querySelectorAll('.ej').forEach(function (a) { a.classList.toggle('en-rutina', r.corriendo && a.getAttribute('data-id') === r.ids[r.i]); });
  }
  if ($('rutina')) $('rutina').addEventListener('click', function (ev) {
    var b = ev.target.closest('[data-r]'); if (!b || !P.rutina) return;
    var r = P.rutina, a = b.getAttribute('data-r');
    if (a === 'iniciar') { if (r.terminada) { P.rutina = r = rutinaNueva(); } if (!r.corriendo) { r.fin = Date.now() + r.rest * 1000; r.corriendo = true; } }
    else if (a === 'pausar' && r.corriendo) { r.rest = Math.max(0, (r.fin - Date.now()) / 1000); r.corriendo = false; }
    else if (a === 'reiniciar') { P.rutina = rutinaNueva(); }
    pintarRutina(true);
  });
  if ($('fil-pausas')) $('fil-pausas').addEventListener('click', function (ev) {
    var b = ev.target.closest('.chip'); if (!b) return;
    P.cat = b.getAttribute('data-v'); pintarPausas();
  });
  if ($('lista-pausas')) $('lista-pausas').addEventListener('click', function (ev) {
    var b = ev.target.closest('[data-a]'); if (!b) return;
    var e = ejPorId(b.closest('.ej').getAttribute('data-id')), a = b.getAttribute('data-a');
    if (a === 'iniciar') ejIniciar(e); else if (a === 'pausar') ejPausar(e); else ejReiniciar(e);
    refrescarEjercicios();
  });

  /* =====================================================================
     MATRIZ DE PELIGROS
     ===================================================================== */
  var NIVEL = { Alta: 'Alto', Media: 'Medio', Baja: 'Bajo' };
  var ORDEN_NIVEL = { Alta: 0, Media: 1, Baja: 2 };
  var M = { nivel: 'Todos', tipo: 'Todos', area: 'Todas', texto: '', orden: 'numero', dir: 1 };
  function claseCat(c) { return 'cat-' + slug(c); }
  function claseNivel(p) { return 'prio-' + sinTildes(p.plan.prioridad); }

  function matrizLista() {
    var q = sinTildes(M.texto.trim());
    var L = D4.peligros.filter(function (p) {
      if (M.nivel !== 'Todos' && p.plan.prioridad !== M.nivel) return false;
      if (M.tipo !== 'Todos' && p.categoria !== M.tipo) return false;
      if (M.area !== 'Todas' && p.area !== M.area) return false;
      if (!q) return true;
      if (/^\d+$/.test(q)) return p.numero === parseInt(q, 10);
      var pl = p.plan, pajar = sinTildes([p.nombre, p.categoria, p.area, p.descripcion, p.peligro, p.condicion, p.expuestos, p.consecuencias, p.atel, pl.medida, pl.responsable, pl.jerarquia].join(' '));
      return q.split(/\s+/).every(function (t) { return pajar.indexOf(t) !== -1; });
    });
    L.sort(function (a, b) {
      var r = M.orden === 'nivel' ? (ORDEN_NIVEL[a.plan.prioridad] - ORDEN_NIVEL[b.plan.prioridad]) || (a.numero - b.numero) : a.numero - b.numero;
      return r * M.dir;
    });
    return L;
  }
  function pintarMatrizFiltros() {
    var P_ = D4.peligros, cn = {}, ct = {};
    P_.forEach(function (p) { cn[p.plan.prioridad] = (cn[p.plan.prioridad] || 0) + 1; ct[p.categoria] = (ct[p.categoria] || 0) + 1; });
    var chip = function (v, et, n, cls, act) { return '<button type="button" class="chip ' + (cls || '') + '" data-v="' + esc(v) + '" aria-pressed="' + (v === act) + '">' + esc(et) + '<small>' + n + '</small></button>'; };
    $('fil-matriz-nivel').innerHTML = chip('Todos', 'Todos los niveles', P_.length, '', M.nivel) +
      ['Alta', 'Media', 'Baja'].map(function (k) { return chip(k, 'Riesgo ' + NIVEL[k].toLowerCase(), cn[k] || 0, 'p-' + sinTildes(k), M.nivel); }).join('');
    $('fil-matriz-tipo').innerHTML = chip('Todos', 'Todos los tipos', P_.length, '', M.tipo) +
      Object.keys(ct).map(function (k) { return chip(k, k, ct[k], 'cat ' + claseCat(k), M.tipo); }).join('');
    var areas = Object.keys(P_.reduce(function (o, p) { o[p.area] = 1; return o; }, {}));
    var sel = $('area-matriz');
    if (!sel.options.length) sel.innerHTML = '<option value="Todas">Todas las áreas</option>' + areas.map(function (a) { return '<option>' + esc(a) + '</option>'; }).join('');
  }
  function pintarMatriz() {
    if (!D4) return;
    pintarMatrizFiltros();
    var L = matrizLista(), todos = D4.peligros;
    var n = function (k) { return L.filter(function (p) { return p.plan.prioridad === k; }).length; };
    $('matriz-resumen').innerHTML =
      '<div class="kpi"><b>' + L.length + '</b><span>peligros mostrados de ' + todos.length + '</span></div>' +
      '<div class="kpi kpi-alto"><b>' + n('Alta') + '</b><span>riesgo alto</span></div>' +
      '<div class="kpi medio"><b>' + n('Media') + '</b><span>riesgo medio</span></div>' +
      '<div class="kpi bajo"><b>' + n('Baja') + '</b><span>riesgo bajo</span></div>';
    $('cont-matriz').textContent = L.length === todos.length ? 'Mostrando los ' + todos.length + ' peligros.' : 'Mostrando ' + L.length + ' de ' + todos.length + ' peligros.';
    $('vacio-matriz').hidden = L.length > 0;
    var flecha_ = function (k) { return M.orden === k ? (M.dir === 1 ? ' ▲' : ' ▼') : ''; };
    $('tabla-matriz').innerHTML =
      '<thead><tr><th scope="col"><button type="button" class="th-btn" data-ord="numero">N.º' + flecha_('numero') + '</button></th><th scope="col">Peligro</th><th scope="col">Tipo</th><th scope="col">Área afectada</th>' +
      '<th scope="col"><button type="button" class="th-btn" data-ord="nivel">Nivel de riesgo' + flecha_('nivel') + '</button></th><th scope="col">Trabajadores expuestos</th><th scope="col">Consecuencias y efectos en la salud</th>' +
      '<th scope="col">Controles existentes</th><th scope="col">Medida de intervención propuesta</th><th scope="col">Responsable</th><th scope="col">Prioridad</th><th scope="col">Valoración GTC 45</th></tr></thead><tbody>' +
      L.map(function (p) {
        var pl = p.plan;
        return '<tr data-n="' + p.numero + '"><th scope="row" class="mx-n"><span class="pnum-s ' + claseCat(p.categoria) + '">' + p.numero + '</span></th>' +
          '<td data-et="Peligro"><button type="button" class="enlace-fila" data-ficha="' + p.numero + '">' + esc(p.nombre) + '</button><div class="mut peq">' + esc(p.peligro) + '</div></td>' +
          '<td data-et="Tipo"><span class="badge-cat ' + claseCat(p.categoria) + '">' + esc(p.categoria) + '</span></td>' +
          '<td data-et="Área afectada">' + esc(p.area) + '</td>' +
          '<td data-et="Nivel de riesgo"><span class="nivel ' + claseNivel(p) + '"><i></i>' + NIVEL[pl.prioridad] + '</span></td>' +
          '<td data-et="Expuestos">' + esc(p.expuestos) + '</td>' +
          '<td data-et="Consecuencias">' + esc(p.consecuencias) + '<div class="mut peq"><b>ATEL:</b> ' + esc(p.atel) + '</div></td>' +
          '<td data-et="Controles existentes"><span class="pend">Pendiente</span><div class="mut peq">No registrados en la Actividad 4. Condición observada: ' + esc(p.condicion.replace(/^Condición insegura:\s*/i, '').replace(/^Acto inseguro:\s*/i, '')) + '</div></td>' +
          '<td data-et="Medida propuesta">' + esc(pl.medida) + '<div class="mut peq"><span class="jer">' + esc(pl.jerarquia) + '</span></div></td>' +
          '<td data-et="Responsable">' + esc(pl.responsable) + '</td>' +
          '<td data-et="Prioridad"><span class="prio ' + claseNivel(p) + '">' + esc(pl.prioridad) + '</span></td>' +
          '<td data-et="GTC 45"><span class="pend">Pendiente</span></td></tr>';
      }).join('') + '</tbody>';
  }
  function matrizCSV() {
    var L = matrizLista();
    var cab = ['N.º', 'Peligro', 'Tipo', 'Área', 'Nivel de riesgo (prioridad cualitativa)', 'Trabajadores expuestos', 'Consecuencias', 'Posible ATEL', 'Controles existentes', 'Medida de intervención', 'Jerarquía de control', 'Responsable', 'Valoración GTC 45'];
    var filas = L.map(function (p) { var pl = p.plan; return [p.numero, p.nombre, p.categoria, p.area, NIVEL[pl.prioridad], p.expuestos, p.consecuencias, p.atel, 'PENDIENTE', pl.medida, pl.jerarquia, pl.responsable, 'PENDIENTE']; });
    descargarCSV('matriz_peligros_tecnosoluciones.csv', [cab].concat(filas));
  }
  function csvCelda(v) { v = String(v == null ? '' : v); return /[",\n;]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }
  function descargarCSV(nombre, filas) {
    var txt = '﻿' + filas.map(function (f) { return f.map(csvCelda).join(','); }).join('\r\n');
    var blob = new Blob([txt], { type: 'text/csv;charset=utf-8' }), url = URL.createObjectURL(blob);
    var a = document.createElement('a'); a.href = url; a.download = nombre; document.body.appendChild(a); a.click();
    setTimeout(function () { document.body.removeChild(a); URL.revokeObjectURL(url); }, 500);
  }
  function conectarMatriz() {
    $('fil-matriz-nivel').addEventListener('click', function (e) { var b = e.target.closest('.chip'); if (!b) return; M.nivel = b.getAttribute('data-v'); pintarMatriz(); });
    $('fil-matriz-tipo').addEventListener('click', function (e) { var b = e.target.closest('.chip'); if (!b) return; M.tipo = b.getAttribute('data-v'); pintarMatriz(); });
    $('area-matriz').addEventListener('change', function () { M.area = this.value; pintarMatriz(); });
    $('bus-matriz').addEventListener('input', function () { M.texto = this.value; pintarMatriz(); });
    $('matriz-csv').addEventListener('click', matrizCSV);
    $('tabla-matriz').addEventListener('click', function (e) {
      var o = e.target.closest('[data-ord]');
      if (o) { var k = o.getAttribute('data-ord'); if (M.orden === k) M.dir = -M.dir; else { M.orden = k; M.dir = 1; } pintarMatriz(); return; }
      var f = e.target.closest('[data-ficha]'); if (f) API.abrirFicha(parseInt(f.getAttribute('data-ficha'), 10));
    });
  }

  /* =====================================================================
     GALERÍA ANTES / DESPUÉS
     ===================================================================== */
  var G = { sel: 1, filtro: 'todas', texto: '', modo: 'desliz', pos: 50 };
  function cobertura(p) {
    var a = p.foto_antes.estado === 'insertada', d = p.foto_despues.estado === 'insertada';
    return a && d ? 'completa' : (a || d ? 'parcial' : 'pendiente');
  }
  var ETQ_COB = { completa: 'Completa', parcial: 'Parcial', pendiente: 'Pendiente' };
  function galeriaLista() {
    var q = sinTildes(G.texto.trim());
    return D4.peligros.filter(function (p) {
      if (G.filtro !== 'todas' && cobertura(p) !== G.filtro) return false;
      if (!q) return true;
      if (/^\d+$/.test(q)) return p.numero === parseInt(q, 10);
      var pajar = sinTildes([p.nombre, p.area, p.categoria, p.descripcion].join(' '));
      return q.split(/\s+/).every(function (t) { return pajar.indexOf(t) !== -1; });
    });
  }
  function pintarCobertura() {
    var P_ = D4.peligros, ins = 0, tot = P_.length * 2, cnt = { completa: [], parcial: [], pendiente: [] };
    P_.forEach(function (p) { if (p.foto_antes.estado === 'insertada') ins++; if (p.foto_despues.estado === 'insertada') ins++; cnt[cobertura(p)].push(p.numero); });
    $('gal-cobertura').innerHTML = '<div class="cob"><div><h3>Cobertura visual real</h3><p><b>' + ins + ' de ' + tot + '</b> imágenes insertadas · ' + cnt.completa.length + ' peligros con ANTES y DESPUÉS' +
      (cnt.parcial.length ? ' · ' + cnt.parcial.length + ' con una sola imagen (' + cnt.parcial.join(', ') + ')' : '') +
      ' · <b>' + cnt.pendiente.length + ' pendientes</b>' + (cnt.pendiente.length ? ' (n.º ' + cnt.pendiente.join(', ') + ')' : '') + '.</p>' +
      '<p class="mut">La Actividad 4 contiene 25 peligros (el enunciado original mencionaba 20). Las imágenes son ilustraciones de referencia recortadas de láminas; no son fotografías reales de la empresa. Los peligros pendientes conservan su espacio y el motivo.</p></div>' +
      '<div class="cob-barra" role="img" aria-label="' + ins + ' de ' + tot + ' imágenes insertadas"><i style="width:' + (ins / tot * 100).toFixed(1) + '%"></i></div></div>';
    var f = function (v, et, n) { return '<button type="button" class="chip" data-v="' + v + '" aria-pressed="' + (G.filtro === v) + '">' + et + '<small>' + n + '</small></button>'; };
    $('fil-galeria').innerHTML = f('todas', 'Todos', P_.length) + f('completa', 'Antes y después', cnt.completa.length) + f('parcial', 'Una sola imagen', cnt.parcial.length) + f('pendiente', 'Pendientes', cnt.pendiente.length);
  }
  function bloquePend(f, etq) {
    return '<div class="gal-pend"><strong>' + etq + ' · pendiente de evidencia visual</strong><p>' + esc(f.nota || 'Sin imagen disponible.') + '</p><p class="mut peq">Archivo esperado: <code>' + esc(f.archivo) + '</code></p><p class="mut peq"><b>Debe mostrar:</b> ' + esc(f.debe_mostrar) + '</p></div>';
  }
  function pintarGaleria() {
    if (!D4) return;
    pintarCobertura();
    var L = galeriaLista();
    $('cont-galeria').textContent = 'Mostrando ' + L.length + ' de ' + D4.peligros.length + ' peligros.';
    if (L.length && !L.some(function (p) { return p.numero === G.sel; })) G.sel = L[0].numero;
    $('gal-lista').innerHTML = L.length ? L.map(function (p) {
      var cob = cobertura(p), a = p.foto_antes.estado === 'insertada', d = p.foto_despues.estado === 'insertada';
      return '<button type="button" role="option" aria-selected="' + (p.numero === G.sel) + '" class="gal-item ' + (p.numero === G.sel ? 'sel' : '') + ' ' + claseCat(p.categoria) + '" data-n="' + p.numero + '">' +
        '<span class="pnum-s ' + claseCat(p.categoria) + '">' + p.numero + '</span><span class="gal-nom">' + esc(p.nombre) + '<small>' + esc(p.area) + '</small></span>' +
        '<span class="gal-est ' + cob + '" title="Antes: ' + (a ? 'sí' : 'pendiente') + ' · Después: ' + (d ? 'sí' : 'pendiente') + '">' + (a ? 'A' : '·') + (d ? 'D' : '·') + '</span></button>';
    }).join('') : '<p class="empty">No hay peligros con ese filtro.</p>';
    pintarVisor();
  }
  function pintarVisor() {
    var p = D4.peligros.filter(function (x) { return x.numero === G.sel; })[0], v = $('gal-visor');
    if (!p) { v.innerHTML = ''; return; }
    var fa = p.foto_antes, fd = p.foto_despues, a = fa.estado === 'insertada', d = fd.estado === 'insertada';
    var h = '<div class="gal-cab"><span class="pnum ' + claseCat(p.categoria) + '">' + p.numero + '</span><div><h2>' + esc(p.nombre) + '</h2><p class="mut"><span class="badge-cat ' + claseCat(p.categoria) + '">' + esc(p.categoria) + '</span> · ' + esc(p.area) + '</p></div></div>';
    if (a && d) {
      h += '<div class="tabs" role="group" aria-label="Modo de comparación"><button type="button" class="chip" data-modo="desliz" aria-pressed="' + (G.modo === 'desliz') + '">Deslizador</button><button type="button" class="chip" data-modo="lado" aria-pressed="' + (G.modo === 'lado') + '">Lado a lado</button></div>';
      if (G.modo === 'desliz') {
        h += '<div class="cmp" style="aspect-ratio:' + fa.ancho + '/' + fa.alto + '"><img class="cmp-d" src="' + esc(fd.ruta) + '" alt="DESPUÉS: ' + esc(fd.debe_mostrar) + '" width="' + fd.ancho + '" height="' + fd.alto + '">' +
          '<img class="cmp-a" id="cmp-a" src="' + esc(fa.ruta) + '" alt="ANTES: ' + esc(fa.debe_mostrar) + '" width="' + fa.ancho + '" height="' + fa.alto + '" style="clip-path:inset(0 ' + (100 - G.pos) + '% 0 0)">' +
          '<span class="cmp-et ant">ANTES</span><span class="cmp-et des">DESPUÉS</span><span class="cmp-linea" id="cmp-linea" style="left:' + G.pos + '%"></span></div>' +
          '<label class="cmp-ctl">Deslizar para comparar<input type="range" id="cmp-rango" min="0" max="100" value="' + G.pos + '" aria-label="Comparar antes y después: posición del deslizador"></label>';
      } else {
        h += '<div class="lado"><figure><img src="' + esc(fa.ruta) + '" alt="ANTES: ' + esc(fa.debe_mostrar) + '" width="' + fa.ancho + '" height="' + fa.alto + '"><figcaption><b>ANTES</b></figcaption></figure><figure><img src="' + esc(fd.ruta) + '" alt="DESPUÉS: ' + esc(fd.debe_mostrar) + '" width="' + fd.ancho + '" height="' + fd.alto + '"><figcaption><b>DESPUÉS</b></figcaption></figure></div>';
      }
    } else {
      h += '<div class="lado">' + (a ? '<figure><img src="' + esc(fa.ruta) + '" alt="ANTES: ' + esc(fa.debe_mostrar) + '" width="' + fa.ancho + '" height="' + fa.alto + '"><figcaption><b>ANTES</b></figcaption></figure>' : bloquePend(fa, 'ANTES')) +
        (d ? '<figure><img src="' + esc(fd.ruta) + '" alt="DESPUÉS: ' + esc(fd.debe_mostrar) + '" width="' + fd.ancho + '" height="' + fd.alto + '"><figcaption><b>DESPUÉS</b></figcaption></figure>' : bloquePend(fd, 'DESPUÉS')) + '</div>';
    }
    var notas = [];
    [['ANTES', fa], ['DESPUÉS', fd]].forEach(function (x) { if (x[1].estado === 'insertada') notas.push('<li><b>' + x[0] + ':</b> ' + esc(x[1].origen) + (x[1].nota ? ' — ' + esc(x[1].nota) : '') + '</li>'); });
    h += '<p class="aviso-ilu">Ilustraciones de referencia generadas, no son fotografías reales de la empresa.</p>' + (notas.length ? '<ul class="gal-notas">' + notas.join('') + '</ul>' : '');
    h += '<div class="gal-info"><div class="campo"><h3>Descripción del peligro</h3><p>' + esc(p.descripcion) + '</p></div><div class="campo"><h3>Área donde se presenta</h3><p>' + esc(p.area) + '</p></div>' +
      '<div class="campo"><h3>Medida correctiva</h3><p>' + esc(p.plan.medida) + '</p></div><div class="campo"><h3>Situación después de la intervención</h3><p>' + esc(p.plan.situacion_final) + '</p></div></div>' +
      '<p><button type="button" class="btn" data-ficha="' + p.numero + '">Ver ficha y plan completos</button></p>';
    v.innerHTML = h;
  }
  function conectarGaleria() {
    $('fil-galeria').addEventListener('click', function (e) { var b = e.target.closest('.chip'); if (!b) return; G.filtro = b.getAttribute('data-v'); pintarGaleria(); });
    $('bus-galeria').addEventListener('input', function () { G.texto = this.value; pintarGaleria(); });
    $('gal-lista').addEventListener('click', function (e) { var b = e.target.closest('[data-n]'); if (!b) return; G.sel = parseInt(b.getAttribute('data-n'), 10); pintarGaleria(); var nb = $('gal-lista').querySelector('[data-n="' + G.sel + '"]'); if (nb) nb.focus(); });
    $('gal-lista').addEventListener('keydown', function (e) {
      if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
      var L = galeriaLista(), i = L.map(function (p) { return p.numero; }).indexOf(G.sel);
      i = Math.min(L.length - 1, Math.max(0, i + (e.key === 'ArrowDown' ? 1 : -1))); if (!L[i]) return;
      e.preventDefault(); G.sel = L[i].numero; pintarGaleria();
      var b = $('gal-lista').querySelector('[data-n="' + G.sel + '"]'); if (b) b.focus();
    });
    $('gal-visor').addEventListener('input', function (e) {
      if (e.target.id !== 'cmp-rango') return;
      G.pos = parseInt(e.target.value, 10);
      $('cmp-a').style.clipPath = 'inset(0 ' + (100 - G.pos) + '% 0 0)'; $('cmp-linea').style.left = G.pos + '%';
    });
    $('gal-visor').addEventListener('click', function (e) {
      var m = e.target.closest('[data-modo]'); if (m) { G.modo = m.getAttribute('data-modo'); pintarVisor(); return; }
      var f = e.target.closest('[data-ficha]'); if (f) API.abrirFicha(parseInt(f.getAttribute('data-ficha'), 10));
    });
  }

  /* =====================================================================
     PUESTO DE TRABAJO IDEAL
     ===================================================================== */
  function svgPuesto() {
    var L = '#0a3fa8', W = 'stroke="' + L + '" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"';
    function marca(id, letra, x, y) {
      return '<g class="hot" role="button" tabindex="0" data-ap="' + id + '" aria-label="Componente ' + letra + ': ver recomendaciones"><circle cx="' + x + '" cy="' + y + '" r="16"/><text x="' + x + '" y="' + (y + 5) + '" text-anchor="middle">' + letra + '</text></g>';
    }
    return '<svg viewBox="0 0 760 470" role="img" aria-labelledby="pf-t pf-d" class="pf-svg"><title id="pf-t">Ilustración esquemática del puesto de trabajo ideal</title>' +
      '<desc id="pf-d">Vista lateral de un desarrollador sentado frente a un escritorio con silla ergonómica, monitor a la altura de los ojos, teclado y mouse, lámpara, regleta con cables organizados y ventana lateral.</desc>' +
      '<rect width="760" height="470" rx="16" fill="#f4f8ff"/><rect y="392" width="760" height="78" fill="#e6ecf5"/><path d="M0 392H760" stroke="#c9d4e6" stroke-width="2"/>' +
      /* ventana y luz natural */
      '<rect x="30" y="40" width="120" height="170" rx="6" fill="#dff0ff" ' + W + '/><path d="M90 40v170M30 125h120" ' + W + '/><path d="M160 70l70 30M160 120l78 10M160 170l70 -8" stroke="#f2b400" stroke-width="3" stroke-dasharray="6 7" stroke-linecap="round"/>' +
      /* aire acondicionado */
      '<rect x="360" y="36" width="170" height="38" rx="8" fill="#fff" ' + W + '/><path d="M376 60h138" stroke="#9db4d8" stroke-width="3"/><path d="M400 82q-6 10 0 20M440 82q-6 10 0 20M480 82q-6 10 0 20" fill="none" stroke="#6fa8ff" stroke-width="3" stroke-linecap="round"/>' +
      /* silla */
      '<path d="M196 168 Q184 220 200 266" fill="none" ' + W + ' stroke-width="14" opacity=".9"/><path d="M196 168 Q184 220 200 266" fill="none" stroke="#9db4d8" stroke-width="8" stroke-linecap="round"/>' +
      '<rect x="198" y="266" width="150" height="16" rx="8" fill="#9db4d8" ' + W + '/><rect x="250" y="282" width="12" height="82" fill="#cfd8e8" ' + W + '/>' +
      '<path d="M200 372H312" ' + W + '/><circle cx="206" cy="378" r="7" fill="#fff" ' + W + '/><circle cx="256" cy="378" r="7" fill="#fff" ' + W + '/><circle cx="306" cy="378" r="7" fill="#fff" ' + W + '/>' +
      '<rect x="244" y="230" width="62" height="9" rx="4" fill="#9db4d8" ' + W + '/><path d="M258 239v27" ' + W + '/>' +
      /* persona */
      '<circle cx="262" cy="136" r="24" fill="#ffe0bd" ' + W + '/><path d="M268 131h10" stroke="#14213d" stroke-width="3" stroke-linecap="round"/>' +
      '<path d="M258 162 L246 262" fill="none" stroke="#6fa8ff" stroke-width="22" stroke-linecap="round"/><path d="M258 162 L246 262" fill="none" ' + W + ' stroke-width="3" opacity=".0"/>' +
      '<path d="M246 262 L336 262 L332 364" fill="none" stroke="#2b3a67" stroke-width="16" stroke-linecap="round" stroke-linejoin="round"/><path d="M332 364 L368 368" stroke="#14213d" stroke-width="10" stroke-linecap="round"/>' +
      '<path d="M258 176 L272 232 L384 240" fill="none" stroke="#ffe0bd" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/>' +
      /* escritorio */
      '<rect x="352" y="250" width="372" height="16" rx="4" fill="#d9b88a" ' + W + '/><rect x="372" y="266" width="12" height="126" fill="#cfd8e8" ' + W + '/><rect x="690" y="266" width="12" height="126" fill="#cfd8e8" ' + W + '/>' +
      /* monitor */
      '<rect x="552" y="214" width="10" height="36" fill="#cfd8e8" ' + W + '/><rect x="526" y="244" width="62" height="8" rx="4" fill="#cfd8e8" ' + W + '/><rect x="500" y="148" width="116" height="72" rx="6" fill="#14213d" ' + W + '/><rect x="508" y="155" width="100" height="58" rx="2" fill="#0b5fff" opacity=".85"/><path d="M516 168h50M516 178h70M516 188h38" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".8"/>' +
      /* nivel de ojos y distancia */
      '<path d="M282 136H500" stroke="#f28c00" stroke-width="2" stroke-dasharray="7 6"/><text x="396" y="128" text-anchor="middle" class="pf-t">nivel de los ojos</text>' +
      '<path d="M300 200H498" stroke="#0a8f5b" stroke-width="2.5"/><path d="M300 192v16M498 192v16" stroke="#0a8f5b" stroke-width="2.5"/><text x="400" y="190" text-anchor="middle" class="pf-t g">50 a 70 cm</text>' +
      /* teclado y mouse */
      '<rect x="388" y="238" width="96" height="12" rx="3" fill="#cfd8e8" ' + W + '/><rect x="498" y="240" width="22" height="10" rx="5" fill="#cfd8e8" ' + W + '/>' +
      /* lámpara */
      '<rect x="648" y="244" width="38" height="8" rx="3" fill="#cfd8e8" ' + W + '/><path d="M667 244 L652 176 L628 160" fill="none" ' + W + '/><path d="M610 152 L646 150 L640 170 L614 172Z" fill="#ffd451" ' + W + '/><path d="M616 176l-8 26M628 178l0 30M640 176l10 24" stroke="#f2b400" stroke-width="3" stroke-dasharray="4 6" stroke-linecap="round"/>' +
      /* regleta y cables */
      '<rect x="420" y="274" width="220" height="10" rx="3" fill="#ffffff" ' + W + '/><rect x="560" y="288" width="64" height="12" rx="3" fill="#2b3a67" ' + W + '/><path d="M572 294h4M586 294h4M600 294h4M614 294h4" stroke="#fff" stroke-width="3" stroke-linecap="round"/>' +
      '<path d="M556 252V272M440 250V274M646 252 V284" stroke="#14213d" stroke-width="2" fill="none"/><path d="M592 300 V392" stroke="#14213d" stroke-width="2.5" fill="none" stroke-dasharray="2 0"/>' +
      /* planta y reposapiés */
      '<path d="M726 392q-16-26 0-46 16 20 0 46z" fill="#2f9e44" ' + W + '/><rect x="716" y="380" width="20" height="12" fill="#c98b5b" ' + W + '/>' +
      '<path d="M352 392 L384 392 L378 380 L352 384Z" fill="#cfd8e8" ' + W + '/>' +
      marca('silla', 'A', 168, 214) + marca('escritorio', 'B', 706, 232) + marca('monitor', 'C', 558, 124) + marca('teclado', 'D', 436, 224) +
      marca('iluminacion', 'E', 690, 160) + marca('cables', 'F', 652, 330) + marca('ambiente', 'G', 450, 36) +
      '<text x="380" y="440" text-anchor="middle" class="pf-t">Ilustración esquemática (no es una fotografía). Medidas orientativas; ajustar a cada trabajador.</text></svg>';
  }
  var PUESTO_SEL = 'silla';
  function bloqueApartado(a) {
    return '<h3><span class="letra">' + a.letra + '</span>' + esc(a.titulo) + '</h3><p>' + esc(a.resumen) + '</p>' +
      '<ul class="recs">' + a.recomendaciones.map(function (r) { return '<li>' + esc(r) + '</li>'; }).join('') + '</ul>' +
      '<div class="base">' + a.base_normativa.map(function (b) {
        return '<p class="b-' + b.tipo + '"><span class="etq ' + (b.tipo === 'normativa' ? 'norm' : 'tec') + '">' + (b.tipo === 'normativa' ? 'Requisito normativo' : 'Recomendación técnica orientativa') + '</span> ' + esc(b.texto) + '</p>';
      }).join('') + '</div>';
  }
  function pintarPuesto() {
    $('puesto-fig').innerHTML = svgPuesto();
    var ap = D5.puesto.apartados;
    var sel = ap.filter(function (a) { return a.id === PUESTO_SEL; })[0] || ap[0];
    $('puesto-detalle').innerHTML = bloqueApartado(sel);
    $('puesto-fig').querySelectorAll('.hot').forEach(function (g) { g.classList.toggle('activo', g.getAttribute('data-ap') === sel.id); });
    $('puesto-apartados').innerHTML = ap.map(function (a) {
      return '<details class="apartado" id="ap-' + a.id + '"' + (a.id === sel.id ? ' open' : '') + '><summary><span class="letra">' + a.letra + '</span>' + esc(a.titulo) + '</summary><div class="ap-cuerpo">' +
        '<ul class="recs">' + a.recomendaciones.map(function (r) { return '<li>' + esc(r) + '</li>'; }).join('') + '</ul>' +
        a.base_normativa.map(function (b) { return '<p class="b-' + b.tipo + '"><span class="etq ' + (b.tipo === 'normativa' ? 'norm' : 'tec') + '">' + (b.tipo === 'normativa' ? 'Requisito normativo' : 'Recomendación técnica orientativa') + '</span> ' + esc(b.texto) + '</p>'; }).join('') + '</div></details>';
    }).join('');
    $('puesto-marco').innerHTML = '<thead><tr><th scope="col">Norma o guía</th><th scope="col">Tipo</th><th scope="col">Para qué se usa aquí</th></tr></thead><tbody>' +
      D5.puesto.marco.map(function (m) { return '<tr><td>' + esc(m.norma) + '</td><td><span class="etq ' + (m.tipo === 'Obligación legal' ? 'norm' : 'tec') + '">' + esc(m.tipo) + '</span></td><td>' + esc(m.uso) + '</td></tr>'; }).join('') + '</tbody>';
    $('puesto-nota').innerHTML = '<strong>Importante:</strong> ' + esc(D5.puesto.nota) + ' Verifica la vigencia de las normas antes de usarlas como base de una decisión.';
  }
  function conectarPuesto() {
    function elegir(id) { PUESTO_SEL = id; pintarPuesto(); var o = document.querySelector('#ap-' + id); if (o) o.open = true; }
    $('puesto-fig').addEventListener('click', function (e) { var g = e.target.closest('[data-ap]'); if (g) elegir(g.getAttribute('data-ap')); });
    $('puesto-fig').addEventListener('keydown', function (e) { if (e.key !== 'Enter' && e.key !== ' ') return; var g = e.target.closest('[data-ap]'); if (g) { e.preventDefault(); elegir(g.getAttribute('data-ap')); var n = $('puesto-fig').querySelector('[data-ap="' + g.getAttribute('data-ap') + '"]'); if (n) n.focus(); } });
  }

  /* =====================================================================
     LISTA DE CHEQUEO QA
     ===================================================================== */
  var QA_KEY = 'sst.qa.v1';
  var Q = leer(QA_KEY, null) || { puesto: '', evaluador: '', fecha: '', r: {} };   // r[idPregunta] = {v:'c'|'n'|'na', o:'observación'}
  function qaPreguntas() { var o = []; D5.qa.categorias.forEach(function (c) { c.preguntas.forEach(function (p) { o.push({ cat: c, p: p }); }); }); return o; }
  function qaCalc() {
    var res = { cumple: 0, nocumple: 0, na: 0, sin: 0, total: 0, porCat: {}, hallazgos: [] };
    D5.qa.categorias.forEach(function (c) {
      var pc = { cumple: 0, nocumple: 0, na: 0, sin: 0, total: c.preguntas.length };
      c.preguntas.forEach(function (p) {
        var r = Q.r[p.id], v = r && r.v;
        if (v === 'c') pc.cumple++; else if (v === 'n') { pc.nocumple++; res.hallazgos.push({ cat: c, p: p, obs: (r.o || '').trim() }); } else if (v === 'na') pc.na++; else pc.sin++;
      });
      pc.pct = pc.cumple + pc.nocumple ? Math.round(pc.cumple / (pc.cumple + pc.nocumple) * 1000) / 10 : null;
      res.porCat[c.id] = pc; res.cumple += pc.cumple; res.nocumple += pc.nocumple; res.na += pc.na; res.sin += pc.sin; res.total += pc.total;
    });
    res.pct = res.cumple + res.nocumple ? Math.round(res.cumple / (res.cumple + res.nocumple) * 1000) / 10 : null;
    res.respondidas = res.total - res.sin;
    return res;
  }
  function qaSemaforo(pct) {
    if (pct == null) return { clase: 'sin', texto: 'Sin evaluar' };
    if (pct >= 90) return { clase: 'ok', texto: 'Nivel alto de cumplimiento' };
    if (pct >= 70) return { clase: 'medio', texto: 'Cumplimiento parcial: hay mejoras por hacer' };
    return { clase: 'mal', texto: 'Cumplimiento bajo: requiere intervención' };
  }
  function pctTxt(p) { return p == null ? '—' : String(p).replace('.', ',') + ' %'; }
  function pintarQAForm() {
    $('qa-puesto').value = Q.puesto || ''; $('qa-evaluador').value = Q.evaluador || '';
    $('qa-form').innerHTML = D5.qa.categorias.map(function (c, ci) {
      return '<fieldset class="qa-cat" id="qa-c-' + c.id + '"><legend><span class="qa-n">' + (ci + 1) + '</span>' + esc(c.nombre) + '</legend><p class="mut">' + esc(c.descripcion) + '</p>' +
        c.preguntas.map(function (p, i) {
          var r = Q.r[p.id] || {}, v = r.v, abierto = !!(r.o && r.o.length);
          return '<div class="qa-p" data-id="' + p.id + '"><p class="qa-txt" id="t-' + p.id + '"><span>' + (i + 1) + '.</span> ' + esc(p.texto) + '</p>' +
            '<div class="qa-op" role="radiogroup" aria-labelledby="t-' + p.id + '">' +
            [['c', 'Cumple'], ['n', 'No cumple'], ['na', 'No aplica']].map(function (o) {
              return '<label class="op op-' + o[0] + (v === o[0] ? ' sel' : '') + '"><input type="radio" name="' + p.id + '" value="' + o[0] + '"' + (v === o[0] ? ' checked' : '') + '><span>' + o[1] + '</span></label>';
            }).join('') +
            '<button type="button" class="btn sec peq-b" data-obs="' + p.id + '" aria-expanded="' + abierto + '">' + (abierto ? 'Observación' : 'Agregar observación') + '</button></div>' +
            '<div class="qa-obs"' + (abierto ? '' : ' hidden') + '><label>Observaciones<textarea data-o="' + p.id + '" rows="2" maxlength="400" placeholder="Escribe lo observado…">' + esc(r.o || '') + '</textarea></label></div></div>';
        }).join('') + '</fieldset>';
    }).join('');
  }
  function pintarQAResultados() {
    var r = qaCalc(), sem = qaSemaforo(r.pct);
    var seg = function (n, cls) { return n ? '<i class="' + cls + '" style="flex:' + n + '"></i>' : ''; };
    var h = '<h2 class="sec-tit sin-m">Resultados</h2><div class="qa-pct ' + sem.clase + '"><b id="qa-pct">' + pctTxt(r.pct) + '</b><span>de cumplimiento</span></div><p class="qa-sem ' + sem.clase + '" id="qa-sem">' + sem.texto + '</p>' +
      '<div class="qa-barra" role="img" aria-label="' + r.cumple + ' cumplen, ' + r.nocumple + ' no cumplen, ' + r.na + ' no aplican, ' + r.sin + ' sin responder">' + seg(r.cumple, 'c') + seg(r.nocumple, 'n') + seg(r.na, 'na') + seg(r.sin, 'sin') + '</div>' +
      '<ul class="qa-cont"><li><b id="qa-c">' + r.cumple + '</b> conformes (cumple)</li><li><b id="qa-n">' + r.nocumple + '</b> no conformes (no cumple)</li><li><b id="qa-na">' + r.na + '</b> no aplican</li><li><b id="qa-sin">' + r.sin + '</b> sin responder</li></ul>' +
      '<p class="mut peq">Respondidas: ' + r.respondidas + ' de ' + r.total + '. El porcentaje = cumple ÷ (cumple + no cumple); «No aplica» y las preguntas sin responder no cuentan. Los rangos de color son un criterio orientativo de la plataforma, no un valor normativo.</p>' +
      '<h3 class="qa-sub">Por categoría</h3>' + D5.qa.categorias.map(function (c) {
        var pc = r.porCat[c.id];
        return '<div class="qa-fila"><span>' + esc(c.nombre) + '</span><div class="qa-mini"><i style="width:' + (pc.pct == null ? 0 : pc.pct) + '%"></i></div><b>' + pctTxt(pc.pct) + '</b></div>';
      }).join('') +
      '<h3 class="qa-sub">Hallazgos (' + r.hallazgos.length + ')</h3>' +
      (r.hallazgos.length ? '<ol class="qa-hall">' + r.hallazgos.map(function (x) {
        return '<li><b>' + esc(x.p.texto) + '</b><span class="mut peq">' + esc(x.cat.nombre) + '</span>' + (x.obs ? '<em>Observación: ' + esc(x.obs) + '</em>' : '') + '<span class="rec"><b>Recomendación:</b> ' + esc(x.p.recomendacion) + '</span></li>';
      }).join('') + '</ol>' : '<p class="mut">Aún no hay respuestas «No cumple». Los hallazgos aparecerán aquí con su recomendación.</p>') +
      '<div class="qa-btns"><button type="button" class="btn" id="qa-imprimir">Imprimir o guardar informe (PDF)</button><button type="button" class="btn sec" id="qa-csv">Exportar CSV</button><button type="button" class="btn sec" id="qa-reiniciar">Reiniciar evaluación</button></div>';
    $('qa-resultados').innerHTML = h;
    $('qa-imprimir').addEventListener('click', qaImprimir); $('qa-csv').addEventListener('click', qaCSV); $('qa-reiniciar').addEventListener('click', qaReiniciar);
    if (rutaVista === 'inicio') pintarEstadoQA();
  }
  function qaGuardar() { guardar(QA_KEY, Q); }
  function qaReiniciar() {
    if (!window.confirm('¿Borrar todas las respuestas y observaciones de esta evaluación?')) return;
    Q = { puesto: '', evaluador: '', fecha: '', r: {} }; qaGuardar(); pintarQAForm(); pintarQAResultados();
  }
  function qaCSV() {
    var r = qaCalc(), nombre = { c: 'Cumple', n: 'No cumple', na: 'No aplica' };
    var filas = [['Categoría', 'N.º', 'Pregunta', 'Respuesta', 'Observaciones', 'Recomendación de mejora (solo si No cumple)']];
    D5.qa.categorias.forEach(function (c) {
      c.preguntas.forEach(function (p, i) {
        var x = Q.r[p.id] || {};
        filas.push([c.nombre, i + 1, p.texto, x.v ? nombre[x.v] : 'Sin responder', x.o || '', x.v === 'n' ? p.recomendacion : '']);
      });
    });
    filas.push([]); filas.push(['Resumen', '', 'Cumplimiento', r.pct == null ? 'Sin evaluar' : String(r.pct).replace('.', ',') + ' %', 'Cumple: ' + r.cumple + ' · No cumple: ' + r.nocumple + ' · No aplica: ' + r.na + ' · Sin responder: ' + r.sin, '']);
    descargarCSV('lista_chequeo_qa_tecnosoluciones.csv', filas);
  }
  function qaInforme() {
    var r = qaCalc(), sem = qaSemaforo(r.pct), fecha = new Date().toLocaleDateString('es-CO', { year: 'numeric', month: 'long', day: 'numeric' });
    var nombre = { c: 'Cumple', n: 'No cumple', na: 'No aplica' };
    return '<header class="inf-cab"><h1>Informe de auditoría · Lista de chequeo QA</h1><p><b>TecnoSoluciones Digitales S.A.S.</b> · Plataforma SST</p>' +
      '<table class="inf-datos"><tr><th>Puesto o área evaluada</th><td>' + esc(Q.puesto || 'No indicado') + '</td><th>Fecha</th><td>' + esc(fecha) + '</td></tr><tr><th>Evaluador</th><td>' + esc(Q.evaluador || 'No indicado') + '</td><th>Preguntas respondidas</th><td>' + r.respondidas + ' de ' + r.total + '</td></tr></table></header>' +
      '<section><h2>Resumen</h2><p class="inf-pct"><b>' + pctTxt(r.pct) + '</b> de cumplimiento — ' + esc(sem.texto) + '</p><p>Cumple: <b>' + r.cumple + '</b> · No cumple: <b>' + r.nocumple + '</b> · No aplica: <b>' + r.na + '</b> · Sin responder: <b>' + r.sin + '</b></p>' +
      '<table class="inf-tabla"><thead><tr><th>Categoría</th><th>Cumple</th><th>No cumple</th><th>No aplica</th><th>Sin responder</th><th>Cumplimiento</th></tr></thead><tbody>' +
      D5.qa.categorias.map(function (c) { var pc = r.porCat[c.id]; return '<tr><td>' + esc(c.nombre) + '</td><td>' + pc.cumple + '</td><td>' + pc.nocumple + '</td><td>' + pc.na + '</td><td>' + pc.sin + '</td><td>' + pctTxt(pc.pct) + '</td></tr>'; }).join('') + '</tbody></table></section>' +
      '<section><h2>Hallazgos y recomendaciones de mejora</h2>' + (r.hallazgos.length ? '<ol>' + r.hallazgos.map(function (x) { return '<li><b>' + esc(x.p.texto) + '</b> (' + esc(x.cat.nombre) + ')' + (x.obs ? '<br><i>Observación: ' + esc(x.obs) + '</i>' : '') + '<br>Recomendación: ' + esc(x.p.recomendacion) + '</li>'; }).join('') + '</ol>' : '<p>No se registraron respuestas «No cumple».</p>') + '</section>' +
      '<section><h2>Detalle de la evaluación</h2>' + D5.qa.categorias.map(function (c) {
        return '<h3>' + esc(c.nombre) + '</h3><table class="inf-tabla"><thead><tr><th>N.º</th><th>Pregunta</th><th>Respuesta</th><th>Observaciones</th></tr></thead><tbody>' + c.preguntas.map(function (p, i) { var x = Q.r[p.id] || {}; return '<tr><td>' + (i + 1) + '</td><td>' + esc(p.texto) + '</td><td>' + (x.v ? nombre[x.v] : 'Sin responder') + '</td><td>' + esc(x.o || '') + '</td></tr>'; }).join('') + '</tbody></table>';
      }).join('') + '</section><p class="inf-pie">La evaluación fue realizada por la persona usuaria; la plataforma no marca respuestas automáticamente. El porcentaje excluye «No aplica» y las preguntas sin responder. Los rangos de color son orientativos. Este informe no reemplaza la valoración de riesgos del SG-SST.</p>';
  }
  function qaImprimir() {
    var cont = $('informe-qa');
    if (!cont) { cont = document.createElement('div'); cont.id = 'informe-qa'; document.body.appendChild(cont); }
    cont.innerHTML = qaInforme();
    document.body.classList.add('imprime-qa');
    var fin = function () { document.body.classList.remove('imprime-qa'); window.removeEventListener('afterprint', fin); };
    window.addEventListener('afterprint', fin);
    window.print();
  }
  function conectarQA() {
    $('qa-form').addEventListener('change', function (e) {
      if (e.target.type !== 'radio') return;
      var id = e.target.name; Q.r[id] = Q.r[id] || {}; Q.r[id].v = e.target.value; qaGuardar();
      e.target.closest('.qa-op').querySelectorAll('.op').forEach(function (l) { l.classList.toggle('sel', l.querySelector('input').checked); });
      pintarQAResultados();
    });
    $('qa-form').addEventListener('input', function (e) {
      var id = e.target.getAttribute('data-o'); if (!id) return;
      Q.r[id] = Q.r[id] || {}; Q.r[id].o = e.target.value; qaGuardar(); pintarQAResultados();
    });
    $('qa-form').addEventListener('click', function (e) {
      var b = e.target.closest('[data-obs]'); if (!b) return;
      var box = b.closest('.qa-p').querySelector('.qa-obs'); box.hidden = !box.hidden; b.setAttribute('aria-expanded', !box.hidden);
      if (!box.hidden) box.querySelector('textarea').focus();
    });
    $('qa-puesto').addEventListener('input', function () { Q.puesto = this.value; qaGuardar(); });
    $('qa-evaluador').addEventListener('input', function () { Q.evaluador = this.value; qaGuardar(); });
  }
  function pintarEstadoQA() {
    var el = $('estado-qa'); if (!el || !D5) return;
    var r = qaCalc(), sem = qaSemaforo(r.pct);
    el.innerHTML = '<h3>Lista de chequeo QA</h3><p class="panel-estado" data-estado="qa-' + sem.clase + '">' + (r.respondidas ? pctTxt(r.pct) + ' de cumplimiento' : 'Sin evaluar') + '</p>' +
      '<p>' + r.respondidas + ' de ' + r.total + ' preguntas respondidas · ' + r.nocumple + ' hallazgos</p><div class="panel-btns"><a class="btn" href="#/qa">' + (r.respondidas ? 'Continuar evaluación' : 'Iniciar evaluación') + '</a></div>';
  }

  /* =====================================================================
     INFORMACIÓN DEL PROYECTO
     ===================================================================== */
  function pintarInfo() {
    var el = $('info-cuerpo'); if (!el) return;
    var gl = (API && API.totalGlosario && API.totalGlosario()) || 30;
    var np = D4 ? D4.peligros.length : 25, ins = 0, tot = np * 2;
    if (D4) D4.peligros.forEach(function (p) { if (p.foto_antes.estado === 'insertada') ins++; if (p.foto_despues.estado === 'insertada') ins++; });
    var pend = D4 ? D4.peligros.filter(function (p) { return cobertura(p) === 'pendiente'; }).map(function (p) { return p.numero; }) : [];
    el.innerHTML =
      '<div class="info-grid">' +
      '<div class="panel"><h3>Empresa</h3><dl><dt>Razón social</dt><dd>TecnoSoluciones Digitales S.A.S.</dd><dt>Actividad económica</dt><dd>Desarrollo de software, diseño de páginas web, aplicaciones, mantenimiento y soporte técnico.</dd><dt>Trabajadores</dt><dd>10 (desarrolladores, administrativos, soporte técnico y demás colaboradores).</dd></dl></div>' +
      '<div class="panel"><h3>Estado de las actividades</h3><ul class="lista-ok">' +
      '<li><b>Actividad 2 · Glosario SST:</b> ' + gl + ' términos, con búsqueda por nombre, búsqueda numérica exacta y filtros.</li>' +
      '<li><b>Actividad 4 · Peligros y emergencias:</b> ' + np + ' peligros, ' + np + ' planes de mejora y 3 flujogramas.</li>' +
      '<li><b>Actividad 5 · Plataforma:</b> matriz interactiva, pausas activas, temporizador, galería, puesto ideal y lista QA.</li></ul></div>' +
      '<div class="panel"><h3>Cobertura visual real</h3><p><b>' + ins + ' de ' + tot + '</b> imágenes antes/después insertadas.' + (pend.length ? ' Pendientes: peligros n.º ' + pend.join(' y ') + ' (sin imágenes).' : '') + '</p><p class="mut">Son ilustraciones de referencia generadas, no fotografías reales de la empresa. El enunciado original mencionaba 20 evidencias; la Actividad 4 se amplió a 25 peligros y se conservan todos.</p><p><a href="#/galeria">Ver la galería →</a></p></div>' +
      '<div class="panel"><h3>Datos pendientes (no inventados)</h3><ul><li>Valoración GTC 45 (deficiencia, exposición, probabilidad, consecuencia, nivel de riesgo numérico).</li><li>Inventario de controles existentes por peligro.</li><li>Fotografías reales de la empresa.</li></ul><p class="mut">El nivel de riesgo de la matriz es la prioridad cualitativa de la Actividad 4 y debe validarse con el Responsable de SST (COPASST o Vigía).</p></div>' +
      '<div class="panel"><h3>Recomendación vs. obligación</h3><p>Las recomendaciones de ergonomía, pausas y temporizador son <b>orientativas</b>. Solo se presentan como obligación legal las normas que realmente la establecen (por ejemplo, el Decreto 1072 de 2015 y la Resolución 0312 de 2019). Consulta el cuadro del módulo <a href="#/puesto">Puesto de trabajo ideal</a> y verifica la vigencia de cada norma.</p></div>' +
      '<div class="panel"><h3>Datos y privacidad</h3><p>La aplicación no envía datos a ningún servidor. Las respuestas de la lista QA, las observaciones y la configuración del temporizador se guardan solo en este navegador (localStorage) y puedes borrarlas con «Reiniciar evaluación».</p></div>' +
      '<div class="panel"><h3>Cómo ejecutarla</h3><ol><li>En la carpeta del proyecto: <code>python -m http.server 8000</code> (o <code>npx serve .</code>).</li><li>Abrir <code>http://localhost:8000/</code>.</li><li>Pruebas: <code>python pruebas/pruebas_actividad5.py</code> (requiere Playwright).</li></ol><p class="mut">Abrir el archivo con doble clic (file://) no permite cargar los datos JSON.</p></div>' +
      '<div class="panel"><h3>Publicación</h3><p>El proyecto es un sitio estático listo para Vercel o Render (<code>vercel.json</code> y <code>render.yaml</code>). Estado: <b>preparado, pendiente de publicar</b>; los pasos están en <code>DESPLIEGUE.md</code>. Este mensaje no indica una URL pública porque no se ha publicado ni verificado ninguna.</p></div>' +
      '</div>';
  }

  /* =====================================================================
     CONEXIÓN CON app.js
     ===================================================================== */
  var matrizConectada = false;
  window.SST_ACT5 = {
    init: function (d4, api) {
      D4 = d4; API = api;
      if (!matrizConectada) { conectarMatriz(); conectarGaleria(); matrizConectada = true; }
      pintarMatriz(); pintarGaleria(); pintarInfo();
    },
    errorDatos: function (msg) {
      var t = $('tabla-matriz'); if (t) t.innerHTML = '<caption class="error">' + esc(msg) + '</caption>';
      var v = $('gal-visor'); if (v) v.innerHTML = '<p class="error">' + esc(msg) + '</p>';
    },
    alMostrar: function (r) {
      rutaVista = r;
      if (r === 'temporizador') { construirPanelSiHaceFalta(); tmPintar(); }
      if (r === 'inicio') { pintarEstadoPausas(tmEstado()); pintarEstadoQA(); }
      if (r === 'pausas' && D5) { pintarRutina(true); refrescarEjercicios(); }
    },
    estadoTemporizador: function () { return tmEstado(); },
    qa: function () { return D5 ? qaCalc() : null; }
  };
  function construirPanelSiHaceFalta() { if (!panelListo && $('timer-panel')) { construirPanelTimer(); panelListo = true; } }

  pintarIconosMenu();
  fetch(RUTA_DATOS5).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }).then(function (d) {
    D5 = d;
    pintarPausas(); pintarPuesto(); conectarPuesto(); pintarQAForm(); conectarQA(); pintarQAResultados(); pintarInfo(); pintarEstadoQA();
    pintarEstadoPausas(tmEstado());
  }).catch(function (err) {
    var m = 'No se pudo cargar ' + RUTA_DATOS5 + ' (' + err.message + '). Abre la aplicación con un servidor local o desde la dirección publicada.';
    ['lista-pausas', 'puesto-detalle', 'qa-form'].forEach(function (id) { var n = $(id); if (n) n.innerHTML = '<p class="error">' + esc(m) + '</p>'; });
  });
  tmPintar();
})();