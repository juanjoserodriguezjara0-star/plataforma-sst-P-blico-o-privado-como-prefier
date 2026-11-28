# Informe de pruebas – Plataforma SST (Actividad 5)

Fecha: 2026-11-27 · Herramienta: Playwright 1.63 + Chromium (Chrome headless) · Servidor local `python -m http.server`.
Script: `pruebas/pruebas_actividad5.py` · Resultado por prueba: `pruebas/ultimo_resultado.json`.

## Resultado
**312 pruebas ejecutadas, 312 correctas, 0 fallidas** (última ejecución, tras corregir los hallazgos de abajo).

| Área | Qué se verificó |
|---|---|
| Integridad | Hash de glosario_sst.css/.js/.json sin cambios; 25 peligros numerados 1–25 con contenido técnico idéntico (hash); 3 flujogramas; 15 ejercicios (5×3); 32 preguntas QA; 7 apartados A–G |
| Imágenes | 46 archivos existen, nombre esperado correcto, cargan sin deformarse; 4 pendientes (H17, H20) con motivo |
| Navegación | 12 enlaces de menú, vista y estado activo, ruta desconocida → Inicio |
| Inicio | Indicadores (25/10/14/1/30/46 de 50), 11 accesos válidos, estado de pausas y QA |
| Matriz | Filtros nivel/tipo/área y combinados, búsqueda con y sin tilde, búsqueda numérica exacta, orden, ficha, GTC 45 «Pendiente», CSV (completo y filtrado) |
| Pausas | Categorías, cuenta regresiva, pausar/reiniciar, rutina guiada completa (reloj simulado) |
| Temporizador | Valores por defecto 20/20/60/5, validación, iniciar/pausar/reanudar/reiniciar, no se reinicia al cambiar de módulo, alerta visual y de pausa, posponer, no bloqueante, se retira sola, estadísticas, persistencia de configuración |
| Galería | 25 fichas, filtros, comparador (deslizador y lado a lado), pendientes con motivo, ficha completa, teclado |
| Glosario | 30 tarjetas; buscar 1…30 devuelve exactamente un término; filtros |
| Puesto ideal | 7 componentes interactivos, contenido por apartado, teclado, marco normativo vs. recomendación |
| QA | Sin respuestas precargadas, cálculo (4 cumple + 2 no cumple + 1 N/A = 66,7 %), N/A excluido, hallazgos, persistencia, CSV, informe imprimible y PDF |
| Actividad 4 | Peligros, planes, tabla, fichas con imágenes, flujogramas |
| Enlaces/recursos | Enlaces internos, imágenes rotas, 11 recursos HTTP 200 |
| Responsive | Sin desbordamiento horizontal en 12 vistas a 390 px y 820 px; menú móvil; matriz como tarjetas |
| Consola | Cero errores/advertencias, peticiones fallidas o HTTP 4xx/5xx |

## Hallazgos corregidos durante las pruebas
1. Galería: al elegir un peligro se perdía el foco y las flechas del teclado no avanzaban → se devuelve el foco al elemento.
2. Una clase CSS `alerta` se usaba también en el indicador «riesgo alto» del Inicio y en las alertas del temporizador → renombrada a `kpi-alto`.
3. Varias pruebas propias usaban selectores o textos incorrectos (corregidas; no eran fallos de la app).

## Suite anterior (Actividad 4)
`/t_app.py` (227 pruebas): 224 correctas; 3 obsoletas por el rediseño pedido (el Inicio ya no tiene 4 accesos y el menú móvil ahora es un cajón lateral). Esas comprobaciones están cubiertas por la suite nueva.

## No probado / limitaciones
- Solo Chromium; no se probó en Firefox, Safari ni dispositivos físicos.
- No se ejecutó contra una URL pública (la plataforma **no está publicada**).
- La impresión se verificó generando PDF con el navegador (no con una impresora real); el sonido/notificaciones del navegador no se probaron de forma automática.
- No se hizo una auditoría formal de accesibilidad (solo roles/etiquetas básicas y navegación por teclado en galería y puesto).
- Las pruebas del temporizador usan reloj simulado; no se esperó en tiempo real 20 o 60 minutos.