"""Corta la plantilla de Illustrator (fuente/plantilla.svg) en una tira por ingrediente.

Cada tira es un SVG de 5 cuadros de 128x128 (cayendo 1-4 + torre/atrapado), exportado a 2x.
Uso (lo corre Claude, no hace falta en la página):  python3 cortar.py
Imprime el bloque SPRITES para pegarlo en juega/index.html.
"""
import asyncio, json, pathlib, re
from playwright.async_api import async_playwright

AQUI = pathlib.Path(__file__).parent
FUENTE = AQUI / 'fuente' / 'plantilla.svg'
C, M, HEAD, ROW = 128, 40, 250, 210
FILAS = ['pan_arriba', 'carne', 'queso', 'lechuga', 'jitomate', 'cebolla', 'tocino', 'mostaza', 'catsup',
         'pan_abajo', 'calcetin', 'chancla', 'lata', 'espina']
JUEGO = {'pan_arriba': 'panArriba', 'pan_abajo': 'panAbajo'}   # nombres distintos en el código del juego

JS = """() => {
  const svg = document.querySelector('svg'), out = [];
  // los números o textos de apoyo dentro de DIBUJOS no van al juego
  svg.querySelectorAll('#DIBUJOS text').forEach(t => t.remove());
  const tomar = el => {
    if (el.id === 'GUIAS' || ['defs','style','title','metadata'].includes(el.tagName)) return;
    if (el.id === 'DIBUJOS' || (el.tagName === 'g' && !el.id.includes('-') && el.children.length && el.id !== '')) {
      [...el.children].forEach(tomar); return;
    }
    if (!el.getBBox) return;
    const b = el.getBBox();
    if (!b.width && !b.height) return;
    out.push({html: el.outerHTML, cx: b.x + b.width/2, cy: b.y + b.height/2});
  };
  [...svg.children].forEach(tomar);
  const estilo = [...svg.querySelectorAll('style')].map(s => s.outerHTML).join('');
  return {out, estilo};
}"""

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        pg = await b.new_page()
        await pg.goto(FUENTE.resolve().as_uri())
        res = await pg.evaluate(JS)
        await b.close()
    filas = {k: {'els': [], 'celdas': set()} for k in FILAS}
    for e in res['out']:
        i = int((e['cy'] - HEAD) // ROW)
        if not 0 <= i < len(FILAS): continue
        c = int((e['cx'] - M) // C)
        if not 0 <= c < 5: continue
        filas[FILAS[i]]['els'].append(e['html']); filas[FILAS[i]]['celdas'].add(c)
    manifiesto = {}
    for k, f in filas.items():
        dest = AQUI / f'{k}.svg'
        if not f['els']:
            if dest.exists(): dest.unlink()
            continue
        cy = HEAD + FILAS.index(k) * ROW + 34
        svg = (f'<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="256" viewBox="{M} {cy} {C*5} {C}">'
               f'<defs>{res["estilo"]}</defs>{"".join(f["els"])}</svg>')
        svg = re.sub(r'\s+xmlns:c2pa="[^"]*"', '', svg)
        dest.write_text(svg)
        n = 0
        while n < 4 and n in f['celdas']: n += 1   # cuadros de caída seguidos desde el 1
        manifiesto[JUEGO.get(k, k)] = {'src': f'sprites/{k}.svg', 'caida': n, 'torre': 4 in f['celdas']}
    print('const SPRITES = ' + json.dumps(manifiesto, ensure_ascii=False).replace('}, ', '},\n  ').replace('{"', '{\n  "', 1) + ';')

asyncio.run(main())
