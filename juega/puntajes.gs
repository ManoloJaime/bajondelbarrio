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
 * Los puntajes quedan en la pestaña PUNTAJES. Para quitar uno, borra su fila.
 * Si cambias este código, usa Implementar → Gestionar implementaciones → editar → Nueva versión
 * (así la URL no cambia).
 */

const HOJA = 'PUNTAJES';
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
    hoja_().appendRow([new Date(), nombre, puntos, nivel]);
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
    h.appendRow(['fecha', 'nombre', 'puntos', 'nivel']);
    h.setFrozenRows(1);
  }
  return h;
}

function top_(n) {
  const filas = hoja_().getDataRange().getValues().slice(1)
    .filter(r => r[1] !== '' && Number(r[2]) > 0);
  filas.sort((a, b) => Number(b[2]) - Number(a[2]) || new Date(a[0]) - new Date(b[0]));
  return filas.slice(0, n).map(r => ({ n: String(r[1]), p: Number(r[2]), l: Number(r[3]) }));
}

function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
