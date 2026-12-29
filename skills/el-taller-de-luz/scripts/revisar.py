#!/usr/bin/env python3
"""Hace una hoja de fotogramas de toda la canción, avisa de lo que se ve mal y elige una portada.

Uso:  python3 revisar.py pagina.html hoja.jpg [segundos,separados,por,comas] [--cambios] [--portada portada.jpg]

Sin segundos: cada escena ya formada y su final, más la cima de la canción.
--cambios   añade el paso de cada escena a la siguiente
--portada   guarda una imagen grande para la portada: la del segundo indicado o, si no, la mejor de la hoja
"""
import argparse, base64, io, sys, unicodedata
from pathlib import Path
try:
    import numpy as np
    from PIL import Image, ImageDraw, ImageFont
except ImportError as e:
    sys.exit(f'Faltan numpy o Pillow: pip install numpy pillow ({e})')
from _navegador import Pagina, vertical


def letra():
    for f in ('DejaVuSans.ttf', 'arial.ttf', 'Arial.ttf', 'LiberationSans-Regular.ttf', 'NotoSans-Regular.ttf'):
        try:
            return ImageFont.truetype(f, 14), str
        except OSError:
            pass
    # la que trae Pillow no tiene acentos
    return ImageFont.load_default(), lambda s: unicodedata.normalize('NFD', s).encode('ascii', 'ignore').decode()


LETRA, legible = letra()


def foto(P, t, lado=0):
    d = base64.b64decode(P.js('([t,l])=>salta(t,3,l)', [t, lado]).split(',')[1])
    return d, Image.open(io.BytesIO(d)).convert('RGB')


def mira(im):
    """Qué se ve mal, cuánto vale de portada (figura visible, sin quemar y sin mucha luz bajo el título) y dónde está la figura."""
    a = np.asarray(im.convert('L'), float)
    fondo = np.percentile(a, 20)
    ve, quema = (a > fondo + 25).mean(), (a > 245).mean()
    borde = max((x > fondo + 60).mean() for x in (a[:6], a[-6:]))
    mal = ([] if ve >= .012 else ['casi no se ve nada']) + (['quemado (demasiado blanco), baja brillo o la luz de la pieza'] if quema > .06 else []) + (['la figura se sale por arriba o por abajo'] if borde > .35 else [])
    w = a.shape[1]
    luz = np.clip(a - np.percentile(a, 97), 0, None).sum(0)       # dónde queda la figura, de 0 a 1
    return mal, a.std() - .5 * a[:, :w // 3].mean() - 300 * quema - 20 * borde, float((luz * np.arange(w)).sum() / max(luz.sum(), 1) / w)


def main():
    c = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    c.add_argument('pagina', type=Path)
    c.add_argument('hoja', type=Path)
    c.add_argument('segundos', nargs='?')
    c.add_argument('--cambios', action='store_true')
    c.add_argument('--portada', type=Path)
    a = c.parse_args()
    alto = vertical(a.pagina)
    W, H = (360, 640) if alto else (640, 360)
    with Pagina(a.pagina, W, H, 65536) as P:
        esc, dur, cima = P.js('[ESC.map(e=>[e.t,e.hasta,e.entrada,e.nombre]),MAPA.dur,MAPA.cima_clara===false?null:MAPA.cima]')
        if a.segundos:
            ts = [float(x) for x in a.segundos.split(',')]
        else:
            ts = {x for i, (t0, t1, en, _) in enumerate(esc) for x in (min(t0 + (en if i else 1.6) + .8, (t0 + t1) / 2), t1 - (2.3 if i == len(esc) - 1 else .3))} | ({cima} if cima else set())
        if a.cambios:
            ts = set(ts) | {t0 + en * k for t0, _, en, _ in esc[1:] for k in (.25, .55)}
        ts = sorted(t for t in ts if 0 <= t <= dur)
        fotos, avisos, mejor, centro = [], [], (-1e9, None), {}
        for t in ts:
            d, im = foto(P, t)
            mal, vale, centro[t] = mira(im)
            i = max(k for k, e in enumerate(esc) if e[0] <= t + 1e-6)
            if 2 < t < dur - 2.5:
                avisos += [f'{t:.1f}s ({esc[i][3]}): {m}' for m in mal]
                if t < max(dur * .5, 12):                         # la portada no destripa el final
                    mejor = max(mejor, (vale, t))
            ImageDraw.Draw(im).text((8, 5), legible(f'{t:.1f}s  {i + 1}. {esc[i][3]}'), fill='#fff', font=LETRA, stroke_width=2, stroke_fill='#0008')
            fotos.append(im)
        col = min(len(fotos), 4 if len(fotos) > 6 else 2)
        hoja = Image.new('RGB', (col * W, -(-len(fotos) // col) * H))
        for k, im in enumerate(fotos):
            hoja.paste(im, (k % col * W, k // col * H))
        a.hoja.parent.mkdir(parents=True, exist_ok=True)
        hoja.save(a.hoja, quality=92)
        print(f'{len(fotos)} fotogramas en {a.hoja}')
        print('\n'.join('AVISO ' + x for x in avisos) or 'Sin avisos.')
        if a.portada:
            t = ts[0] if a.segundos and len(ts) == 1 else mejor[1]
            P.cierra()
            with Pagina(a.pagina, *((900, 1600) if alto else (1600, 900)), 262144, 'alta') as G:
                # el título va a la izquierda: se gira la cámara lo justo para que la figura quede a la derecha
                d, _ = foto(G, t, 0 if alto else max(0, min(.6, (.68 - centro[t]) * 2.5)))
            a.portada.write_bytes(d)
            print(f'Portada del segundo {t:.1f} en {a.portada}')
        if P.err:
            sys.exit('ERRORES DE LA PÁGINA\n' + '\n'.join(P.err[:5]))


if __name__ == '__main__':
    main()
