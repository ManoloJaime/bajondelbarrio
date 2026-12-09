/**
 * Top 10 global de "La Torre del Bajón" · Google Apps Script
 *
 * Cómo instalarlo (una sola vez):
 * 1. Crea una hoja de cálculo nueva en Google Sheets, por ejemplo "Torre del Bajón · Puntajes".
 * 2. Menú Extensiones → Apps Script. Borra lo que trae y pega TODO este archivo. Guarda.
 * 3. Implementar → Nueva implementación → tipo "Aplicación web".
 *      Ejecutar como: Yo        Quién tiene acceso: Cualquier usuario
 *    Autoriza los permisos que pide (solo usa esta hoja).
 * 4. Copia la URL que termina en /exec y pégala en juega/index.html, en  const TOP_URL = '...';
 *
 * Los puntajes quedan en la pestaña PUNTAJES con fecha, hora y tipo de aparato. Para quitar uno, borra su fila.
 * Si cambias este código, usa Implementar → Gestionar implementaciones → editar → Nueva versión
 * (así la URL no cambia).
 */

const HOJA = 'PUNTAJES';
const ZONA = 'America/Mexico_City';   // zona horaria para la fecha y la hora
// Columnas: A fecha · B hora · C nombre · D puntos · E nivel · F dispositivo (solo se ven en la hoja)
const ENCABEZADOS = ['fecha', 'hora', 'nombre', 'puntos', 'nivel', 'dispositivo'];
const MAX_POR_NIVEL = 15000;     // puntos máximos creíbles por nivel (filtra trampas obvias)
const ENVIOS_POR_MINUTO = 60;    // freno contra spam

// Combinaciones de 3 letras que no se aceptan (se guardan como "???"). Agrega las que quieras.
const PROHIBIDAS = ['PTA', 'PUT', 'PTO', 'CUL', 'CLO', 'VRG', 'VGA', 'PIT', 'PNE', 'MRD', 'CAG',
  'JOT', 'NAL', 'ANO', 'SEX', 'FUK', 'FCK', 'FUC', 'KKK', 'NZI', 'NAZ', 'WTF', 'ASS', 'DIC', 'COK',
  'CUM', 'FAG', 'TIT', 'XXX', 'PNG', 'CHT', 'MMG', 'CBR', 'PDJ', 'HDP', 'CTM', 'CSM', 'CHG'];

function doGet() {
  return json_({ ok: true, top: top_(10) });
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(8000);
  try {
    const cache = CacheService.getScriptCache();
    const envios = Number(cache.get('envios') || 0);
    if (envios >= ENVIOS_POR_MINUTO) return json_({ ok: false, error: 'espera' });
    cache.put('envios', String(envios + 1), 60);

    let d = {};
    try { d = JSON.parse(e.postData.contents || '{}'); } catch (err) { return json_({ ok: false, error: 'datos' }); }
    let nombre = String(d.n || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 3);
    const puntos = Math.floor(Number(d.p));
    const nivel = Math.floor(Number(d.l));
    if (nombre.length !== 3 || !(nivel >= 1 && nivel <= 200) || !(puntos > 0 && puntos <= nivel * MAX_POR_NIVEL)) {
      return json_({ ok: false, error: 'datos' });
    }
    if (PROHIBIDAS.indexOf(nombre) !== -1) nombre = '???';
    // tipo de aparato que manda el juego, limpio (sin "=" para que la hoja no lo tome como fórmula)
    const aparato = String(d.d || 'Desconocido').replace(/[^A-Za-z0-9 ·.\-áéíóúñ]/g, '').slice(0, 60) || 'Desconocido';
    const ahora = new Date();
    hoja_().appendRow([
      Utilities.formatDate(ahora, ZONA, 'yyyy-MM-dd'),
      Utilities.formatDate(ahora, ZONA, 'HH:mm:ss'),
      nombre, puntos, nivel, aparato
    ]);
    return json_({ ok: true, top: top_(10) });
  } finally {
    lock.releaseLock();
  }
}

function hoja_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let h = ss.getSheetByName(HOJA);
  if (!h) {
    h = ss.insertSheet(HOJA);
    h.appendRow(ENCABEZADOS);
    h.setFrozenRows(1);
    h.getRange('A:B').setNumberFormat('@');   // fecha y hora como texto, tal cual
  } else if (h.getRange(1, 2).getValue() === 'nombre') {
    // hoja de la versión anterior (fecha, nombre, puntos, nivel): se agregan las columnas nuevas
    h.insertColumnAfter(1);
    h.getRange(1, 1, 1, ENCABEZADOS.length).setValues([ENCABEZADOS]);
  }
  return h;
}

function top_(n) {
  // empates: gana el que lo logró primero (fila más arriba)
  const filas = hoja_().getDataRange().getValues().slice(1)
    .map((r, i) => ({ n: String(r[2]), p: Number(r[3]), l: Number(r[4]), i }))
    .filter(r => r.n !== '' && r.p > 0);
  filas.sort((a, b) => b.p - a.p || a.i - b.i);
  return filas.slice(0, n).map(r => ({ n: r.n, p: r.p, l: r.l }));
}

function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
