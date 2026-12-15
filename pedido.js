/* Pedidos por WhatsApp: botón "+" en el menú, las promociones y los paquetes, carrito flotante y mensaje listo para enviar.
   El número sale de la hoja: fila "WhatsApp" en CONTACTO (o clave "whatsapp" en AJUSTES). Sin número, el carrito se ve igual pero el envío queda deshabilitado. */
(function () {
  'use strict';
  var KEY = 'bb-pedido', NK = 'bb-pedido-datos', cart = {}, wa = '', abierto = false, ultimo = null, items = [];
  try { cart = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { cart = {}; }
  var BK = 'bb-pedido-b', bund = [];
  try { bund = JSON.parse(localStorage.getItem(BK) || '[]') || []; } catch (e) { bund = []; }
  var OK = 'bb-pedido-o', oferta = {};
  try { oferta = JSON.parse(localStorage.getItem(OK) || '{}') || {}; } catch (e) { oferta = {}; }
  function guardaO() { try { localStorage.setItem(OK, JSON.stringify(oferta)); } catch (e) {} }
  function guardaB() { try { localStorage.setItem(BK, JSON.stringify(bund)); } catch (e) {} }
  var datos = {};
  try { datos = JSON.parse(localStorage.getItem(NK) || '{}') || {}; } catch (e) { datos = {}; }

  function guarda() { try { localStorage.setItem(KEY, JSON.stringify(cart)); } catch (e) {} guardaO(); }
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
  /* Regalos: una pieza por cada "minimo" artículos que cumplan la promo (cuentan los del carrito y los de promos elegidas). */
  function regalos() {
    var out = [], u = [];
    Object.keys(cart).forEach(function (k) { for (var i = 0; i < cart[k].q; i++) u.push({ n: k, c: cart[k].c || '' }); });
    bund.forEach(function (b) { b.items.forEach(function (x) { u.push({ n: x.n, c: x.c || '' }); }); });
    REGLAS.forEach(function (g) {
      var gm = String(g.r || '').match(/^\s*regalo\s*:\s*(.+)$/i); if (!gm) return;
      /* "regalo: Papas francesas", "regalo: 2 Papas francesas" o "regalo: 2 Papas francesas por $10" (cantidad y precio por cada grupo) */
      var pm = gm[1].trim().match(/^(?:(\d+)\s*x?\s+)?(.+?)(?:\s+por\s+\$?\s*(\d+(?:\.\d+)?))?$/i), cant = pm && pm[1] ? Math.max(1, parseInt(pm[1], 10)) : 1, pre = pm && pm[3] ? parseFloat(pm[3]) : 0;
      if (pm) gm = [gm[0], pm[2].trim()];
      var terms = String(g.a || '').split(/[,;]/), todos = terms.length === 1 && !terms[0].trim(), min = Math.max(1, parseInt(g.m, 10) || 1);
      var n = u.filter(function (x) { return todos || terms.some(function (t) { return t.trim() && coincide(t, x.n, x.c); }); }).length, q = Math.floor(n / min);
      if (pre > 0) {   /* oferta con precio: el cliente decide si la agrega */
        if (q > 0) out.push({ n: gm[1].trim(), q: q * cant, p: g.n, pr: Math.round(q * pre * 100) / 100, opt: 1, ok: !!oferta[g.n] });
        else if (oferta[g.n]) delete oferta[g.n];
      } else if (q > 0) out.push({ n: gm[1].trim(), q: q * cant, p: g.n, pr: 0 });
    });
    return out;
  }
  function totales() {
    var n = 0, s = 0;
    Object.keys(cart).forEach(function (k) { n += cart[k].q; s += cart[k].q * cart[k].p; });
    bund.forEach(function (b) { b.items.forEach(function (x) { n++; s += x.p; }); });
    var d = descuentos(), todas = regalos(), of = todas.filter(function (x) { return x.opt && !x.ok; }), g = todas.filter(function (x) { return !x.opt || x.ok; });
    g.forEach(function (x) { s += x.pr || 0; });   /* piezas con precio especial ("por $10") suman al subtotal */
    bund.forEach(function (b) { var m = bundDesc(b); if (m > 0) d.push({ n: b.n, m: m, b: 1 }); });
    var td = d.reduce(function (a, x) { return a + x.m; }, 0);
    return { n: n, s: s, d: d, g: g, of: of, t: Math.max(0, Math.round((s - td) * 100) / 100) };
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
    '.pm{display:inline-block;vertical-align:middle;margin:0 0 0 8px;padding:0;border:0;background:none;cursor:pointer;line-height:0;-webkit-tap-highlight-color:transparent}.pm svg{display:block;height:30px;width:auto;filter:drop-shadow(0 1px 2px rgba(0,0,0,.5))}.pm:focus-visible{outline:3px solid #fff;outline-offset:2px;border-radius:6px}' +
    '.pd-b{padding:8px 0 6px;border-bottom:1px dashed #b9a98f}.pd-bh{display:flex;align-items:center;justify-content:space-between;gap:10px;font:400 1.15rem Anton,Impact,sans-serif;letter-spacing:.02em}' +
    '.pd-bh .pb{width:30px;height:30px;font-size:1rem}.pd-bi{display:flex;align-items:baseline;gap:8px;padding:3px 0 3px 12px;font-size:.95rem}.pd-bi span:first-child{flex:1;min-width:0}' +
    '.pd-bi span:nth-child(2){font:400 1.05rem Anton,Impact,sans-serif;color:var(--red);white-space:nowrap}.pd-bi .tach{text-decoration:line-through;color:#888}.pd-bi em{font:700 .75rem "Work Sans",sans-serif;font-style:normal;text-transform:uppercase;color:#1a7f3c}' +
    '.pd-of{align-items:center;background:#fff4d6;border-radius:10px;padding:8px 10px}.pd-oa{flex:none;border:0;border-radius:999px;background:var(--red);color:#fff;font:700 .9rem "Work Sans",sans-serif;padding:8px 14px;cursor:pointer}.pd-i .s{white-space:nowrap}.pd-i .s .pb{vertical-align:middle;margin-left:6px}' +
    '.pd-bi.pd-d{color:#1a7f3c;font-weight:600}.pd-bi.pd-d span:nth-child(2){color:#1a7f3c}' +
    '.pd-i .n small{display:block;font-weight:400;font-size:.8rem;line-height:1.25;color:#555;margin-top:2px}' +
    '.pd-d .n small{display:block;font-weight:400;font-size:.8rem;color:#555}' +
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
    '.pd-av{padding:0;background:none;border:0;color:inherit;font:inherit;text-decoration:underline;cursor:pointer}' +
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
    '<p class="pd-n pd-pv">Usamos tu nombre y dirección solo para preparar y entregar tu pedido. <button type="button" class="pd-av" data-av>Aviso de privacidad</button></p>' +
    '<p class="pd-n" id="pdAy">Se abre WhatsApp con tu pedido escrito; solo falta que lo envíes.</p>' +
    '<p class="pd-n" id="pdSin" hidden>El envío por WhatsApp no está disponible por ahora.</p>' +
    '<div class="pd-r"><button type="button" id="pdVac">Vaciar pedido</button><button type="button" id="pdCer">Seguir pidiendo</button></div></div>';
  document.body.appendChild(ov);

  function saludo() {
    var h = new Date().getHours();
    return h >= 5 && h < 12 ? 'Buenos días' : h >= 12 && h < 19 ? 'Buenas tardes' : 'Buenas noches';
  }
  function neg(t) { t = String(t).replace(/[*\n\r]+/g, ' ').trim(); return t ? '*' + t + '*' : ''; }
  function mensaje() {
    var t = totales(), nombre = $('pdN').value.trim(), modo = $('pdM').value, dir = $('pdD').value.trim(), notas = $('pdNo').value.trim();
    var L = [saludo() + ', Bajón del Barrio. ' + (nombre ? 'Mi nombre es ' + neg(nombre) + ' y me' : 'Me') + ' gustaría ordenar:', ''];
    Object.keys(cart).forEach(function (k) { var c = cart[k]; L.push(c.q + ' x ' + k + ' - ' + dinero(c.q * c.p)); if (c.i) L.push('   Incluye: ' + c.i); });
    bund.forEach(function (b) { if (L[L.length - 1] !== '') L.push(''); L.push('Promo ' + b.n + ':'); agrupa(b.items).forEach(function (g) { L.push(g.q + ' x ' + g.n + ' - ' + dinero(g.q * g.p)); }); });
    if (t.g.length) { if (L[L.length - 1] !== '') L.push(''); t.g.forEach(function (x) { L.push(x.pr ? 'Promo ' + x.p + ': ' + x.q + ' x ' + x.n + ' - ' + dinero(x.pr) : 'Regalo (' + x.p + '): ' + x.q + ' x ' + x.n); }); }
    if (t.d.length) { L.push('', 'Subtotal: ' + dinero(t.s)); t.d.forEach(function (x) { L.push('Descuento ' + x.n + ': -' + dinero(x.m)); }); }
    L.push('', 'Total: ' + dinero(t.t));
    L.push(modo === 'A domicilio' ? 'Pedido a domicilio a la dirección: ' + (dir ? neg(dir) : '(falta dirección)') : modo === 'Comer aquí' ? 'Pedido para comer aquí' : 'Pedido para llevar');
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
      h += '<div class="pd-i" data-k="' + esc(k) + '"><span class="n">' + esc(k) + (c.i ? '<small>' + esc(c.i) + '</small>' : '') + '</span><div class="pc">' + stepper(k, c.q) + '</div><span class="s">' + dinero(c.q * c.p) + '</span></div>';
    });
    bund.forEach(function (b, i) {
      var k = Math.max(0, b.N - b.M), orden = b.items.map(function (x, j) { return j; }).sort(function (a, c) { return b.items[c].p - b.items[a].p || c - a; }), gratis = {};
      orden.slice(Math.max(0, orden.length - k)).forEach(function (j) { gratis[j] = 1; });
      h += '<div class="pd-b"><div class="pd-bh"><span>Promo ' + esc(b.n) + '</span><button type="button" class="pb menos" data-a="rmp" data-i="' + i + '" aria-label="Quitar promo ' + esc(b.n) + '">✕</button></div>';
      b.items.forEach(function (x, j) { h += '<div class="pd-bi"><span>1 x ' + esc(x.n) + '</span><span class="' + (gratis[j] ? 'tach' : '') + '">' + dinero(x.p) + '</span>' + (gratis[j] ? '<em>Gratis</em>' : '') + '</div>'; });
      var m = bundDesc(b);
      if (m > 0) h += '<div class="pd-bi pd-d"><span>Descuento ' + esc(b.n) + '</span><span>−' + dinero(m) + '</span></div>';
      h += '</div>';
    });
    totales().d.forEach(function (x) { if (x.b) return; h += '<div class="pd-i pd-d"><span class="n">Descuento: ' + esc(x.n) + '</span><span class="s">−' + dinero(x.m) + '</span></div>'; });
    totales().g.forEach(function (x) { h += '<div class="pd-i pd-d"><span class="n">' + (x.pr ? '' : 'Regalo: ') + x.q + ' x ' + esc(x.n) + '<small>' + esc(x.p) + '</small></span><span class="s">' + (x.pr ? dinero(x.pr) + ' <button type="button" class="pb menos" data-a="ofq" data-n="' + esc(x.p) + '" aria-label="Quitar ' + esc(x.p) + '">✕</button>' : 'Gratis') + '</span></div>'; });
    totales().of.forEach(function (x) { h += '<div class="pd-i pd-of"><span class="n">Oferta ' + esc(x.p) + ': ' + x.q + ' x ' + esc(x.n) + ' por ' + dinero(x.pr) + '</span><button type="button" class="pd-oa" data-a="ofa" data-n="' + esc(x.p) + '">Agregar</button></div>'; });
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
  var BADGE = '<svg viewBox="0 312 612 162" aria-hidden="true" focusable="false"><path fill="#f2d217" d="M124.74,469.34c-3.05,0-6.01-.98-8.56-2.83l-27.52-20c-.62-.45-1.36-.69-2.13-.69s-1.5.24-2.13.69l-27.52,20c-2.55,1.85-5.51,2.83-8.56,2.83-4.68,0-9.14-2.29-11.93-6.13-2.74-3.78-3.47-8.53-2.01-13.04l10.51-32.35c.49-1.5-.04-3.12-1.31-4.04l-27.52-20c-5.22-3.79-7.3-10.21-5.31-16.34,1.99-6.14,7.45-10.1,13.9-10.1h34.02c1.57,0,2.96-1,3.44-2.5l10.51-32.35c1.99-6.14,7.45-10.1,13.9-10.1s11.91,3.96,13.9,10.1l5.51,16.97h480.3c8.94,0,16.21,7.27,16.21,16.21v60.4c0,8.94-7.27,16.21-16.21,16.21H136.1l2.56,7.89c1.47,4.51.74,9.27-2.01,13.04-2.79,3.84-7.25,6.13-11.93,6.13Z"/><path d="M86.53,327.88c3.65,0,7.31,2.1,8.67,6.3l6.75,20.77h484.3c5.92,0,10.71,4.8,10.71,10.71v60.4c0,5.92-4.8,10.71-10.71,10.71H128.53l4.9,15.09c2.08,6.4-3,11.98-8.7,11.98-1.78,0-3.63-.55-5.33-1.78l-27.52-20c-1.6-1.16-3.48-1.74-5.36-1.74s-3.76.58-5.36,1.74l-27.52,20c-1.7,1.24-3.54,1.78-5.33,1.78-5.7,0-10.78-5.58-8.7-11.98l10.51-32.35c1.22-3.76-.12-7.87-3.31-10.19l-27.52-20c-7.15-5.19-3.47-16.49,5.36-16.49h34.02c3.95,0,7.45-2.54,8.67-6.3l10.51-32.35c1.36-4.2,5.02-6.3,8.67-6.3M86.53,316.88c-8.74,0-16.43,5.59-19.13,13.9l-10.09,31.05H24.66c-8.74,0-16.43,5.59-19.13,13.9-2.7,8.31.24,17.35,7.31,22.49l26.41,19.19-10.09,31.05c-2.02,6.21-1,12.76,2.79,17.98,3.82,5.26,9.94,8.4,16.38,8.4,4.22,0,8.3-1.34,11.79-3.88l26.42-19.19,26.41,19.19c3.5,2.54,7.58,3.88,11.79,3.88,6.43,0,12.56-3.14,16.38-8.4,3.79-5.22,4.81-11.77,2.79-17.98l-.23-.69h442.57c11.97,0,21.71-9.74,21.71-21.71v-60.4c0-11.97-9.74-21.71-21.71-21.71H109.94l-4.28-13.17c-2.7-8.31-10.39-13.9-19.13-13.9h0Z"/><text transform="translate(94.7 418.86)" font-family="Anton,Impact,sans-serif" font-size="54.92" textLength="470" lengthAdjust="spacingAndGlyphs">PROMOCIÓN DISPONIBLE</text></svg>';
  /* Marca en el menú los productos que entran en alguna promo disponible (promos con "aplica_a"). */
  function marca() {
    var act = REGLAS.filter(function (g) { return String(g.a || '').trim(); });
    document.querySelectorAll('#menu .item').forEach(function (el) {
      var b = el.querySelector('b'); if (!b) return;
      var n = b.textContent.trim(), cat = categoria(el), ok = [];
      if (!el.getAttribute('data-nd')) act.forEach(function (g) {
        if (String(g.a).split(/[,;]/).some(function (t) { return t.trim() && coincide(t, n, cat); }) && ok.indexOf(g.n) < 0) ok.push(g.n);
      });
      var m = el.querySelector('.pm');
      if (!ok.length) { if (m) m.remove(); return; }
      var txt = 'Entra en: ' + ok.join(', ');
      if (!m) { m = document.createElement('button'); m.type = 'button'; m.className = 'pm'; m.innerHTML = BADGE; b.insertAdjacentElement('afterend', m); }
      m.setAttribute('title', txt); m.setAttribute('aria-label', 'Promoción disponible. ' + txt); m.setAttribute('data-t', txt);
    });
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
      var it = { el: el, n: b.textContent.trim(), p: pr ? precio(pr.textContent) : 0, c: c, cat: categoria(el), inc: el.closest('#menu') ? '' : ((el.querySelector('.tx p') || {}).textContent || '').trim(), pk: rg ? { N: +rg[1], M: +rg[2], a: el.getAttribute('data-ap') || '' } : null, nd: el.getAttribute('data-nd') || '' };
      if (it.nd && cart[it.n]) { delete cart[it.n]; guarda(); }
      items.push(it); pinta(it);
    });
    items = items.filter(function (it) { return document.body.contains(it.el); });
    marca();
  }
  function refresca() {
    var t = totales();
    items.forEach(pinta);
    bar.className = t.n ? 'on' : '';
    document.body.classList.toggle('pd-on', !!t.n);
    bar.innerHTML = '<span>Ver pedido · ' + t.n + (t.n === 1 ? ' producto' : ' productos') + '</span><span>' + dinero(t.t) + '</span>';
    if (abierto) { if (!t.n) cierra(); else { lista(); enlace(); } }
  }
  function cambia(nombre, p, d, cat, inc) {
    var ofantes = totales().of.length, antes = totales().d.reduce(function (a, x) { return a + x.m; }, 0), gantes = totales().g.reduce(function (a, x) { return a + x.q; }, 0);
    var c = cart[nombre] || { p: p, q: 0 };
    c.p = p || c.p; if (cat) c.c = cat; if (inc) c.i = inc; c.q = Math.max(0, Math.min(30, c.q + d));
    if (d > 0 && window.stat) window.stat('agrega', nombre, c.p);
    if (c.q) cart[nombre] = c; else delete cart[nombre];
    guarda(); refresca();
    var ahorro = Math.round((totales().d.reduce(function (a, x) { return a + x.m; }, 0) - antes) * 100) / 100;
    var gt = totales().g;
    var ofn = totales().of;
    if (d > 0 && !abierto) {
      if (ofn.length > ofantes) toast('Promo disponible · ' + ofn[ofn.length - 1].q + ' ' + ofn[ofn.length - 1].n.toLowerCase() + ' por ' + dinero(ofn[ofn.length - 1].pr) + ' (agrégalas en tu orden)');
      else if (ahorro > 0) toast('Promo agregada · ahorras ' + dinero(ahorro));
      else if (gt.reduce(function (a, x) { return a + x.q; }, 0) > gantes) { var lg = gt[gt.length - 1]; toast(lg.pr ? 'Promo agregada · ' + lg.q + ' ' + lg.n.toLowerCase() + ' por ' + dinero(lg.pr) : 'Promo agregada · te regalamos ' + lg.n.toLowerCase()); }
    }
  }

  document.addEventListener('click', function (e) {
    var pm = e.target.closest && e.target.closest('.pm');
    if (pm) { var nb = document.querySelector('button[data-p="promos"]'); if (nb) { if (abierto) cierra(); nb.click(); } else toast(pm.getAttribute('data-t')); return; }
    var b = e.target.closest && e.target.closest('button[data-a]');
    if (!b) return;
    var ac = b.getAttribute('data-a');
    if (ac === 'ofa') { oferta[b.getAttribute('data-n')] = 1; guarda(); refresca(); return; }
    if (ac === 'ofq') { delete oferta[b.getAttribute('data-n')]; guarda(); refresca(); return; }
    if (ac === 'rmp') { bund.splice(+b.getAttribute('data-i'), 1); guardaB(); refresca(); return; }
    if (ac === 'pick') { var ip = items.filter(function (x) { return x.c.contains(b); })[0]; if (ip && ip.pk) abrePick(ip); return; }
    var d = ac === 'add' ? 1 : -1, fila = b.closest('.pd-i');
    if (fila) { var k = fila.getAttribute('data-k'); if (cart[k]) cambia(k, cart[k].p, d); return; }
    var it = items.filter(function (x) { return x.c.contains(b); })[0];
    if (it) cambia(it.n, it.p, d, it.cat, it.inc);
  });
  bar.addEventListener('click', abre);
  $('pdCer').addEventListener('click', cierra);
  $('pdVac').addEventListener('click', function () { cart = {}; bund = []; oferta = {}; guarda(); guardaB(); refresca(); cierra(); });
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
      vistos[n] = 1; list.push({ n: n, p: p, c: cat, img: im ? im.getAttribute('src') : '' });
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
    pk.list.forEach(function (x) { for (var i = 0; i < (pk.sel[x.n] || 0); i++) its.push({ n: x.n, p: x.p, c: x.c }); });
    var b = { n: pk.it.n, N: P.N, M: P.M, items: its };
    bund.push(b); guardaB();
    if (window.stat) window.stat('promo_agrega', b.n, bundDesc(b));
    cierraPick(); refresca();
    toast('Promo agregada · ahorras ' + dinero(bundDesc(b)));
  });

  /* Al llegar los datos de la hoja, quita del pedido guardado lo que ya no existe en el menú. */
  window.__limpiaPedido = function () {
    decora();
    if (!items.length) return;
    var nombres = {}; items.forEach(function (it) { nombres[it.n] = 1; });
    var cambio = false;
    Object.keys(cart).forEach(function (k) { if (!nombres[k]) { delete cart[k]; cambio = true; } });
    if (cambio) { guarda(); refresca(); }
  };
  window.__setReglas = function (r) { REGLAS = r || []; marca(); refresca(); };
  window.__setWA = function (v) { var n = numero(v); if (n === wa) return; wa = n; decora(); refresca(); };
  /* sin número, el carrito funciona igual; solo el envío queda deshabilitado */
  ['menu', 'promos', 'paquetes'].forEach(function (id) {
    var p = $(id);
    if (p && window.MutationObserver) new MutationObserver(function () { decora(); refresca(); }).observe(p, { childList: true });
  });
  decora();
  REGLAS = window.__reglas || [];
  if (window.__datosListos) window.__limpiaPedido();
  window.__setWA(window.__waNum || '');
})();
