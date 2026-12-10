/**
 * Estadísticas de monono.art · Google Apps Script
 *
 * Cómo instalarlo (una sola vez):
 * 1. Crea una hoja de cálculo nueva en Google Sheets, por ejemplo "Bajón del Barrio · Stats".
 * 2. Menú Extensiones → Apps Script. Borra lo que trae y pega TODO este archivo. Guarda.
 * 3. En la barra de arriba elige la función  prepararHojas  y pulsa Ejecutar. Autoriza los permisos
 *    (solo usa esta hoja). Crea las pestañas EVENTOS y RESUMEN, con tablas y gráficas.
 * 4. Implementar → Nueva implementación → tipo "Aplicación web".
 *      Ejecutar como: Yo        Quién tiene acceso: Cualquier usuario
 * 5. Copia la URL que termina en /exec y pégala en stats.js, en  var STATS_URL = '...';
 *
 * No se guardan nombres, teléfonos, IP ni cookies: cada visitante es un código al azar de su navegador.
 * Pestaña EVENTOS: una fila por evento (visita, sección abierta, producto agregado, pedido enviado, canción...).
 * Pestaña RESUMEN: se calcula sola a partir de EVENTOS; no la edites.
 * Si cambias este código, usa Implementar → Gestionar implementaciones → editar → Nueva versión
 * (así la URL no cambia).
 */

const ZONA = 'America/Mexico_City';
const HOJA = 'EVENTOS';
const POR_MINUTO = 200;      // freno contra spam: máximo de envíos por minuto
const MAX_EVENTOS = 25;      // máximo de eventos por envío
const ENCABEZADOS = ['fecha', 'hora', 'visitante', 'evento', 'detalle', 'valor', 'origen', 'dispositivo', 'hora (0-23)'];
const EVENTOS_OK = ['visita', 'seccion', 'agrega', 'pedido_abre', 'pedido_envia', 'cancion', 'chef_invita', 'chef_acepta'];

function doGet() {
  return json_({ ok: true });
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(8000);
  try {
    const cache = CacheService.getScriptCache();
    const n = Number(cache.get('envios') || 0);
    if (n >= POR_MINUTO) return json_({ ok: false, error: 'espera' });
    cache.put('envios', String(n + 1), 60);

    let d = {};
    try { d = JSON.parse(e.postData.contents); } catch (err) { return json_({ ok: false, error: 'formato' }); }
    const lista = Array.isArray(d.e) ? d.e.slice(0, MAX_EVENTOS) : [];
    const visitante = limpia_(d.v, 16).replace(/[^a-z0-9]/gi, '');
    const origen = limpia_(d.o, 40);
    const dispositivo = ['celular', 'tablet', 'escritorio'].indexOf(d.d) >= 0 ? d.d : 'otro';

    const ahora = new Date();
    const fecha = Utilities.parseDate(Utilities.formatDate(ahora, ZONA, 'yyyy-MM-dd'), ZONA, 'yyyy-MM-dd');
    const hora = Utilities.formatDate(ahora, ZONA, 'HH:mm:ss');
    const hnum = Number(Utilities.formatDate(ahora, ZONA, 'H'));

    const filas = [];
    lista.forEach(function (ev) {
      const tipo = String(ev && ev.t || '');
      if (EVENTOS_OK.indexOf(tipo) < 0) return;
      let valor = Number(ev.n);
      if (!isFinite(valor)) valor = '';
      else valor = Math.max(0, Math.min(100000, valor));
      filas.push([fecha, hora, visitante, tipo, limpia_(ev.d, 80), valor, origen, dispositivo, hnum]);
    });
    if (filas.length) {
      const sh = hoja_();
      sh.getRange(sh.getLastRow() + 1, 1, filas.length, ENCABEZADOS.length).setValues(filas);
    }
    return json_({ ok: true, n: filas.length });
  } finally {
    lock.releaseLock();
  }
}

// Quita caracteres raros y evita que un texto se interprete como fórmula en la hoja
function limpia_(s, max) {
  s = String(s == null ? '' : s).replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, max);
  return /^[=+\-@]/.test(s) ? "'" + s : s;
}

function hoja_() {
  const ss = SpreadsheetApp.getActive();
  let sh = ss.getSheetByName(HOJA);
  if (!sh) {
    sh = ss.insertSheet(HOJA);
    sh.getRange(1, 1, 1, ENCABEZADOS.length).setValues([ENCABEZADOS]).setFontWeight('bold').setBackground('#D80E21').setFontColor('#ffffff');
    sh.setFrozenRows(1);
    sh.getRange('A2:A').setNumberFormat('yyyy-mm-dd');
  }
  return sh;
}

function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

function onOpen() {
  SpreadsheetApp.getUi().createMenu('Stats').addItem('Preparar / reconstruir hojas', 'prepararHojas').addToUi();
}

/** Crea (o reconstruye) la pestaña RESUMEN con tablas y gráficas. Se ejecuta una vez a mano. */
function prepararHojas() {
  const ss = SpreadsheetApp.getActive();
  ss.setSpreadsheetTimeZone(ZONA);
  hoja_();
  let r = ss.getSheetByName('RESUMEN');
  if (r) { r.getCharts().forEach(function (c) { r.removeChart(c); }); r.clear(); } else r = ss.insertSheet('RESUMEN', 0);

  const E = 'EVENTOS!A2:I';
  const q = function (sel, tabla) { return '=IFERROR(QUERY(' + E + ',"' + sel + '",0),"Sin datos aún")'; };
  const dias = function (n) { return '"&TEXT(TODAY()-' + n + ',"yyyy-MM-dd")&"'; };

  r.getRange('A1').setValue('Bajón del Barrio · Estadísticas').setFontSize(18).setFontWeight('bold').setFontColor('#D80E21');
  r.getRange('A2').setValue('Se calcula solo a partir de la pestaña EVENTOS. Las fechas están en hora de ' + ZONA + '.').setFontColor('#666666');

  const kpi = [
    ['Visitas hoy', '=COUNTIFS(EVENTOS!D:D,"visita",EVENTOS!A:A,TODAY())'],
    ['Visitas últimos 7 días', '=COUNTIFS(EVENTOS!D:D,"visita",EVENTOS!A:A,">="&(TODAY()-6))'],
    ['Visitas últimos 30 días', '=COUNTIFS(EVENTOS!D:D,"visita",EVENTOS!A:A,">="&(TODAY()-29))'],
    ['Visitantes únicos (30 días)', '=IFERROR(COUNTUNIQUE(FILTER(EVENTOS!C2:C,EVENTOS!D2:D="visita",EVENTOS!A2:A>=TODAY()-29)),0)'],
    ['Pedidos enviados a WhatsApp', '=COUNTIF(EVENTOS!D:D,"pedido_envia")'],
    ['Total de pedidos enviados ($)', '=SUMIFS(EVENTOS!F:F,EVENTOS!D:D,"pedido_envia")'],
    ['Ticket promedio ($)', '=IFERROR(B9/B8,0)'],
    ['Visitas que llegaron a pedir (%)', '=IFERROR(COUNTIF(EVENTOS!D:D,"pedido_abre")/COUNTIF(EVENTOS!D:D,"visita"),0)']
  ];
  // B8 = pedidos, B9 = total $, B10 = ticket promedio
  r.getRange(4, 1, kpi.length, 2).setFormulas(kpi.map(function (k) { return [k[0], k[1]]; }));
  r.getRange('A4:A11').setFontWeight('bold');
  r.getRange('B4:B11').setHorizontalAlignment('left').setFontSize(12);
  r.getRange('B9:B10').setNumberFormat('$#,##0.00');
  r.getRange('B11').setNumberFormat('0.0%');

  // Bloques (cada uno: título arriba, tabla debajo)
  const bloques = [
    ['A14', 'Visitas por día (últimos 30)', q("select A, count(D) where D='visita' and A >= date '" + dias(29) + "' group by A order by A label A 'Fecha', count(D) 'Visitas'")],
    ['D14', 'De dónde llegan', q("select G, count(D) where D='visita' group by G order by count(D) desc label G 'Origen', count(D) 'Visitas'")],
    ['G14', 'Dispositivo', q("select H, count(D) where D='visita' group by H order by count(D) desc label H 'Dispositivo', count(D) 'Visitas'")],
    ['J14', 'Visitas por hora del día', q("select I, count(D) where D='visita' group by I order by I label I 'Hora (0-23)', count(D) 'Visitas'")],
    ['A50', 'Secciones abiertas', q("select E, count(D) where D='seccion' group by E order by count(D) desc label E 'Sección', count(D) 'Veces'")],
    ['D50', 'Platillos más agregados', q("select E, count(D) where D='agrega' group by E order by count(D) desc limit 15 label E 'Platillo', count(D) 'Veces'")],
    ['G50', 'Modalidad de los pedidos', q("select E, count(D) where D='pedido_envia' group by E order by count(D) desc label E 'Modalidad', count(D) 'Pedidos'")],
    ['J50', 'Canciones reproducidas', q("select E, count(D) where D='cancion' group by E order by count(D) desc limit 15 label E 'Canción', count(D) 'Veces'")]
  ];
  bloques.forEach(function (b) {
    const celda = r.getRange(b[0]);
    celda.offset(-1, 0).setValue(b[1]).setFontWeight('bold').setFontColor('#D80E21');
    celda.setFormula(b[2]);
  });
  r.getRange('A15:A44').setNumberFormat('yyyy-mm-dd').setHorizontalAlignment('left');

  r.getRange('A47').setValue('Chef en celular').setFontWeight('bold').setFontColor('#D80E21');
  r.getRange('A48:B48').setFormulas([['Invitaciones mostradas', '=COUNTIF(EVENTOS!D:D,"chef_invita")']]);
  r.getRange('D47:E48').setFormulas([['Aceptaron jugar', '=COUNTIF(EVENTOS!D:D,"chef_acepta")'], ['', '']]);
  r.setColumnWidths(1, 1, 210); r.setColumnWidths(2, 1, 150);
  [3, 6, 9].forEach(function (c) { r.setColumnWidth(c, 24); });
  r.setColumnWidths(4, 1, 210); r.setColumnWidths(7, 1, 170); r.setColumnWidths(10, 1, 170);
  r.setFrozenRows(2);

  // Gráficas
  r.insertChart(r.newChart().setChartType(Charts.ChartType.COLUMN).addRange(r.getRange('A15:B44'))
    .setPosition(4, 4, 0, 0).setOption('title', 'Visitas por día').setOption('legend', { position: 'none' })
    .setOption('colors', ['#D80E21']).setOption('width', 480).setOption('height', 190).build());
  r.insertChart(r.newChart().setChartType(Charts.ChartType.COLUMN).addRange(r.getRange('J15:K38'))
    .setPosition(4, 10, 0, 0).setOption('title', 'Visitas por hora').setOption('legend', { position: 'none' })
    .setOption('colors', ['#4A2C1A']).setOption('width', 400).setOption('height', 190).build());
  SpreadsheetApp.flush();
}
