#!/usr/bin/env python3
"""Graba un trozo, o la canción entera, en MP4 con su sonido. Va imagen a imagen: no pierde ninguna aunque el equipo sea lento.

Uso:  python3 video.py pagina.html cancion.mp3 salida.mp4 [desde hasta] [--tamano 1920x1080] [--fps 60] [--particulas 262144]

Sin segundos, graba la canción entera. Sin tarjeta gráfica tarda mucho: prueba antes con un segundo.
"""
import argparse, base64, json, math, subprocess, sys, time
from fractions import Fraction
from pathlib import Path
from _medios import duracion, ffmpeg, ffprobe
from _navegador import Pagina, vertical

LOTE = """([de, a, t0, fps]) => { const l = []; for (let i = de; i < a; i++) { l.push(sigue(Math.min(t0 + i / fps, MAPA.dur), fps).split(',')[1]); if (gl.isContextLost()) throw Error('la gráfica ha cortado el dibujo'); } return l; }"""


def main():
    c = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    for n in ('pagina', 'audio', 'salida'):
        c.add_argument(n, type=Path)
    c.add_argument('desde', type=float, nargs='?')
    c.add_argument('hasta', type=float, nargs='?')
    c.add_argument('--tamano', help='por defecto 1280x720, o 720x1280 si la página es vertical')
    c.add_argument('--fps', type=int, choices=(30, 60), default=60)
    c.add_argument('--particulas', type=int, default=262144)
    a = c.parse_args()
    if a.salida.suffix.lower() != '.mp4' or a.salida.resolve() in (a.audio.resolve(), a.pagina.resolve()):
        sys.exit('La salida tiene que ser un .mp4 distinto de los archivos de entrada.')
    if (a.desde is None) != (a.hasta is None):
        sys.exit('Da los dos segundos, desde y hasta, o ninguno.')
    w, h = map(int, (a.tamano or ('720x1280' if vertical(a.pagina) else '1280x720')).lower().split('x'))
    if w % 2 or h % 2:
        sys.exit('El ancho y el alto tienen que ser pares.')
    dur = duracion(a.audio)
    t0, t1 = (0., dur) if a.desde is None else (max(0., a.desde), min(dur, a.hasta))
    n = math.ceil((t1 - t0) * a.fps - 1e-6)
    if n < 1:
        sys.exit(f'Ese trozo está vacío: la canción dura {dur:.1f} s.')
    seg = n / a.fps
    a.salida.parent.mkdir(parents=True, exist_ok=True)
    af = f'atrim=start={t0:.6f}:duration={seg:.6f},asetpts=PTS-STARTPTS' + (',afade=t=in:d=0.15' if t0 > .05 else '') + (f',afade=t=out:st={max(0, seg - .6):.3f}:d=0.6' if t1 < dur - .05 else '')
    with Pagina(a.pagina, w, h, a.particulas, 'alta', muestras=2) as P:
        if abs(P.js('MAPA.dur') - dur) > .12:
            sys.exit('La página es de otra canción: usa el mismo audio con el que se montó.')
        print(f'{n} imágenes de {w}x{h} con {P.js("N")} partículas en {P.gpu}' + ('\nSin tarjeta gráfica: va a ir despacio.' if P.lenta else ''), flush=True)
        ff = subprocess.Popen([ffmpeg(), '-nostdin', '-v', 'error', '-y', '-framerate', str(a.fps), '-f', 'image2pipe', '-c:v', 'mjpeg', '-i', 'pipe:0', '-i', str(a.audio), '-map', '0:v', '-map', '1:a:0', '-af', af,
                               '-vf', 'scale=in_range=full:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709,format=yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv',
                               '-c:v', 'libx264', '-crf', '17', '-preset', 'medium', '-g', str(a.fps * 2), '-c:a', 'aac', '-b:a', '256k', '-map_metadata', '-1', '-movflags', '+faststart', str(a.salida)], stdin=subprocess.PIPE)
        try:
            if t0:
                P.js('t=>{salta(t,4);return 0}', max(0, t0 - 1 / a.fps))
            lote, ini, dicho = max(1, min(6, 6 * 1280 * 720 // (w * h))), time.time(), 0
            for i in range(0, n, lote):
                fin = min(n, i + lote)
                for f in P.js(LOTE, [i, fin, t0, a.fps]):
                    ff.stdin.write(base64.b64decode(f))
                if time.time() - dicho > 10 or fin == n:
                    dicho = time.time()
                    print(f'{fin}/{n}  quedan {(dicho - ini) / fin * (n - fin):.0f} s', flush=True)
            ff.stdin.close()
            if ff.wait():
                sys.exit('ffmpeg no ha podido crear el vídeo.')
        except BaseException:
            ff.kill()
            raise
        if P.err:
            sys.exit('ERRORES DE LA PÁGINA\n' + '\n'.join(P.err[:3]))
    # se comprueba lo que ha salido
    if ffprobe():
        v, s = (next((x for x in json.loads(subprocess.check_output([ffprobe(), '-v', 'error', '-show_streams', '-of', 'json', str(a.salida)]))['streams'] if x['codec_type'] == k), None) for k in ('video', 'audio'))
        if not v or not s or int(v['nb_frames']) != n or Fraction(v['avg_frame_rate']) != a.fps or abs(float(s['duration']) - float(v['duration'])) > .05:
            sys.exit(f'El vídeo no ha salido bien: {v and v["nb_frames"]} imágenes de {n}.')
    subprocess.run([ffmpeg(), '-nostdin', '-v', 'error', '-xerror', '-i', str(a.salida), '-f', 'null', '-'], check=True)
    print(f'{a.salida}: {seg:.2f} s, {w}x{h} a {a.fps} imágenes por segundo')


if __name__ == '__main__':
    main()
