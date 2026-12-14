/* Pedidos por WhatsApp: botón "+" en el menú, las promociones y los paquetes, carrito flotante y mensaje listo para enviar.
   El número sale de la hoja: fila "WhatsApp" en CONTACTO (o clave "whatsapp" en AJUSTES). Sin número, el carrito se ve igual pero el envío queda deshabilitado. */
(function () {
  'use strict';
  var KEY = 'bb-pedido', NK = 'bb-pedido-datos', cart = {}, wa = '', abierto = false, ultimo = null, items = [];
  try { cart = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { cart = {}; }
  var datos = {};
  try { datos = JSON.parse(localStorage.getItem(NK) || '{}') || {}; } catch (e) { datos = {}; }

  function guarda() { try { localStorage.setItem(KEY, JSON.stringify(cart)); } catch (e) {} }
  function guardaDatos() { try { localStorage.setItem(NK, JSON.stringify(datos)); } catch (e) {} }
  function $(id) { return document.getElementById(id); }
  function dinero(n) { return '$' + (Math.round(n * 100) / 100).toLocaleString('es-MX'); }
  function precio(t) { var m = String(t || '').replace(/,/g, '').match(/\d+(\.\d+)?/); return m ? parseFloat(m[0]) : 0; }
  function numero(v) {
    var d = String(v || '').replace(/\D/g, '');
    if (d.length === 10) return '52' + d;
    if (d.length === 13 && d.indexOf('521') === 0) return '52' + d.slice(3);
    return d.length >= 11 && d.length <= 15 ? d : '';
  }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  var REGLAS = [];
  function nm(s) { return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase(); }
  function coincide(term, nombre, cat) {
    term = nm(term); if (!term || term === 'todo' || term === 'todos') return true;
    var s = term.replace(/s$/, ''), n = nm(nombre), c = nm(cat);
    return n.indexOf(term) >= 0 || c.indexOf(term) >= 0 || n.indexOf(s) >= 0 || c.indexOf(s) >= 0;
  }
  /* Cada unidad del carrito entra en una sola promoción (la primera de la hoja que le toque). */
  function descuentos() {
    var u = [], out = [];
    Object.keys(cart).forEach(function (k) { for (var i = 0; i < cart[k].q; i++) u.push({ n: k, p: cart[k].p, c: cart[k].c || '', usada: false }); });
    REGLAS.forEach(function (g) {
      var r = nm(g.r).replace(/\s/g, ''), terms = String(g.a || '').split(/[,;]/), m = 0, e;
      e = u.filter(function (x) { return !x.usada && (terms.length === 1 && !terms[0].trim() ? true : terms.some(function (t) { return coincide(t, x.n, x.c); })); });
      var mm = r.match(/^(\d+)x(\d+)$/), pc = r.match(/^(\d+(?:\.\d+)?)%$/), fx = r.match(/^-?\$?(\d+(?:\.\d+)?)$/);
      if (mm && +mm[1] > +mm[2]) {
        var N = +mm[1], gratis = N - +mm[2];
        e.sort(function (a, b) { return b.p - a.p; });
        for (var i = 0; i + N <= e.length; i += N) {
          var gr = e.slice(i, i + N); gr.forEach(function (x) { x.usada = true; });
          for (var j = N - gratis; j < N; j++) m += gr[j].p;
        }
      } else if (pc && e.length) {
        e.forEach(function (x) { m += x.p * parseFloat(pc[1]) / 100; x.usada = true; });
      } else if (fx && e.length) {
        var sum = e.reduce(function (a, x) { return a + x.p; }, 0); m = Math.min(parseFloat(fx[1]), sum);
        e.forEach(function (x) { x.usada = true; });
      }
      m = Math.round(m * 100) / 100;
      if (m > 0) out.push({ n: g.n, m: m });
    });
    return out;
  }
  function totales() {
    var n = 0, s = 0;
    Object.keys(cart).forEach(function (k) { n += cart[k].q; s += cart[k].q * cart[k].p; });
    var d = descuentos(), td = d.reduce(function (a, x) { return a + x.m; }, 0);
    return { n: n, s: s, d: d, t: Math.max(0, Math.round((s - td) * 100) / 100) };
  }

  /* ---------- estilos ---------- */
  var st = document.createElement('style');
  st.textContent =
    '.pa{display:flex;flex-direction:column;align-items:flex-end;justify-content:center;gap:8px;flex:none}' +
    '.pc{display:flex;align-items:center;gap:6px;min-height:38px}.pc:empty{display:none}' +
    '.pc output{min-width:1.4em;text-align:center;font-weight:700;font-size:1.05rem}' +
    '.pb{width:38px;height:38px;padding:0;border-radius:50%;border:2px solid var(--white);background:var(--red);color:#fff;font:700 1.4rem/1 "Work Sans",sans-serif;cursor:pointer;display:grid;place-items:center;touch-action:manipulation}' +
    '.pb:disabled{background:#555;border-color:#888;color:#aaa;cursor:not-allowed;opacity:.65}.pb:disabled:active{transform:none}' +
    '.pb.menos{background:var(--black)}.pb:active{transform:scale(.92)}.pb:focus-visible{outline:3px solid #fff;outline-offset:2px}' +
    '#pdBar{position:fixed;z-index:7;display:none;align-items:center;justify-content:space-between;gap:12px;left:12px;right:12px;bottom:calc(76px + env(safe-area-inset-bottom,0px));padding:12px 18px;border:3px solid #000;border-radius:999px;background:var(--red);color:#fff;font:400 1.15rem Anton,Impact,sans-serif;letter-spacing:.04em;box-shadow:4px 4px 0 #000;cursor:pointer}' +
    '#pdBar.on{display:flex}#pdBar:focus-visible{outline:3px solid #fff;outline-offset:2px}' +
    '@media (min-width:761px){#pdBar{left:auto;right:24px;bottom:24px;min-width:280px}}' +
    '.pd-o{position:fixed;inset:0;z-index:60;display:none;align-items:center;justify-content:center;padding:14px;background:rgba(0,0,0,.75)}.pd-o.on{display:flex}' +
    '.pd-c{width:100%;max-width:420px;max-height:100%;overflow:auto;background:var(--white);color:#111;border:4px solid #000;border-radius:18px;box-shadow:7px 7px 0 var(--red);padding:18px 18px 16px}' +
    '.pd-c h2{font-size:2rem;line-height:1.05;color:var(--red);text-shadow:2px 2px 0 #000;margin:0 0 10px;text-align:center}' +
    '.pd-l{margin:0 0 8px}.pd-i{display:flex;align-items:center;gap:10px;padding:8px 0;border-bottom:1px dashed #b9a98f}' +
    '.pd-i span.n{flex:1;min-width:0;font-weight:600;line-height:1.2}.pd-i span.s{font:400 1.1rem Anton,Impact,sans-serif;color:var(--red);white-space:nowrap}' +
    '.pd-i .pc output{color:#111}.pd-i .pb{width:32px;height:32px;font-size:1.2rem}' +
    '.pd-d .n{color:#1a7f3c}.pd-d .s{color:#1a7f3c}' +
    '.pd-t{display:flex;justify-content:space-between;font:400 1.5rem Anton,Impact,sans-serif;margin:6px 0 12px}' +
    '.pd-c label{display:block;font-size:.8rem;font-weight:700;letter-spacing:.06em;text-transform:uppercase;margin:0 0 10px;color:#444}' +
    '.pd-c input,.pd-c select,.pd-c textarea{display:block;width:100%;margin-top:4px;padding:10px 12px;border:2px solid #111;border-radius:10px;background:#fff;color:#111;font:400 16px "Work Sans",sans-serif;text-transform:none;letter-spacing:0}' +
    '.pd-c label[hidden],.pd-n[hidden]{display:none}' +
    '.pd-go{display:block;text-align:center;text-decoration:none;background:#1fa855;color:#fff;border:3px solid #000;border-radius:999px;padding:11px 16px;box-shadow:3px 3px 0 #000;font:400 1.25rem Anton,Impact,sans-serif;letter-spacing:.04em;margin-top:4px}' +
    '.pd-go[aria-disabled="true"]{opacity:.45;filter:grayscale(.6);cursor:not-allowed}' +
    '.pd-r{display:flex;justify-content:space-between;gap:10px;margin-top:12px}.pd-r button{background:none;border:0;color:#333;font:600 .95rem "Work Sans",sans-serif;text-decoration:underline;cursor:pointer;padding:8px 4px}' +
    '@media (max-width:760px){.pd-on .panel{padding-bottom:calc(170px + env(safe-area-inset-bottom,0px))}}' +
    '.pd-n{font-size:.78rem;color:#555;text-align:center;margin-top:8px}';
  document.head.appendChild(st);

  /* ---------- carrito flotante y hoja del pedido ---------- */
  var bar = document.createElement('button');
  bar.type = 'button'; bar.id = 'pdBar';
  document.body.appendChild(bar);
  var ov = document.createElement('div');
  ov.className = 'pd-o'; ov.id = 'pdO'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-labelledby', 'pdT'); ov.hidden = true;
  ov.innerHTML = '<div class="pd-c"><h2 id="pdT">Tu pedido</h2><div class="pd-l" id="pdL"></div>' +
    '<div class="pd-t"><span>Total</span><b id="pdTot"></b></div>' +
    '<label>Tu nombre *<input id="pdN" autocomplete="name" maxlength="40" required></label>' +
    '<input type="hidden" id="pdM" value="A domicilio">' +
    '<label id="pdDl">Dirección de entrega *<input id="pdD" autocomplete="street-address" maxlength="120" required></label>' +
    '<label>Notas<textarea id="pdNo" rows="2" maxlength="200" placeholder="Sin cebolla, extra salsa…"></textarea></label>' +
    '<a class="pd-go" id="pdGo" target="_blank" rel="noopener">Enviar pedido por WhatsApp</a>' +
    '<p class="pd-n" id="pdAy">Se abre WhatsApp con tu pedido escrito; solo falta que lo envíes.</p>' +
    '<p class="pd-n" id="pdSin" hidden>El envío por WhatsApp no está disponible por ahora.</p>' +
    '<div class="pd-r"><button type="button" id="pdVac">Vaciar pedido</button><button type="button" id="pdCer">Seguir pidiendo</button></div></div>';
  document.body.appendChild(ov);

  function saludo() {
    var h = new Date().getHours();
    return h >= 5 && h < 12 ? 'Buenos días' : h >= 12 && h < 19 ? 'Buenas tardes' : 'Buenas noches';
  }
  function mensaje() {
    var t = totales(), nombre = $('pdN').value.trim(), modo = $('pdM').value, dir = $('pdD').value.trim(), notas = $('pdNo').value.trim();
    var L = [saludo() + ', Bajón del Barrio. ' + (nombre ? 'Mi nombre es ' + nombre + ' y me' : 'Me') + ' gustaría ordenar:', ''];
    Object.keys(cart).forEach(function (k) { var c = cart[k]; L.push(c.q + ' x ' + k + ' - ' + dinero(c.q * c.p)); });
    if (t.d.length) { L.push('', 'Subtotal: ' + dinero(t.s)); t.d.forEach(function (x) { L.push('Descuento ' + x.n + ': -' + dinero(x.m)); }); }
    L.push('', 'Total: ' + dinero(t.t));
    L.push(modo === 'A domicilio' ? 'Pedido a domicilio a la dirección: ' + (dir || '(falta dirección)') : modo === 'Comer aquí' ? 'Pedido para comer aquí' : 'Pedido para llevar');
    if (notas) L.push('Notas: ' + notas);
    return L.join('\n');
  }
  function enlace() {
    var a = $('pdGo'), falta = !$('pdN').value.trim() || !$('pdD').value.trim();
    a.setAttribute('aria-disabled', falta || !wa ? 'true' : 'false');
    if (wa) a.href = 'https://wa.me/' + wa + '?text=' + encodeURIComponent(mensaje()); else a.removeAttribute('href');
    $('pdSin').hidden = !!wa;
    $('pdAy').hidden = !wa;
  }
  function lista() {
    var h = '';
    Object.keys(cart).forEach(function (k) {
      var c = cart[k];
      h += '<div class="pd-i" data-k="' + esc(k) + '"><span class="n">' + esc(k) + '</span><div class="pc">' + stepper(k, c.q) + '</div><span class="s">' + dinero(c.q * c.p) + '</span></div>';
    });
    totales().d.forEach(function (x) { h += '<div class="pd-i pd-d"><span class="n">Descuento: ' + esc(x.n) + '</span><span class="s">−' + dinero(x.m) + '</span></div>'; });
    $('pdL').innerHTML = h;
    $('pdTot').textContent = dinero(totales().t);
  }
  function stepper(k, q) {
    return '<button type="button" class="pb menos" data-a="sub" aria-label="Quitar uno de ' + esc(k) + '">−</button><output aria-live="polite">' + q + '</output><button type="button" class="pb" data-a="add" aria-label="Agregar otro ' + esc(k) + '">+</button>';
  }
  function abre() {
    if (!totales().n) return;
    ultimo = document.activeElement;
    if (window.stat) window.stat('pedido_abre');
    $('pdN').value = datos.n || ''; $('pdM').value = 'A domicilio'; $('pdD').value = datos.d || '';
    lista(); enlace();
    ov.hidden = false; ov.classList.add('on'); abierto = true;
    $('pdGo').focus();
  }
  function cierra() {
    ov.classList.remove('on'); ov.hidden = true; abierto = false;
    if (ultimo && ultimo.focus) try { ultimo.focus(); } catch (e) {}
  }

  /* ---------- botones en el menú y los paquetes ---------- */
  function pinta(it) {
    if (it.nd) { it.c.innerHTML = '<button type="button" class="pb" disabled title="' + esc(it.nd) + '" aria-label="' + esc(it.n) + ': ' + esc(it.nd) + '">+</button>'; return; }
    var q = cart[it.n] ? cart[it.n].q : 0;
    it.c.innerHTML = q
      ? stepper(it.n, q)
      : '<button type="button" class="pb" data-a="add" aria-label="Agregar ' + esc(it.n) + ' al pedido">+</button>';
  }
  function categoria(el) {
    if (el.closest('#paquetes')) return 'Paquetes';
    if (el.closest('#promos')) return 'Promociones';
    var h = el.previousElementSibling;
    while (h && h.tagName !== 'H3') h = h.previousElementSibling;
    return h ? h.textContent.replace(/[▾▸▼▲]/g, '').trim() : '';
  }
  function decora() {
    document.querySelectorAll('#menu .item,#promos .promo.pq,#paquetes .promo.pq').forEach(function (el) {
      if (el.getAttribute('data-pd')) return;
      var b = el.querySelector('b'), pr = el.querySelector('.price');
      if (!b || !pr || !precio(pr.textContent)) return;   // sin precio no se puede pedir
      el.setAttribute('data-pd', '1');
      var box = document.createElement('div'), c = document.createElement('div');
      box.className = 'pa'; c.className = 'pc';
      pr.parentNode.insertBefore(box, pr); box.appendChild(pr); box.appendChild(c);
      var it = { el: el, n: b.textContent.trim(), p: precio(pr.textContent), c: c, cat: categoria(el), nd: el.getAttribute('data-nd') || '' };
      if (it.nd && cart[it.n]) { delete cart[it.n]; guarda(); }
      items.push(it); pinta(it);
    });
    items = items.filter(function (it) { return document.body.contains(it.el); });
  }
  function refresca() {
    var t = totales();
    items.forEach(pinta);
    bar.className = t.n ? 'on' : '';
    document.body.classList.toggle('pd-on', !!t.n);
    bar.innerHTML = '<span>Ver pedido · ' + t.n + (t.n === 1 ? ' producto' : ' productos') + '</span><span>' + dinero(t.t) + '</span>';
    if (abierto) { if (!t.n) cierra(); else { lista(); enlace(); } }
  }
  function cambia(nombre, p, d, cat) {
    var c = cart[nombre] || { p: p, q: 0 };
    c.p = p || c.p; if (cat) c.c = cat; c.q = Math.max(0, Math.min(30, c.q + d));
    if (d > 0 && window.stat) window.stat('agrega', nombre, c.p);
    if (c.q) cart[nombre] = c; else delete cart[nombre];
    guarda(); refresca();
  }

  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('button[data-a]');
    if (!b) return;
    var d = b.getAttribute('data-a') === 'add' ? 1 : -1, fila = b.closest('.pd-i');
    if (fila) { var k = fila.getAttribute('data-k'); if (cart[k]) cambia(k, cart[k].p, d); return; }
    var it = items.filter(function (x) { return x.c.contains(b); })[0];
    if (it) cambia(it.n, it.p, d, it.cat);
  });
  bar.addEventListener('click', abre);
  $('pdCer').addEventListener('click', cierra);
  $('pdVac').addEventListener('click', function () { cart = {}; guarda(); refresca(); cierra(); });
  ov.addEventListener('click', function (e) { if (e.target === ov) cierra(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && abierto) cierra(); });
  ['pdN', 'pdM', 'pdD', 'pdNo'].forEach(function (id) {
    $(id).addEventListener('input', function () { datos = { n: $('pdN').value, m: $('pdM').value, d: $('pdD').value }; guardaDatos(); enlace(); });
    $(id).addEventListener('change', function () { datos = { n: $('pdN').value, m: $('pdM').value, d: $('pdD').value }; guardaDatos(); enlace(); });
  });
  $('pdGo').addEventListener('click', function (e) {
    if (this.getAttribute('aria-disabled') === 'true') { e.preventDefault(); if (wa) ($('pdN').value.trim() ? $('pdD') : $('pdN')).focus(); return; }
    if (window.stat) window.stat('pedido_envia', $('pdM').value, totales().t);
  });

  /* ---------- se activa cuando la hoja entrega el número ---------- */
  window.__setReglas = function (r) { REGLAS = r || []; refresca(); };
  window.__setWA = function (v) { var n = numero(v); if (n === wa) return; wa = n; decora(); refresca(); };
  /* sin número, el carrito funciona igual; solo el envío queda deshabilitado */
  ['menu', 'promos', 'paquetes'].forEach(function (id) {
    var p = $(id);
    if (p && window.MutationObserver) new MutationObserver(function () { decora(); refresca(); }).observe(p, { childList: true });
  });
  decora();
  REGLAS = window.__reglas || [];
  window.__setWA(window.__waNum || '');
})();
