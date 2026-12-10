/* Estadísticas anónimas del sitio → hoja de Google (el script vive en la hoja de Google).
   Sin cookies, sin IP, sin datos personales: cada visitante es un código al azar guardado en su navegador.
   Para que tus propias visitas no cuenten, abre una vez  monono.art/?stats=off  en cada dispositivo (?stats=on lo reactiva). */
(function () {
  'use strict';
  var STATS_URL = '';   // ← pega aquí la URL de tu app web (termina en /exec). Vacía = no se registra nada.
  var KEY = 'bb-nostats';

  try {
    var m = /[?&]stats=(on|off)\b/.exec(location.search);
    if (m) { if (m[1] === 'off') localStorage.setItem(KEY, '1'); else localStorage.removeItem(KEY); }
  } catch (e) {}
  function apagado() {
    try { if (localStorage.getItem(KEY)) return true; } catch (e) {}
    return !STATS_URL || navigator.webdriver || /bot|crawl|spider|headless|lighthouse/i.test(navigator.userAgent) ||
      /^(localhost|127\.|0\.0\.0\.0)/.test(location.hostname);
  }
  if (apagado()) { window.stat = function () {}; return; }

  function azar() { return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4); }
  var vid = '';
  try { vid = localStorage.getItem('bb-vid') || ''; if (!vid) { vid = azar(); localStorage.setItem('bb-vid', vid); } } catch (e) { vid = azar(); }

  function origen() {
    var p = /[?&](?:src|de)=([\w\-.]{1,30})/.exec(location.search);
    if (p) return p[1].toLowerCase();
    try { var h = new URL(document.referrer).hostname.replace(/^www\./, ''); if (h && h !== location.hostname.replace(/^www\./, '')) return h; } catch (e) {}
    return 'directo';
  }
  var src = '';
  try { src = sessionStorage.getItem('bb-src') || ''; if (!src) { src = origen(); sessionStorage.setItem('bb-src', src); } } catch (e) { src = origen(); }
  var dev = Math.min(screen.width, screen.height) < 700 ? 'celular' : Math.min(screen.width, screen.height) < 1000 ? 'tablet' : 'escritorio';

  var cola = [], timer = 0;
  function envia() {
    clearTimeout(timer); timer = 0;
    if (!cola.length) return;
    var lote = cola.splice(0, 25);
    try {
      fetch(STATS_URL, { method: 'POST', body: JSON.stringify({ v: vid, o: src, d: dev, e: lote }), keepalive: true, mode: 'no-cors' }).catch(function () {});
    } catch (e) {}
    if (cola.length) envia();
  }
  window.stat = function (t, d, n) {
    cola.push({ t: t, d: d == null ? '' : String(d).slice(0, 80), n: n });
    if (!timer) timer = setTimeout(envia, 4000);
  };
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden') envia(); });
  addEventListener('pagehide', envia);

  /* ---- eventos automáticos ---- */
  try { if (!sessionStorage.getItem('bb-visita')) { sessionStorage.setItem('bb-visita', '1'); stat('visita'); } } catch (e) { stat('visita'); }

  // sección abierta (Menú, Promos, Paquetes, Contacto): la página avisa a __chefSync cada vez que cambia
  var sync = window.__chefSync;
  if (typeof sync === 'function') window.__chefSync = function (id) { if (id) stat('seccion', id); return sync.apply(this, arguments); };

  // canción reproducida
  document.addEventListener('play', function (e) {
    if (e.target && e.target.tagName === 'AUDIO') { var t = document.getElementById('tt'); stat('cancion', t ? t.textContent : ''); }
  }, true);

  // invitación del chef (celular)
  var jg = document.getElementById('jg');
  if (jg && window.MutationObserver) {
    var antes = false;
    new MutationObserver(function () { var on = jg.classList.contains('on'); if (on && !antes) stat('chef_invita'); antes = on; }).observe(jg, { attributes: true, attributeFilter: ['class'] });
  }
  document.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('#jgOk')) { stat('chef_acepta'); envia(); } });
})();
