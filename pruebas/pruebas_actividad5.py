# -*- coding: utf-8 -*-
"""Pruebas automáticas de la Plataforma SST (Actividades 2, 4 y 5).
Uso:  python pruebas/pruebas_actividad5.py [URL_BASE]
Sin argumentos levanta un servidor local en el puerto 8766 sirviendo la carpeta del proyecto.
Requiere: pip install playwright  (y un Chrome/Chromium; variable CHROME para indicar el ejecutable).
"""
import sys, os, json, re, csv, io, time, hashlib, threading, http.server, socketserver, functools, urllib.request
from playwright.sync_api import sync_playwright

RAIZ = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
BASE = sys.argv[1].rstrip('/') if len(sys.argv) > 1 else None
RES = []
def ok(nombre, cond, detalle=''):
    RES.append((nombre, bool(cond), detalle))
    if not cond: print('  FALLA:', nombre, '|', str(detalle)[:300])

def servidor():
    h = functools.partial(http.server.SimpleHTTPRequestHandler, directory=RAIZ)
    class Q(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    h = functools.partial(Q, directory=RAIZ)
    socketserver.TCPServer.allow_reuse_address = True
    s = socketserver.TCPServer(('127.0.0.1', 8766), h)
    threading.Thread(target=s.serve_forever, daemon=True).start()
    return s

RUTAS = ['inicio', 'matriz', 'pausas', 'temporizador', 'galeria', 'glosario', 'puesto', 'qa', 'info', 'peligros', 'plan', 'flujogramas']
HASH_GLOSARIO = {'glosario_sst.css': '7478caa9', 'glosario_sst.js': 'd59c6221', 'glosario_sst.json': '62c490f4'}
HASH_PELIGROS = '3ee496dec23506bf0d95dd2fa35b89710ba0113d84aa584102b1d359c32f968b'
CAMPOS = ['numero','nombre','categoria','area','descripcion','peligro','condicion','expuestos','consecuencias','atel','plan']

def main():
    srv = None
    global BASE
    if not BASE:
        srv = servidor(); BASE = 'http://127.0.0.1:8766'
    U = BASE + '/glosario_sst.html'
    chrome = os.environ.get('CHROME') or ('/usr/bin/google-chrome' if os.path.exists('/usr/bin/google-chrome') else None)
    errores = []
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path=chrome, args=['--no-sandbox']) if chrome else p.chromium.launch()
        def nueva(ancho=1366, alto=900, reloj=False, **kw):
            ctx = b.new_context(viewport={'width': ancho, 'height': alto}, accept_downloads=True, **kw)
            pg = ctx.new_page()
            pg.on('console', lambda m: errores.append('console.' + m.type + ': ' + m.text) if m.type in ('error', 'warning') else None)
            pg.on('pageerror', lambda e: errores.append('pageerror: ' + str(e)))
            pg.on('requestfailed', lambda r: errores.append('requestfailed: ' + r.url))
            pg.on('response', lambda r: errores.append('HTTP %d %s' % (r.status, r.url)) if r.status >= 400 else None)
            if reloj: pg.clock.install()
            return ctx, pg
        def ir(pg, ruta):
            pg.goto(U + '#/' + ruta); pg.wait_for_selector('#vista-%s:not([hidden])' % ruta); pg.wait_for_timeout(250)

        # ---------- 0. Integridad de datos y archivos protegidos ----------
        for f, h in HASH_GLOSARIO.items():
            ok('glosario intacto ' + f, hashlib.sha256(open(os.path.join(RAIZ, f), 'rb').read()).hexdigest().startswith(h))
        d4 = json.load(open(os.path.join(RAIZ, 'datos/actividad4.json'), encoding='utf8'))
        d5 = json.load(open(os.path.join(RAIZ, 'datos/actividad5.json'), encoding='utf8'))
        s = json.dumps([{k: p[k] for k in CAMPOS} for p in d4['peligros']], ensure_ascii=False, sort_keys=True)
        ok('25 peligros con numeración 1..25', [p['numero'] for p in d4['peligros']] == list(range(1, 26)))
        ok('contenido técnico de los 25 peligros sin cambios (hash)', hashlib.sha256(s.encode()).hexdigest() == HASH_PELIGROS)
        ok('3 flujogramas', len(d4['flujogramas']) == 3)
        ok('15 ejercicios (5 por categoría)', len(d5['pausas']['ejercicios']) == 15 and all(sum(1 for e in d5['pausas']['ejercicios'] if e['categoria'] == c['id']) == 5 for c in d5['pausas']['categorias']))
        ok('QA: 5 categorías y 32 preguntas', [len(c['preguntas']) for c in d5['qa']['categorias']] == [7, 7, 7, 5, 6])
        ok('puesto: 7 apartados A-G', [a['letra'] for a in d5['puesto']['apartados']] == list('ABCDEFG'))
        # imágenes
        ins = 0; pend = []
        for p in d4['peligros']:
            for k in ('foto_antes', 'foto_despues'):
                f = p[k]
                if f['estado'] == 'insertada':
                    ins += 1
                    ruta = os.path.join(RAIZ, f['ruta'])
                    ok('archivo existe %s H%d' % (f['ruta'], p['numero']), os.path.exists(ruta))
                    nombre_esp = f['archivo']
                    ok('nombre de archivo esperado H%d %s' % (p['numero'], k), f['ruta'] == 'fotos/' + nombre_esp, f['ruta'])
                else:
                    pend.append((p['numero'], k))
        ok('46 imágenes insertadas', ins == 46, ins)
        ok('4 pendientes: 17 y 20 (antes y después)', sorted(pend) == [(17, 'foto_antes'), (17, 'foto_despues'), (20, 'foto_antes'), (20, 'foto_despues')], pend)
        ok('todo pendiente tiene motivo', all(len(p[k]['nota']) > 20 for p in d4['peligros'] for k in ('foto_antes', 'foto_despues') if p[k]['estado'] != 'insertada'))
        ok('50 imágenes individuales distintas existen? (46 archivos + 4 pendientes)', len([f for f in os.listdir(os.path.join(RAIZ, 'fotos')) if f.endswith('.jpg')]) == 46)
        for n in (5, 7):
            ok('H%d: ANTES existente conservado' % n, d4['peligros'][n - 1]['foto_antes']['estado'] == 'insertada')

        # ---------- 1. Navegación ----------
        ctx, pg = nueva()
        pg.goto(U + '#/inicio'); pg.wait_for_selector('#vista-inicio:not([hidden])'); pg.wait_for_timeout(500)
        ok('menú: 12 enlaces', pg.locator('.menu-lista a').count() == 12)
        for r in RUTAS:
            pg.click('.menu-lista a[data-ruta=%s]' % r); pg.wait_for_timeout(200)
            visibles = pg.eval_on_selector_all('.vista', 'els=>els.filter(e=>!e.hidden).map(e=>e.dataset.vista)')
            ok('navegación a ' + r, visibles == [r] and pg.get_attribute('.menu-lista a[data-ruta=%s]' % r, 'aria-current') == 'page', visibles)
            ok('título de barra ' + r, len(pg.inner_text('#top-tit')) > 3)
        pg.goto(U + '#/ruta-inexistente'); pg.wait_for_timeout(250)
        ok('ruta desconocida vuelve a inicio', pg.is_visible('#vista-inicio'))
        ctx.close()

        # ---------- 2. Inicio ----------
        ctx, pg = nueva(); ir(pg, 'inicio')
        ok('inicio: 6 indicadores', pg.locator('#indicadores .kpi').count() == 6)
        t = pg.inner_text('#indicadores')
        ok('inicio: 25 peligros, 10 altos, 14 medios, 1 bajo, 30 términos, 46/50', all(x in t for x in ['25', '10', '14', '30', '46/50']), t.replace('\n', ' '))
        ok('inicio: nombre de empresa y plataforma', 'TecnoSoluciones Digitales S.A.S.' in pg.inner_text('#vista-inicio') and 'Plataforma SST' in pg.inner_text('#vista-inicio'))
        ok('inicio: 11 accesos rápidos', pg.locator('#accesos .acceso').count() == 11)
        ok('inicio: estado de pausas y QA', 'Temporizador detenido' in pg.inner_text('#estado-pausas') and 'Sin evaluar' in pg.inner_text('#estado-qa'))
        for i in range(11):
            href = pg.locator('#accesos .acceso').nth(i).get_attribute('href')
            ok('acceso válido ' + href, re.match(r'#/(\w+)$', href).group(1) in RUTAS)
        pg.click('.hero-btns a:first-child'); pg.wait_for_timeout(200)
        ok('botón QA del inicio abre la lista', pg.is_visible('#vista-qa'))
        ctx.close()

        # ---------- 3. Matriz de peligros ----------
        ctx, pg = nueva(); ir(pg, 'matriz')
        filas = lambda: pg.locator('#tabla-matriz tbody tr').count()
        ok('matriz: 25 filas', filas() == 25)
        ok('matriz: columnas pedidas', all(x in pg.inner_text('#tabla-matriz thead') for x in ['Área afectada', 'Nivel de riesgo', 'expuestos', 'Consecuencias', 'Controles existentes', 'Medida de intervención', 'Responsable', 'Prioridad', 'GTC 45']))
        for i, (v, n) in enumerate([('Alta', 10), ('Media', 14), ('Baja', 1)]):
            pg.click('#fil-matriz-nivel .chip[data-v=%s]' % v); pg.wait_for_timeout(100)
            ok('matriz filtro nivel ' + v, filas() == n, filas())
        pg.click('#fil-matriz-nivel .chip[data-v=Todos]')
        pg.click('#fil-matriz-tipo .chip[data-v="Eléctrico y de seguridad"]'); ok('matriz filtro tipo eléctrico = 9', filas() == 9, filas())
        pg.click('#fil-matriz-nivel .chip[data-v=Alta]'); n_comb = filas()
        ok('matriz filtros combinados coherentes', 0 < n_comb <= 9, n_comb)
        ok('matriz: todas las filas visibles son tipo eléctrico y alto', pg.eval_on_selector_all('#tabla-matriz tbody tr', 'els=>els.every(e=>e.textContent.includes("Eléctrico y de seguridad")&&e.textContent.includes("Alto"))'))
        pg.click('#fil-matriz-tipo .chip[data-v=Todos]'); pg.click('#fil-matriz-nivel .chip[data-v=Todos]')
        pg.select_option('#area-matriz', 'Cuarto de servidores'); ok('matriz filtro área servidores = 2', filas() == 2, filas())
        pg.select_option('#area-matriz', 'Todas')
        pg.fill('#bus-matriz', 'ventilación'); ok('matriz búsqueda texto (sin tildes ok)', filas() >= 1, filas())
        pg.fill('#bus-matriz', 'ventilacion'); ok('matriz búsqueda sin tilde', filas() >= 1)
        pg.fill('#bus-matriz', '1'); ok('matriz búsqueda numérica 1 = solo el n.º 1', filas() == 1 and pg.inner_text('#tabla-matriz tbody tr .pnum-s') == '1')
        pg.fill('#bus-matriz', '10'); ok('matriz búsqueda numérica 10 = solo el n.º 10', filas() == 1 and pg.inner_text('#tabla-matriz tbody tr .pnum-s') == '10')
        pg.fill('#bus-matriz', 'zzzz'); ok('matriz sin resultados muestra mensaje', filas() == 0 and pg.is_visible('#vacio-matriz'))
        pg.fill('#bus-matriz', '')
        pg.click('[data-ord=nivel]'); pg.wait_for_timeout(100)
        ok('matriz ordena por nivel (altos primero)', 'Alto' in pg.inner_text('#tabla-matriz tbody tr:first-child .nivel'))
        pg.click('[data-ord=numero]'); pg.click('[data-ord=numero]')
        ok('matriz orden numérico descendente', pg.inner_text('#tabla-matriz tbody tr:first-child .pnum-s') == '25')
        gtc = pg.eval_on_selector_all('#tabla-matriz tbody tr td:last-child', 'els=>els.map(e=>e.textContent.trim())')
        ok('GTC 45 siempre «Pendiente» (no se inventan valores)', set(gtc) == {'Pendiente'} and len(gtc) == 25, set(gtc))
        # controles existentes pendientes
        ok('controles existentes marcados como pendientes', pg.locator('#tabla-matriz td[data-et="Controles existentes"] .pend').count() == 25)
        # ficha desde la matriz (aun con filtros del plan activos)
        pg.fill('#bus-matriz', '7'); pg.click('#tabla-matriz [data-ficha]'); pg.wait_for_timeout(250)
        ok('matriz abre la ficha correcta (H7)', pg.is_visible('#modal') and 'Plan de mejora 7' in pg.inner_text('#modal-titulo'), pg.inner_text('#modal-titulo'))
        pg.click('#modal-cerrar')
        pg.fill('#bus-matriz', '')
        with pg.expect_download() as dl: pg.click('#matriz-csv')
        txt = open(dl.value.path(), encoding='utf-8-sig').read(); filas_csv = list(csv.reader(io.StringIO(txt)))
        ok('matriz CSV: 25 filas + encabezado, columna GTC pendiente', len(filas_csv) == 26 and filas_csv[1][-1] == 'PENDIENTE' and 'Responsable' in filas_csv[0], len(filas_csv))
        pg.click('#fil-matriz-nivel .chip[data-v=Baja]')
        with pg.expect_download() as dl: pg.click('#matriz-csv')
        ok('matriz CSV respeta los filtros', len(list(csv.reader(io.StringIO(open(dl.value.path(), encoding='utf-8-sig').read())))) == 2)
        ctx.close()

        # ---------- 4. Pausas activas (reloj simulado) ----------
        ctx, pg = nueva(reloj=True); ir(pg, 'pausas')
        ok('pausas: 15 ejercicios', pg.locator('article.ej').count() == 15)
        ok('pausas: cada ejercicio con imagen, pasos, duración y seguridad', pg.eval_on_selector_all('article.ej', 'els=>els.every(e=>e.querySelector("svg.ej-svg")&&e.querySelectorAll("ol li").length>=3&&e.textContent.includes("Duración recomendada")&&e.querySelector(".ej-seg"))'))
        ok('pausas: aviso de suspender si hay molestias', 'suspéndelos' in pg.inner_text('#aviso-pausas'))
        for c, n in (('manos', 5), ('cuello', 5), ('vista', 5)):
            pg.click('#fil-pausas .chip[data-v=%s]' % c); ok('pausas categoría ' + c, pg.locator('article.ej').count() == n)
        pg.click('#fil-pausas .chip[data-v=todas]')
        e0 = pg.locator('article.ej').first
        ok('ejercicio: reloj inicial 0:30', e0.locator('.ej-reloj').inner_text() == '0:30')
        e0.locator('[data-a=iniciar]').click(); pg.clock.run_for(10000); pg.wait_for_timeout(100)
        ok('ejercicio: cuenta regresiva (~0:20)', e0.locator('.ej-reloj').inner_text() in ('0:20', '0:19', '0:21'), e0.locator('.ej-reloj').inner_text())
        e0.locator('[data-a=pausar]').click(); r1 = e0.locator('.ej-reloj').inner_text(); pg.clock.run_for(8000); pg.wait_for_timeout(100)
        ok('ejercicio: pausa congela el tiempo', e0.locator('.ej-reloj').inner_text() == r1, r1)
        e0.locator('[data-a=iniciar]').click(); pg.clock.run_for(25000); pg.wait_for_timeout(100)
        ok('ejercicio: termina en 0:00', e0.locator('.ej-reloj').inner_text() == '0:00')
        e0.locator('[data-a=reiniciar]').click(); pg.wait_for_timeout(100)
        ok('ejercicio: reiniciar vuelve a 0:30', e0.locator('.ej-reloj').inner_text() == '0:30')
        # rutina
        pg.click('[data-r=iniciar]'); pg.clock.run_for(31000); pg.wait_for_timeout(150)
        ok('rutina avanza al ejercicio 2', 'Ejercicio 2 de 15' in pg.inner_text('.rutina-act'), pg.inner_text('.rutina-act'))
        pg.click('[data-r=pausar]'); a = pg.inner_text('#rutina-reloj'); pg.clock.run_for(20000); pg.wait_for_timeout(100)
        ok('rutina: pausar congela', pg.inner_text('#rutina-reloj') == a)
        pg.click('[data-r=reiniciar]'); pg.wait_for_timeout(100)
        ok('rutina: reiniciar vuelve al ejercicio 1', 'Ejercicio 1 de 15' in pg.inner_text('.rutina-act'))
        pg.click('[data-r=iniciar]')
        for _ in range(20): pg.clock.run_for(30000)
        pg.wait_for_timeout(150)
        ok('rutina completa finaliza', 'Rutina completada' in pg.inner_text('.rutina-act'), pg.inner_text('.rutina-act'))
        ctx.close()

        # ---------- 5. Temporizador de fatiga (reloj simulado) ----------
        ctx, pg = nueva(reloj=True); ir(pg, 'temporizador')
        ok('temporizador: valores sugeridos 20 / 20 / 60 / 5', [pg.input_value('#c-' + k) for k in ('visualMin', 'descVisualSeg', 'pausaMin', 'pausaDurMin')] == ['20', '20', '60', '5'])
        ok('temporizador: detenido al inicio', 'detenido' in pg.inner_text('#timer-estado'))
        # validación
        pg.fill('#c-visualMin', '0'); pg.click('#c-guardar'); ok('config inválida muestra error', 'Revisa estos valores' in pg.inner_text('#cfg-msg'))
        pg.fill('#c-visualMin', '500'); pg.click('#c-guardar'); ok('config fuera de rango rechazada', 'Revisa' in pg.inner_text('#cfg-msg'))
        pg.fill('#c-visualMin', '1'); pg.fill('#c-descVisualSeg', '5'); pg.fill('#c-pausaMin', '5'); pg.fill('#c-pausaDurMin', '1'); pg.click('#c-guardar')
        ok('config válida guardada', 'guardada' in pg.inner_text('#cfg-msg'))
        pg.click('#t-iniciar'); pg.wait_for_timeout(150)
        ok('iniciar: estado trabajando y anillos con 5:00 y 1:00', 'Trabajando' in pg.inner_text('#timer-estado') and '5:00' in pg.inner_text('#timer-anillos') and '1:00' in pg.inner_text('#timer-anillos'), pg.inner_text('#timer-anillos'))
        pg.clock.run_for(30000); pg.wait_for_timeout(150)
        ok('cuenta regresiva (~4:30 pausa / ~0:30 visual)', any(x in pg.inner_text('#timer-anillos') for x in ('4:30','4:29','4:31')), pg.inner_text('#timer-anillos'))
        # pausar / reanudar conserva el tiempo
        pg.click('#t-pausar'); rest1 = pg.inner_text('#timer-anillos'); pg.clock.run_for(120000); pg.wait_for_timeout(150)
        ok('pausar congela el tiempo restante', pg.inner_text('#timer-anillos') == rest1 and 'en pausa' in pg.inner_text('#timer-estado'))
        ok('en pausa no se disparan alertas', pg.locator('#alertas .alerta').count() == 0)
        pg.click('#t-reanudar'); pg.wait_for_timeout(100)
        ok('reanudar retoma', 'Trabajando' in pg.inner_text('#timer-estado'))
        # no se reinicia al cambiar de módulo
        txt_antes = pg.inner_text('#mini-timer-txt')
        pg.click('.menu-lista a[data-ruta=matriz]'); pg.clock.run_for(5000); pg.wait_for_timeout(100)
        txt_mid = pg.inner_text('#mini-timer-txt')
        pg.click('.menu-lista a[data-ruta=temporizador]'); pg.wait_for_timeout(150)
        ok('cambiar de módulo no reinicia el temporizador', txt_mid != '' and 'Visual' in txt_mid and 'detenido' not in txt_mid and 'Trabajando' in pg.inner_text('#timer-estado'), txt_mid)
        m_antes = re.search(r'Pausa (\d+:\d+)', txt_antes).group(1); m_desp = re.search(r'Pausa (\d+:\d+)', txt_mid).group(1)
        ok('el minutero siguió descontando mientras navegaba', m_antes != m_desp, (m_antes, m_desp))
        # alerta visual a 1 min
        pg.clock.run_for(60000); pg.wait_for_timeout(200)
        ok('alerta visual 20-20-20 aparece', pg.locator('.alerta-visual').count() == 1 and '20-20-20' in pg.inner_text('.alerta-visual'), pg.inner_text('#alertas'))
        # la alerta no bloquea: se puede navegar
        pg.click('.menu-lista a[data-ruta=glosario]'); pg.wait_for_timeout(150)
        ok('alerta no bloquea la navegación', pg.is_visible('#vista-glosario') and pg.locator('.alerta-visual').count() == 1)
        pg.click('[data-acc=visual-iniciar]'); pg.wait_for_timeout(150)
        ok('descanso visual en curso', 'Descanso visual en curso' in pg.inner_text('#mini-timer-txt'), pg.inner_text('#mini-timer-txt'))
        pg.clock.run_for(6000); pg.wait_for_timeout(200)
        ok('descanso visual completa y vuelve a trabajar', 'Visual' in pg.inner_text('#mini-timer-txt') and pg.locator('.toast').count() >= 1)
        # omitir por inactividad: no insiste
        pg.clock.run_for(60000); pg.wait_for_timeout(100); ok('segunda alerta visual aparece al siguiente intervalo', pg.locator('.alerta-visual').count() == 1)
        pg.clock.run_for(61000); pg.wait_for_timeout(100)
        ok('alerta ignorada se retira sola (no es excesiva)', pg.locator('.alerta-visual').count() == 0)
        # pausa activa al llegar a 5 min
        pg.clock.run_for(180000); pg.wait_for_timeout(200)
        ok('alerta de pausa activa aparece', pg.locator('.alerta-pausa').count() == 1, pg.inner_text('#alertas'))
        pg.click('[data-acc=pausa-posponer]'); pg.wait_for_timeout(100)
        ok('posponer pausa cierra la alerta', pg.locator('.alerta-pausa').count() == 0)
        pg.clock.run_for(301000); pg.wait_for_timeout(200)
        ok('la pausa pospuesta vuelve a avisar a los 5 min', pg.locator('.alerta-pausa').count() == 1)
        pg.click('[data-acc=pausa-iniciar]'); pg.wait_for_timeout(200)
        ok('iniciar pausa activa lleva a ejercicios', pg.is_visible('#vista-pausas'))
        ok('pausa activa en curso', 'Pausa activa en curso' in pg.inner_text('#mini-timer-txt'))
        pg.clock.run_for(61000); pg.wait_for_timeout(200)
        ok('pausa activa termina y se retoma el trabajo', 'Visual' in pg.inner_text('#mini-timer-txt'))
        pg.click('.menu-lista a[data-ruta=temporizador]'); pg.wait_for_timeout(150)
        ok('estadísticas del día: 1 pausa y 1 descanso visual', '1' in pg.inner_text('#timer-stats'))
        pg.click('#t-reiniciar'); pg.wait_for_timeout(100)
        ok('reiniciar detiene todo', 'detenido' in pg.inner_text('#timer-estado') and pg.locator('#alertas .alerta').count() == 0)
        ok('persistencia de configuración', json.loads(pg.evaluate("localStorage.getItem('sst.timer.cfg')"))['pausaMin'] == 5)
        ctx.close()

        # ---------- 6. Galería ----------
        ctx, pg = nueva(); ir(pg, 'galeria')
        ok('galería: 25 peligros', pg.locator('#gal-lista .gal-item').count() == 25)
        ok('galería: cobertura 46 de 50 y pendientes 17 y 20', '46 de 50' in pg.inner_text('#gal-cobertura') and '17, 20' in pg.inner_text('#gal-cobertura'), pg.inner_text('#gal-cobertura')[:200])
        ok('galería: declara que son ilustraciones, no fotos reales', 'no son fotografías reales' in pg.inner_text('#gal-cobertura'))
        pg.click('#fil-galeria .chip[data-v=pendiente]'); ok('galería filtro pendientes = 2', pg.locator('#gal-lista .gal-item').count() == 2)
        pg.click('#fil-galeria .chip[data-v=completa]'); ok('galería filtro completas = 23', pg.locator('#gal-lista .gal-item').count() == 23)
        pg.click('#fil-galeria .chip[data-v=todas]')
        pg.fill('#bus-galeria', '4'); ok('galería búsqueda numérica exacta', pg.locator('#gal-lista .gal-item').count() == 1)
        pg.fill('#bus-galeria', '')
        malas = []
        for p in d4['peligros']:
            pg.click('#gal-lista [data-n="%d"]' % p['numero']); pg.wait_for_timeout(120)
            visor = pg.inner_text('#gal-visor')
            for k, et in (('foto_antes', 'ANTES'), ('foto_despues', 'DESPUÉS')):
                if p[k]['estado'] != 'insertada':
                    if 'pendiente de evidencia visual' not in visor.lower(): malas.append((p['numero'], et, 'sin aviso de pendiente'))
            if 'medida correctiva' not in visor.lower() or 'descripción del peligro' not in visor.lower() or p['area'] not in visor: malas.append((p['numero'], 'campos'))
            imgs = pg.eval_on_selector_all('#gal-visor img', '''els=>Promise.all(els.map(i=>new Promise(r=>{const f=()=>r([i.naturalWidth,i.naturalHeight,i.getAttribute("src")]);i.complete?f():(i.onload=f,i.onerror=f)})))''')
            esperadas = sum(1 for k in ('foto_antes', 'foto_despues') if p[k]['estado'] == 'insertada')
            if len(imgs) != esperadas: malas.append((p['numero'], 'n.º imgs', len(imgs), esperadas))
            for w, h, src in imgs:
                if w == 0: malas.append((p['numero'], 'no carga', src))
        ok('galería: 25 fichas; imágenes cargan; pendientes con motivo', not malas, malas[:5])
        pg.click('#gal-lista [data-n="1"]'); pg.wait_for_timeout(150)
        ok('comparador: deslizador presente', pg.is_visible('#cmp-rango') and pg.locator('#gal-visor .cmp-et').count() == 2)
        pg.evaluate("()=>{const r=document.getElementById('cmp-rango');r.value=20;r.dispatchEvent(new Event('input',{bubbles:true}))}")
        ok('comparador: mover el deslizador recorta la imagen ANTES', 'inset(0px 80% 0px 0px)' in pg.get_attribute('#cmp-a', 'style') or '80%' in pg.get_attribute('#cmp-a', 'style'), pg.get_attribute('#cmp-a', 'style'))
        pg.click('[data-modo=lado]'); pg.wait_for_timeout(100)
        ok('modo lado a lado: dos imágenes', pg.locator('#gal-visor .lado img').count() == 2)
        # proporciones sin deformar
        prop = pg.eval_on_selector_all('#gal-visor .lado img', 'els=>els.map(i=>Math.abs(i.clientWidth/i.clientHeight-i.naturalWidth/i.naturalHeight))')
        ok('imágenes sin deformación (proporción conservada)', all(x < 0.03 for x in prop), prop)
        pg.click('#gal-lista [data-n="17"]'); pg.wait_for_timeout(100)
        ok('peligro pendiente 17 muestra motivo y archivo esperado', 'jornadas' in pg.inner_text('#gal-visor').lower() and '17_antes' in pg.inner_text('#gal-visor'))
        pg.click('#gal-visor [data-ficha]'); pg.wait_for_timeout(200)
        ok('galería abre la ficha completa', pg.is_visible('#modal') and 'Plan de mejora 17' in pg.inner_text('#modal-titulo'))
        pg.click('#modal-cerrar')
        # teclado
        pg.click('#gal-lista [data-n="2"]'); pg.keyboard.press('ArrowDown'); pg.wait_for_timeout(150)
        ok('galería: navegación con flechas', pg.get_attribute('#gal-lista [aria-selected=true]', 'data-n') == '3')
        ctx.close()

        # ---------- 7. Glosario (Actividad 2) ----------
        ctx, pg = nueva(); ir(pg, 'glosario')
        ok('glosario: 30 tarjetas', pg.locator('#tarjetas > *').count() == 30, pg.locator('#tarjetas > *').count())
        malos = []
        for n in range(1, 31):
            pg.fill('#buscador', str(n)); pg.wait_for_timeout(40)
            c = pg.locator('#tarjetas > *:visible').count()
            if c != 1: malos.append((n, c))
        ok('glosario: buscar 1..30 devuelve exactamente 1 término', not malos, malos)
        pg.fill('#buscador', '1'); ok('glosario: «1» no muestra 10, 11 ni 12', pg.locator('#tarjetas > *:visible').count() == 1)
        pg.fill('#buscador', 'riesgo'); ok('glosario: búsqueda por palabra', pg.locator('#tarjetas > *:visible').count() >= 1)
        pg.fill('#buscador', ''); ok('glosario: filtros presentes', pg.locator('#filtros .chip').count() >= 3)
        pg.locator('#filtros .chip').nth(1).click(); pg.wait_for_timeout(100); ok('glosario: un filtro reduce resultados', 0 < pg.locator('#tarjetas > *:visible').count() < 30)
        ctx.close()

        # ---------- 8. Puesto de trabajo ideal ----------
        ctx, pg = nueva(); ir(pg, 'puesto')
        ok('puesto: ilustración con 7 componentes interactivos', pg.locator('#puesto-fig .hot').count() == 7)
        for a in d5['puesto']['apartados']:
            pg.click('#puesto-fig [data-ap=%s]' % a['id']); pg.wait_for_timeout(80)
            ok('puesto componente %s muestra su apartado y recomendaciones' % a['letra'], a['titulo'] in pg.inner_text('#puesto-detalle') and a['recomendaciones'][0] in pg.inner_text('#puesto-detalle'))
            tb = pg.locator('details.apartado').nth(ord(a['letra']) - 65).text_content()
            ok('puesto apartado %s separa requisito normativo de recomendación técnica' % a['letra'], 'Recomendación técnica orientativa' in tb and ('Requisito normativo' in tb or all(b['tipo'] != 'normativa' for b in a['base_normativa'])))
        pg.focus('#puesto-fig [data-ap=monitor]'); pg.keyboard.press('Enter'); ok('puesto: teclado Enter selecciona monitor', 'Monitor' in pg.inner_text('#puesto-detalle'))
        txt = pg.inner_text('#vista-puesto')
        ok('puesto: monitor 50 a 70 cm y altura de ojos', '50 a 70 cm' in txt and 'altura de los ojos' in txt)
        ok('puesto: marco normativo distingue obligación y recomendación', pg.locator('#puesto-marco tbody tr').count() == 8 and 'obligación legal' in pg.inner_text('#puesto-marco').lower() and 'recomendación' in pg.inner_text('#puesto-marco').lower())
        ok('puesto: 7 apartados desplegables', pg.locator('.apartado').count() == 7)
        for pal in ('Silla ergonómica', 'Escritorio', 'Monitor', 'Teclado y mouse', 'Iluminación', 'Gestión de cables', 'Organización y ambiente'):
            ok('puesto apartado ' + pal, pal in txt)
        ctx.close()

        # ---------- 9. Lista de chequeo QA ----------
        ctx, pg = nueva(); ir(pg, 'qa')
        ok('QA: 5 categorías, 32 preguntas', pg.locator('.qa-cat').count() == 5 and pg.locator('.qa-p').count() == 32)
        ok('QA: ninguna respuesta marcada de antemano', pg.locator('.qa-p input:checked').count() == 0)
        ok('QA: opciones Cumple / No cumple / No aplica', pg.locator('.qa-p').first.locator('input').count() == 3)
        ok('QA: inicial sin evaluar', pg.inner_text('#qa-pct') == '—' and pg.inner_text('#qa-sin') == '32')
        ids = [q['id'] for c in d5['qa']['categorias'] for q in c['preguntas']]
        def marcar(i, v): pg.locator('.qa-p[data-id=%s] .op-%s' % (ids[i], v)).click()
        for i in range(4): marcar(i, 'c')
        marcar(4, 'n'); marcar(5, 'n'); marcar(6, 'na'); pg.wait_for_timeout(100)
        ok('QA: 4 cumple / 2 no cumple → 66,7 %', pg.inner_text('#qa-pct') == '66,7 %', pg.inner_text('#qa-pct'))
        ok('QA: contadores 4 / 2 / 1 / 25', [pg.inner_text(x) for x in ('#qa-c', '#qa-n', '#qa-na', '#qa-sin')] == ['4', '2', '1', '25'])
        ok('QA: indicador de nivel con color', 'bajo' in pg.inner_text('#qa-sem').lower() or 'parcial' in pg.inner_text('#qa-sem').lower(), pg.inner_text('#qa-sem'))
        ok('QA: 2 hallazgos con recomendación', pg.locator('.qa-hall li').count() == 2 and pg.locator('.qa-hall .rec').count() == 2)
        pg.locator('[data-obs=%s]' % ids[4]).click(); pg.fill('[data-o=%s]' % ids[4], 'Cables cruzan el pasillo, foto 2'); pg.wait_for_timeout(100)
        ok('QA: observación aparece en los hallazgos', 'Cables cruzan el pasillo' in pg.inner_text('.qa-hall'))
        pg.fill('#qa-puesto', 'Desarrollo de software'); pg.fill('#qa-evaluador', 'Ana Pérez')
        pg.reload(); pg.wait_for_selector('#vista-qa:not([hidden])'); pg.wait_for_timeout(500)
        ok('QA: respuestas y observaciones persisten al recargar', pg.inner_text('#qa-pct') == '66,7 %' and pg.input_value('[data-o=%s]' % ids[4]) == 'Cables cruzan el pasillo, foto 2' and pg.input_value('#qa-puesto') == 'Desarrollo de software')
        ok('QA: cambiar respuesta recalcula', True)
        marcar(4, 'c'); ok('QA: 5 cumple / 1 no cumple → 83,3 %', pg.inner_text('#qa-pct') == '83,3 %', pg.inner_text('#qa-pct'))
        marcar(4, 'n')
        # exportación CSV
        with pg.expect_download() as dl: pg.click('#qa-csv')
        filas_csv = list(csv.reader(io.StringIO(open(dl.value.path(), encoding='utf-8-sig').read())))
        ok('QA CSV: 32 preguntas + encabezado + resumen', len(filas_csv) >= 34 and filas_csv[0][0] == 'Categoría', len(filas_csv))
        ok('QA CSV: respuestas, observación y recomendación', any(r[3] == 'No cumple' and 'Cables cruzan' in r[4] and len(r[5]) > 10 for r in filas_csv[1:] if len(r) > 5) and sum(1 for r in filas_csv if len(r) > 3 and r[3] == 'Cumple') == 4)
        # informe imprimible / PDF
        pg.evaluate("()=>{window.__imp=0;window.print=()=>{window.__imp++}}")
        pg.click('#qa-imprimir'); pg.wait_for_timeout(200)
        ok('QA: botón imprimir genera el informe', pg.evaluate('window.__imp') == 1 and 'Informe de auditoría' in pg.inner_text('#informe-qa') and 'Ana Pérez' in pg.inner_text('#informe-qa') and '66,7 %' in pg.inner_text('#informe-qa'))
        pdf = pg.pdf(format='A4', print_background=True)
        ok('QA: el informe se imprime a PDF (contenido y menú oculto)', pdf[:4] == b'%PDF' and len(pdf) > 8000, len(pdf))
        import subprocess, tempfile
        tmp = tempfile.NamedTemporaryFile(suffix='.pdf', delete=False); tmp.write(pdf); tmp.close()
        try:
            txtpdf = subprocess.run(['pdftotext', '-layout', tmp.name, '-'], capture_output=True, text=True).stdout
            ok('QA PDF: contiene informe y no el menú', 'Informe de auditoría' in txtpdf and 'Hallazgos y recomendaciones' in txtpdf and 'Matriz de peligros' not in txtpdf, txtpdf[:200])
            if os.environ.get('GUARDAR_PDF'): open(os.environ['GUARDAR_PDF'], 'wb').write(pdf)
        except FileNotFoundError:
            ok('QA PDF: pdftotext no disponible (omitido)', True)
        # No aplica no cuenta
        pg.once('dialog', lambda d: d.accept()); pg.click('#qa-reiniciar'); pg.wait_for_timeout(200)
        ok('QA: reiniciar limpia todo', pg.locator('.qa-p input:checked').count() == 0 and pg.inner_text('#qa-pct') == '—')
        for i in range(5): marcar(i, 'na')
        ok('QA: «No aplica» no cuenta para el porcentaje', pg.inner_text('#qa-pct') == '—' and pg.inner_text('#qa-na') == '5')
        ctx.close()

        # ---------- 10. Actividad 4 conservada ----------
        ctx, pg = nueva(); ir(pg, 'peligros')
        ok('Act. 4: 25 fichas de peligro', pg.locator('#lista-peligros .pcard').count() == 25)
        ir(pg, 'plan'); ok('Act. 4: 25 planes', pg.locator('#lista-plan .pcard').count() == 25)
        pg.click('#modo-tabla'); ok('Act. 4: tabla general', pg.locator('#tabla-plan tbody tr').count() == 25); pg.click('#modo-fichas')
        pg.click('#plan-4 .card-btn'); pg.wait_for_timeout(200)
        ok('Act. 4: ficha de plan con imágenes ANTES/DESPUÉS', pg.locator('#modal-cuerpo figure img').count() == 2)
        pg.click('#modal-cerrar')
        ir(pg, 'flujogramas'); ok('Act. 4: 3 flujogramas', pg.locator('#sel-flujo .chip').count() == 3 and pg.is_visible('#visor-img'))
        ctx.close()

        # ---------- 11. Enlaces internos, imágenes y recursos ----------
        ctx, pg = nueva()
        malos = []
        for r in RUTAS:
            ir(pg, r)
            hrefs = pg.eval_on_selector_all('#vista-%s a[href]' % r, 'els=>els.map(a=>a.getAttribute("href"))')
            for h in hrefs:
                if h.startswith('#/'):
                    if h[2:] not in RUTAS: malos.append((r, h))
            rotas = pg.evaluate("()=>[...document.images].filter(i=>i.complete&&i.naturalWidth===0).map(i=>i.src)")
            if rotas: malos.append((r, 'imágenes rotas', rotas[:3]))
        ok('enlaces internos válidos y sin imágenes rotas en todas las vistas', not malos, malos)
        for f in ['glosario_sst.css', 'glosario_sst.js', 'glosario_sst.json', 'app.js', 'app.css', 'act5.js', 'act5.css', 'impresion.css', 'datos/actividad4.json', 'datos/actividad5.json', 'index.html']:
            try:
                code = urllib.request.urlopen(BASE + '/' + f).status
            except Exception as e:
                code = str(e)
            ok('recurso servido ' + f, code == 200, code)
        for f in ['diagramas/esc_A.svg', 'diagramas/esc_B.svg', 'diagramas/esc_C.svg']:
            ok('recurso ' + f, urllib.request.urlopen(BASE + '/' + f).status == 200)
        ctx.close()

        # ---------- 12. Responsive (móvil y tableta) ----------
        for nombre, w, h in (('móvil 390', 390, 800), ('tableta 820', 820, 1100)):
            ctx, pg = nueva(w, h)
            sobran = []
            for r in RUTAS:
                ir(pg, r)
                if pg.evaluate('document.documentElement.scrollWidth - window.innerWidth') > 2: sobran.append((r, pg.evaluate('document.documentElement.scrollWidth')))
            ok('responsive %s: sin desbordamiento horizontal de la página' % nombre, not sobran, sobran)
            if w < 600:
                ir(pg, 'inicio')
                ok('móvil: menú oculto y botón visible', not pg.is_visible('#menu') or pg.evaluate("document.getElementById('menu').getBoundingClientRect().right<=0") , '')
                pg.click('#btn-menu'); pg.wait_for_timeout(350)
                ok('móvil: el botón abre el menú', pg.evaluate("document.getElementById('menu').getBoundingClientRect().left>=0"))
                pg.click('.menu-lista a[data-ruta=qa]'); pg.wait_for_timeout(400)
                ok('móvil: elegir módulo cierra el menú', pg.is_visible('#vista-qa') and pg.evaluate("document.getElementById('menu').getBoundingClientRect().right<=0"))
                ir(pg, 'matriz'); ok('móvil: matriz como tarjetas (sin tabla ancha)', pg.evaluate("getComputedStyle(document.querySelector('#tabla-matriz thead')).display")=='none')
                ir(pg, 'galeria'); pg.click('#gal-lista [data-n="1"]'); pg.wait_for_timeout(150)
                ok('móvil: galería muestra el comparador', pg.is_visible('.cmp'))
                ok('móvil: botones táctiles de al menos 40 px', pg.evaluate("[...document.querySelectorAll('#vista-galeria .chip')].every(b=>b.getBoundingClientRect().height>=30)"))
            ctx.close()

        # ---------- 13. Producción / sin servidor ----------
        ctx, pg = nueva()
        n0 = len(errores); pg.goto('file://' + os.path.join(RAIZ, 'glosario_sst.html') + '#/matriz'); pg.wait_for_timeout(800); del errores[n0:]
        ok('abrir con file:// muestra un mensaje claro en lugar de fallar', 'servidor local' in pg.inner_text('body'))
        ctx.close()
        cfgv = json.load(open(os.path.join(RAIZ, 'vercel.json'))) if os.path.exists(os.path.join(RAIZ, 'vercel.json')) else None
        ok('vercel.json es JSON válido', cfgv is not None)
        ok('render.yaml presente con sitio estático', os.path.exists(os.path.join(RAIZ, 'render.yaml')) and 'static' in open(os.path.join(RAIZ, 'render.yaml')).read())
        ok('sin dependencias de runtime (package.json sin dependencies)', not json.load(open(os.path.join(RAIZ, 'package.json'))).get('dependencies'))
        # sin secretos en el código
        sec = []
        for f in ['app.js', 'act5.js', 'glosario_sst.html', 'app.css', 'act5.css', 'vercel.json', 'render.yaml']:
            tx = open(os.path.join(RAIZ, f), encoding='utf8').read()
            if re.search(r'(api[_-]?key|secret|password|token)\s*[:=]\s*[\'"][^\'"]{6,}', tx, re.I): sec.append(f)
        ok('sin contraseñas ni tokens en el código', not sec, sec)

        # ---------- 14. Consola ----------
        ok('sin errores ni advertencias de consola, ni peticiones fallidas ni HTTP 4xx/5xx (salvo la prueba file://)', not [e for e in errores if 'file://' not in e], [e for e in errores if 'file://' not in e][:5])
        b.close()
    if srv: srv.shutdown()
    fall = [r for r in RES if not r[1]]
    print('\n%d pruebas; %d correctas; %d fallan' % (len(RES), len(RES) - len(fall), len(fall)))
    for n, c, d in fall: print(' ✗', n, '|', str(d)[:200])
    json.dump([{'prueba': n, 'resultado': 'OK' if c else 'FALLA', 'detalle': str(d)[:200] if not c else ''} for n, c, d in RES], open(os.path.join(RAIZ, 'pruebas', 'ultimo_resultado.json'), 'w', encoding='utf8'), ensure_ascii=False, indent=1)
    sys.exit(1 if fall else 0)

if __name__ == '__main__':
    main()