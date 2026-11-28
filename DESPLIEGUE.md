# Despliegue de la Plataforma SST

**Estado: preparada para publicar, NO publicada.** No existe una URL pública verificada. Publicar requiere iniciar sesión en tu cuenta (GitHub y Vercel o Render); eso debes hacerlo tú. Nunca compartas contraseñas ni tokens en el chat.

Compatibilidad: sitio estático sin build ni variables de entorno. Archivos listos: `index.html`, `vercel.json`, `render.yaml`, `package.json`, `.gitignore`.

## Paso 1 – Subir a GitHub
1. Crea un repositorio nuevo vacío en https://github.com/new (p. ej. `plataforma-sst`).
2. En la carpeta del proyecto:
```
git init
git add .
git commit -m "Plataforma SST - Actividad 5"
git branch -M main
git remote add origin https://github.com/TU_USUARIO/plataforma-sst.git
git push -u origin main
```
(Si `git push` pide autenticación, usa el inicio de sesión del navegador o GitHub Desktop.)

## Opción A – Vercel
1. Entra a https://vercel.com e inicia sesión con GitHub.
2. *Add New → Project* → importa `plataforma-sst`.
3. Framework Preset: **Other**. Build Command: vacío. Output Directory: vacío (raíz). *Deploy*.
4. Abre la URL que te muestre Vercel.

## Opción B – Render
1. Entra a https://render.com e inicia sesión con GitHub.
2. *New → Static Site* (o *Blueprint* para usar `render.yaml`) → elige el repositorio.
3. Build Command: `echo sitio estatico` · Publish Directory: `.` · *Create Static Site*.

## Verificación posterior (hazla tú con la URL real)
- Abre `/`, debe redirigir a la plataforma y mostrar el Inicio.
- Recorre los 9 módulos; confirma que cargan la matriz, el glosario (30), las imágenes y el temporizador.
- En las herramientas del navegador (F12 → Consola) no debe haber errores.
- Puedes ejecutar `python pruebas/pruebas_actividad5.py https://TU-URL` para repetir las pruebas automáticas contra producción.