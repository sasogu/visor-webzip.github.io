# 3. El despliegue de EduTicTac solo abre paquetes del Banc de recursos y no contacta con terceros

Fecha: 2026-11-30 · Estado: aceptado

## Contexto

EduTicTac usa este fork como reproductor de los paquetes HTML, ZIP, SCORM, ELPX
y H5P que el profesorado sube al Banc de recursos (`recursos.edutictac.es`). Los
archivos los aloja la propia API de Recursos, que permite la descarga directa
desde el visor, así que no hacen falta proxys. EduTicTac no envía datos del
profesorado ni del alumnado a terceros, y el despliegue oficial del visor
contacta con corsproxy.io, cors.eu.org, Google Apps Script, jsDelivr, unpkg,
Google Fonts y api.h5p.org.

## Decisión

1. El visor se publica en `visor.edutictac.es`, un subdominio sin cookies,
   separado de Recursos, porque ejecuta el JavaScript de los paquetes subidos.
2. `config.js` deja `GAS_WEBAPP_URL` vacío y `VWZ_CORS_PROXIES` como lista vacía.
3. `VWZ_ALLOWED_ZIP_ORIGINS` limita las descargas a `https://recursos.edutictac.es`
   (y al propio equipo en desarrollo). `downloads.js` rechaza cualquier otra
   dirección con el mensaje `error.originNotAllowed`, en todos los puntos de
   entrada de descarga.
4. Las bibliotecas (fflate, PDF.js, JSZip, docx-preview, marked, KaTeX,
   h5p-standalone) y las tipografías se sirven desde `vendor/`.
   `scripts/fetch-vendor.sh` las descarga del registro npm con versiones fijas.
   `app.js` las referencia con `VWZ_VENDOR_BASE`.
5. `VWZ_H5P_API_BASE` vacío: no se consulta api.h5p.org. Un H5P sin bibliotecas
   muestra el aviso de exportarlo como paquete completo.
6. La portada sin recurso redirige al Banc de recursos (`VWZ_HOME_REDIRECT`),
   porque el flujo de «pegar un enlace de la nube» no aplica.

## Alternativas descartadas

- **Usar el visor oficial con enlaces**: dependería de un sitio ajeno, de los
  proxys públicos y del Google del autor original.
- **Proxy propio en la API de Recursos** para cualquier URL: abriría un proxy
  abierto y no hace falta si los paquetes se alojan en Recursos.

## Consecuencias

- Sin GAS no funciona la comprobación de versiones nuevas del gestor. Recursos
  debe dar a cada versión de un paquete una URL distinta.
- Los paquetes ya preparados por otro visor (`__vwz_folder_index.html`) pueden
  seguir cargando fflate desde unpkg: es contenido del paquete, no del visor.
- Al fusionar cambios del repositorio original hay que revisar `config.js`, las
  URL de bibliotecas de `app.js` y los textos de privacidad de `i18n.js`.

## Validación

Prueba con Playwright sobre un servidor local (`python3 -m http.server`), con
los ejemplos de `ejemplos/`: tetris.zip, visor_documentos.zip y
visor_archivos.zip se abren en modo `view=full` y `embed=1`. La página del visor
no hace ninguna petición fuera del propio origen. Una URL de otro origen muestra
`error.originNotAllowed` y oculta el botón «Abrir en pestaña nueva».
