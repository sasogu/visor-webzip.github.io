// Configuración del despliegue de EduTicTac (visor.edutictac.es).
//
// Este fork solo abre paquetes alojados en el Banc de recursos de EduTicTac:
//   - Sin Google Apps Script: no hay proxy en Google ni enlaces cortos.
//   - Sin proxys CORS públicos: la API de Recursos ya permite la descarga.
//   - Bibliotecas y tipografías servidas desde vendor/ (scripts/fetch-vendor.sh).
//   - Sin consultar api.h5p.org: los paquetes H5P deben incluir sus bibliotecas.
var GAS_WEBAPP_URL = '';
var VWZ_CORS_PROXIES = [];
var VWZ_H5P_API_BASE = '';
var VWZ_ALLOWED_ZIP_ORIGINS = ['https://recursos.edutictac.es'];
var VWZ_VENDOR_BASE = new URL('vendor/', (document.currentScript && document.currentScript.src) || location.href).href;

// En desarrollo local se aceptan también ZIP servidos desde el propio equipo.
(function () {
  var host = (location.hostname || '').toLowerCase();
  var isLocal = host === 'localhost' || host === '127.0.0.1' || host === '[::1]' || host.endsWith('.localhost');
  if (!isLocal) return;
  ['http://localhost:8000', 'http://127.0.0.1:8000', 'http://localhost:8004', 'http://127.0.0.1:8004', location.origin]
    .forEach(function (origin) {
      if (VWZ_ALLOWED_ZIP_ORIGINS.indexOf(origin) === -1) VWZ_ALLOWED_ZIP_ORIGINS.push(origin);
    });
})();

// El visor de EduTicTac no es una herramienta para publicar: sin recurso que
// abrir, se envía a la persona al Banc de recursos. En local se deja la portada.
var VWZ_HOME_REDIRECT = 'https://recursos.edutictac.es/';
(function () {
  var host = (location.hostname || '').toLowerCase();
  var isLocal = host === 'localhost' || host === '127.0.0.1' || host === '[::1]' || host.endsWith('.localhost');
  if (isLocal || !VWZ_HOME_REDIRECT) return;
  if (!/(^|\/)(index\.html)?$/.test(location.pathname)) return;
  var params = new URLSearchParams(location.search);
  if (['url', 'd', 'key', 'short', 's'].some(function (k) { return params.get(k); })) return;
  location.replace(VWZ_HOME_REDIRECT);
})();
