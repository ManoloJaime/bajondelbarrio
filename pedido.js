/* Pedidos por WhatsApp: botón "+" en el menú, las promociones y los paquetes, carrito flotante y mensaje listo para enviar.
   El número sale de la hoja: fila "WhatsApp" en CONTACTO (o clave "whatsapp" en AJUSTES). Sin número, el carrito se ve igual pero el envío queda deshabilitado. */
(function () {
  'use strict';
  var KEY = 'bb-pedido', NK = 'bb-pedido-datos', cart = {}, wa = '', abierto = false, ultimo = null, items = [];
  try { cart = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { cart = {}; }
  var BK = 'bb-pedido-b', bund = [];
  try { bund = JSON.parse(localStorage.getItem(BK) || '[]') || []; } catch (e) { bund = []; }
  function guardaB() { try { localStorage.setItem(BK, JSON.stringify(bund)); } catch (e) {} }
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
      var r = nm(g.r).replace(/\s/g, '');
      if (/^\d+x\d+$/.test(r)) return;   // NxM: se elige en la ventana de la promoción
      var terms = String(g.a || '').split(/[,;]/), m = 0, e;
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
  function bundDesc(b) {
    var p = b.items.map(function (x) { return x.p; }).sort(function (a, c) { return c - a; }), k = Math.max(0, b.N - b.M);
    return Math.round(p.slice(Math.max(0, p.length - k)).reduce(function (a, x) { return a + x; }, 0) * 100) / 100;
  }
  function agrupa(items) {
    var o = {}, L = [];
    items.forEach(function (x) { if (!o[x.n]) { o[x.n] = { n: x.n, q: 0, p: x.p }; L.push(o[x.n]); } o[x.n].q++; });
    return L;
  }
  function totales() {
    var n = 0, s = 0;
    Object.keys(cart).forEach(function (k) { n += cart[k].q; s += cart[k].q * cart[k].p; });
    bund.forEach(function (b) { b.items.forEach(function (x) { n++; s += x.p; }); });
    var d = descuentos();
    bund.forEach(function (b) { var m = bundDesc(b); if (m > 0) d.push({ n: b.n, m: m }); });
    var td = d.reduce(function (a, x) { return a + x.m; }, 0);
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
    '.pd-b .n small{display:block;font-weight:400;font-size:.8rem;color:#555;margin-top:2px}' +
    '.pk-o{position:fixed;inset:0;z-index:70;display:none;align-items:center;justify-content:center;padding:12px;background:rgba(0,0,0,.8)}.pk-o.on{display:flex}' +
    '.pk-c{width:100%;max-width:520px;max-height:100%;display:flex;flex-direction:column;background:var(--white);color:#111;border:4px solid #000;border-radius:18px;box-shadow:7px 7px 0 var(--red);padding:16px 14px 14px}' +
    '.pk-c h2{font-size:1.7rem;line-height:1.05;color:var(--red);text-shadow:2px 2px 0 #000;margin:0 0 4px;text-align:center}' +
    '.pk-s{margin:0 0 10px;text-align:center;font-weight:600;color:#444}' +
    '.pk-g{display:grid;grid-template-columns:repeat(2,1fr);gap:10px;overflow:auto;padding:4px 2px 10px;min-height:0}@media (min-width:520px){.pk-g{grid-template-columns:repeat(3,1fr)}}' +
    '.pk-i{position:relative}.pk-b{display:block;width:100%;padding:0;border:3px solid #111;border-radius:14px;background:#fff;color:#111;cursor:pointer;overflow:hidden;text-align:center;font:inherit}' +
    '.pk-b img{display:block;width:100%;aspect-ratio:1;object-fit:contain;background:#efe7d8;padding:6px}.pk-b{display:flex;flex-direction:column;justify-content:center}' +
    '.pk-n{display:block;padding:7px 6px 8px;word-break:break-word;font:400 1.02rem/1.1 Anton,Impact,sans-serif;letter-spacing:.02em}' +
    '.pk-i.on .pk-b{border-color:var(--red);box-shadow:0 0 0 3px var(--red)}' +
    '.pk-ck{position:absolute;top:6px;right:6px;min-width:30px;height:30px;padding:0 6px;border-radius:999px;background:var(--red);border:2px solid #fff;display:flex;align-items:center;justify-content:center;gap:2px;color:#fff;font:700 .8rem "Work Sans",sans-serif}.pk-ck svg{width:18px;height:18px}' +
    '.pk-m,.pk-p{position:absolute;bottom:44px;width:30px;height:30px;padding:0;border-radius:50%;border:2px solid #fff;background:#111;color:#fff;font:700 1.1rem/1 "Work Sans",sans-serif;cursor:pointer}.pk-m{left:6px}.pk-p{right:6px}' +
    '.pk-r{display:flex;gap:10px;margin-top:6px}.pk-r button{flex:1;padding:11px 12px;border-radius:999px;border:3px solid #000;font:400 1.15rem Anton,Impact,sans-serif;cursor:pointer;background:#fff;color:#111}' +
    '.pk-r .pk-ok{background:#1fa855;color:#fff;box-shadow:3px 3px 0 #000}.pk-r .pk-ok:disabled{opacity:.4;box-shadow:none;cursor:not-allowed;filter:grayscale(.6)}' +
    '.pd-toast{position:fixed;z-index:80;left:50%;bottom:calc(150px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);background:#111;color:#fff;border:2px solid #1fa855;border-radius:999px;padding:10px 18px;font:600 .95rem "Work Sans",sans-serif;box-shadow:0 4px 14px rgba(0,0,0,.5);max-width:92vw;text-align:center}' +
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
    bund.forEach(function (b) { if (L[L.length - 1] !== '') L.push(''); L.push('Promo ' + b.n + ':'); agrupa(b.items).forEach(function (g) { L.push(g.q + ' x ' + g.n + ' - ' + dinero(g.q * g.p)); }); });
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
    bund.forEach(function (b, i) {
      var sub = b.items.reduce(function (a, x) { return a + x.p; }, 0);
      h += '<div class="pd-i pd-b"><span class="n">Promo ' + esc(b.n) + '<small>' + agrupa(b.items).map(function (g) { return g.q + ' x ' + esc(g.n); }).join(', ') + '</small></span><span class="s">' + dinero(sub) + '</span><button type="button" class="pb menos" data-a="rmp" data-i="' + i + '" aria-label="Quitar promo ' + esc(b.n) + '">✕</button></div>';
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
    if (it.pk) { it.c.innerHTML = '<button type="button" class="pb" data-a="pick" aria-label="Elegir productos para ' + esc(it.n) + '">+</button>'; return; }
    var q = cart[it.n] ? cart[it.n].q : 0;
    it.c.innerHTML = q
      ? stepper(it.n, q)
      : '<button type="button" class="pb" data-a="add" aria-label="Agregar ' + esc(it.n) + ' al pedido">+</button>';
  }
  function categoria(el) {
    if (el.closest('#paquetes')) return 'Paquetes';
    if (el.closest('#promos')) return 'Promociones';
    for (var nodo = el; nodo && nodo.id !== 'menu'; nodo = nodo.parentElement) {   // el grupo puede estar dentro de un contenedor plegable
      var h = nodo.previousElementSibling;
      while (h && h.tagName !== 'H3') h = h.previousElementSibling;
      if (h) return h.textContent.replace(/[▾▸▼▲]/g, '').trim();
    }
    return '';
  }
  function decora() {
    document.querySelectorAll('#menu .item,#promos .promo.pq,#paquetes .promo.pq').forEach(function (el) {
      if (el.getAttribute('data-pd')) return;
      var b = el.querySelector('b'), pr = el.querySelector('.price');
      var rg = (el.getAttribute('data-rg') || '').match(/^(\d+)x(\d+)$/i);
      if (!b || (!rg && (!pr || !precio(pr.textContent)))) return;   // sin precio no se puede pedir (salvo promos NxM)
      el.setAttribute('data-pd', '1');
      var box = document.createElement('div'), c = document.createElement('div');
      box.className = 'pa'; c.className = 'pc';
      if (pr) { pr.parentNode.insertBefore(box, pr); box.appendChild(pr); } else el.appendChild(box);
      box.appendChild(c);
      var it = { el: el, n: b.textContent.trim(), p: pr ? precio(pr.textContent) : 0, c: c, cat: categoria(el), pk: rg ? { N: +rg[1], M: +rg[2], a: el.getAttribute('data-ap') || '' } : null, nd: el.getAttribute('data-nd') || '' };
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
    var ac = b.getAttribute('data-a');
    if (ac === 'rmp') { bund.splice(+b.getAttribute('data-i'), 1); guardaB(); refresca(); return; }
    if (ac === 'pick') { var ip = items.filter(function (x) { return x.c.contains(b); })[0]; if (ip && ip.pk) abrePick(ip); return; }
    var d = ac === 'add' ? 1 : -1, fila = b.closest('.pd-i');
    if (fila) { var k = fila.getAttribute('data-k'); if (cart[k]) cambia(k, cart[k].p, d); return; }
    var it = items.filter(function (x) { return x.c.contains(b); })[0];
    if (it) cambia(it.n, it.p, d, it.cat);
  });
  bar.addEventListener('click', abre);
  $('pdCer').addEventListener('click', cierra);
  $('pdVac').addEventListener('click', function () { cart = {}; bund = []; guarda(); guardaB(); refresca(); cierra(); });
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
  /* ---------- ventana para elegir los productos de una promo NxM ---------- */
  var pko = document.createElement('div'), pk = null;
  pko.className = 'pk-o'; pko.hidden = true; pko.setAttribute('role', 'dialog'); pko.setAttribute('aria-modal', 'true'); pko.setAttribute('aria-labelledby', 'pkT');
  pko.innerHTML = '<div class="pk-c"><h2 id="pkT"></h2><p class="pk-s" id="pkS" aria-live="polite"></p><div class="pk-g" id="pkG"></div>' +
    '<div class="pk-r"><button type="button" id="pkCan">Cancelar</button><button type="button" class="pk-ok" id="pkOk" disabled>Confirmar</button></div></div>';
  document.body.appendChild(pko);
  var CHECK = '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7"/></svg>';
  function pkTotal() { var t = 0; Object.keys(pk.sel).forEach(function (k) { t += pk.sel[k]; }); return t; }
  function pkPinta() {
    var t = pkTotal(), N = pk.it.pk.N;
    $('pkS').textContent = pk.list.length ? 'Elige ' + N + ' · llevas ' + t + ' de ' + N : 'No hay productos disponibles para esta promo.';
    $('pkOk').disabled = t !== N;
    $('pkG').innerHTML = pk.list.map(function (x, i) {
      var q = pk.sel[x.n] || 0;
      return '<div class="pk-i' + (q ? ' on' : '') + '"><button type="button" class="pk-b" data-i="' + i + '" aria-pressed="' + (q ? 'true' : 'false') + '" aria-label="' + esc(x.n) + '">' +
        (x.img ? '<img src="' + esc(x.img) + '" alt="" loading="lazy" onerror="this.remove()">' : '') + '<span class="pk-n">' + esc(x.n) + '</span></button>' +
        (q ? '<span class="pk-ck">' + CHECK + (q > 1 ? '×' + q : '') + '</span>' : '') +
        (q && t < N ? '<button type="button" class="pk-p" data-p="' + i + '" aria-label="Otra ' + esc(x.n) + '">+</button>' : '') +
        (q > 1 ? '<button type="button" class="pk-m" data-m="' + i + '" aria-label="Quitar una ' + esc(x.n) + '">−</button>' : '') + '</div>';
    }).join('');
  }
  function abrePick(it) {
    var terms = String(it.pk.a || '').split(/[,;]/), todos = terms.length === 1 && !terms[0].trim(), list = [], vistos = {};
    document.querySelectorAll('#menu .item').forEach(function (el) {
      if (el.getAttribute('data-nd')) return;
      var b = el.querySelector('b'), pr = el.querySelector('.price'), n = b ? b.textContent.trim() : '', p = pr ? precio(pr.textContent) : 0;
      if (!n || !p || vistos[n]) return;
      var cat = categoria(el);
      if (!todos && !terms.some(function (t) { return coincide(t, n, cat); })) return;
      var im = el.querySelector('.ti');
      vistos[n] = 1; list.push({ n: n, p: p, img: im ? im.getAttribute('src') : '' });
    });
    pk = { it: it, list: list, sel: {}, ultimo: document.activeElement };
    $('pkT').textContent = it.n;
    pkPinta();
    pko.hidden = false; pko.classList.add('on');
    $('pkCan').focus();
  }
  function cierraPick() { pko.classList.remove('on'); pko.hidden = true; if (pk && pk.ultimo && pk.ultimo.focus) try { pk.ultimo.focus(); } catch (e) {} pk = null; }
  function toast(t) {
    var d = document.createElement('div'); d.className = 'pd-toast'; d.setAttribute('role', 'status'); d.textContent = t;
    document.body.appendChild(d); setTimeout(function () { d.remove(); }, 3200);
  }
  $('pkG').addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b || !pk) return;
    var N = pk.it.pk.N, x;
    if (b.hasAttribute('data-i')) {
      x = pk.list[+b.getAttribute('data-i')];
      if (pk.sel[x.n]) delete pk.sel[x.n]; else if (pkTotal() < N) pk.sel[x.n] = 1;
    } else if (b.hasAttribute('data-p')) {
      x = pk.list[+b.getAttribute('data-p')]; if (pkTotal() < N) pk.sel[x.n] = (pk.sel[x.n] || 0) + 1;
    } else if (b.hasAttribute('data-m')) {
      x = pk.list[+b.getAttribute('data-m')]; if (pk.sel[x.n] > 1) pk.sel[x.n]--;
    }
    pkPinta();
  });
  $('pkCan').addEventListener('click', cierraPick);
  pko.addEventListener('click', function (e) { if (e.target === pko) cierraPick(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && pk) cierraPick(); });
  $('pkOk').addEventListener('click', function () {
    if (!pk || pkTotal() !== pk.it.pk.N) return;
    var P = pk.it.pk, its = [];
    pk.list.forEach(function (x) { for (var i = 0; i < (pk.sel[x.n] || 0); i++) its.push({ n: x.n, p: x.p }); });
    var b = { n: pk.it.n, N: P.N, M: P.M, items: its };
    bund.push(b); guardaB();
    if (window.stat) window.stat('promo_agrega', b.n, bundDesc(b));
    cierraPick(); refresca();
    toast('Promo agregada · ahorras ' + dinero(bundDesc(b)));
  });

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
