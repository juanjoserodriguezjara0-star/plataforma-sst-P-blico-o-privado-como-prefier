# Plataforma SST – TecnoSoluciones Digitales S.A.S.

Plataforma web integrada (Actividades 2, 4 y 5 del programa SENA de Seguridad y Salud en el Trabajo). Empresa base: desarrollo de software, 10 trabajadores. Es un sitio estático (HTML + CSS + JavaScript, sin base de datos ni dependencias de ejecución).

## Cómo abrirla

La app lee archivos JSON, por lo que necesita un servidor web (si se abre con doble clic, `file://`, muestra un mensaje explicativo).

```
cd "actividad 3.1"
python -m http.server 8000
# abrir http://localhost:8000/   (index.html redirige a glosario_sst.html)
```

## Módulos (menú lateral)

| Módulo | Ruta | Qué hace |
|---|---|---|
| Inicio | `#/inicio` | Empresa, indicadores, accesos rápidos, estado de pausas y de la auditoría QA. |
| Matriz de peligros | `#/matriz` | 25 peligros con filtros (nivel, tipo, área), búsqueda, orden, ficha y exportación CSV. Columna GTC 45 = **Pendiente**. |
| Pausas activas | `#/pausas` | 15 ejercicios (manos/muñecas, cuello/tronco, vista) con pasos, duración, seguridad y cronómetro; rutina guiada. |
| Temporizador de fatiga | `#/temporizador` | Descanso visual 20-20-20 y pausa activa configurables; sigue corriendo al cambiar de módulo. |
| Galería antes/después | `#/galeria` | Comparación ANTES/DESPUÉS de los 25 peligros (46 de 50 imágenes; pendientes H17 y H20). |
| Glosario SST | `#/glosario` | Los 30 términos de la Actividad 2 (sin cambios), con búsqueda numérica exacta. |
| Puesto de trabajo ideal | `#/puesto` | Ilustración interactiva y 7 apartados (A–G); separa requisito normativo de recomendación técnica. |
| Lista de chequeo QA | `#/qa` | 32 preguntas en 5 categorías, % de cumplimiento, hallazgos, informe imprimible/PDF y CSV. |
| Información del proyecto | `#/info` | Alcance, fuentes y criterios. |

Se conservan las vistas de la Actividad 4: `#/peligros`, `#/plan`, `#/flujogramas`.

## Estructura

```
glosario_sst.html  index.html  app.js  act5.js  app.css  act5.css  impresion.css
glosario_sst.css/.js/.json   (Actividad 2, intactos)
datos/actividad4.json  datos/actividad5.json
fotos/ (46 ilustraciones)  diagramas/  pruebas/  evidencias/
vercel.json  render.yaml  package.json  .gitignore
DESPLIEGUE.md  INFORME_QA.md  documentos_actividad4/
```

## Pruebas

```
pip install playwright && playwright install chromium
python pruebas/pruebas_actividad5.py
```

Resultado de la última ejecución: ver `INFORME_QA.md`.

## Aclaraciones importantes

- Las imágenes ANTES/DESPUÉS son **ilustraciones generadas de referencia, no fotografías reales** de la empresa.
- **GTC 45**: no se calcularon niveles de deficiencia/exposición/probabilidad/consecuencia; se muestran como *Pendiente*. La prioridad (alta/media/baja) es la cualitativa definida en la Actividad 4.
- **Controles existentes**: no se inventaron; figuran como *Pendiente de verificar en la empresa*.
- Los umbrales de color del % de cumplimiento (≥90 y ≥70) son orientativos de la plataforma, no normativos.
- Las medidas de ergonomía (p. ej. monitor a 50–70 cm) son recomendaciones técnicas orientativas, no requisitos legales.
- El temporizador no sobrevive a recargar la página (se detiene); la configuración sí se guarda en el navegador.
- Las respuestas de la lista QA se guardan en el navegador (localStorage) y nunca se marcan automáticamente.

## Pendientes conocidos

Imágenes ANTES/DESPUÉS de los peligros 17 y 20; valoración GTC 45; controles existentes; publicación en línea (ver `DESPLIEGUE.md`).