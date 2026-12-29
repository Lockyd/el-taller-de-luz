#!/usr/bin/env python3
"""Junta la canción, su mapa y la historia en una sola página que se abre sin internet.

Uso:  python3 montar.py cancion.mp3 mapa.json historia.js salida.html [--portada foto.jpg] [--vertical] [--video clip.mp4]

--portada   imagen que se ve al abrir (la hace revisar.py)
--vertical  mantiene el formato 9:16 también en pantallas anchas
--video     enlaza un MP4 que esté en la misma carpeta, para quien no pueda ver la página
"""
import argparse, base64, html, json, re, subprocess, sys, tempfile
from pathlib import Path
from urllib.parse import quote
from _medios import duracion, ffmpeg, huella

A = Path(__file__).resolve().parents[1] / 'assets'
lee = lambda p: Path(p).read_text(encoding='utf-8-sig')
b64 = lambda d: base64.b64encode(d).decode()


def sonido(audio):
    """MP3 sin portada ni etiquetas. Si ya es MP3 se copia tal cual: recomprimirlo quita calidad.

    Se escribe en un archivo y no por una tubería a propósito: así lleva anotado cuánto relleno
    tiene al principio, el navegador lo descuenta y el sonido cae justo donde dice el mapa."""
    with tempfile.TemporaryDirectory() as d:
        sal = Path(d) / 'cancion.mp3'
        comprime = ['-c:a', 'libmp3lame', '-b:a', '192k', '-ac', '2', '-ar', '48000']
        for modo in ([['-c:a', 'copy']] if audio.suffix.lower() == '.mp3' else []) + [comprime]:
            r = subprocess.run([ffmpeg(), '-nostdin', '-v', 'error', '-i', str(audio), '-map', '0:a:0', '-map_metadata', '-1', '-map_chapters', '-1', *modo, '-y', str(sal)], capture_output=True)
            if r.returncode == 0 and sal.stat().st_size:
                return b64(sal.read_bytes())
    sys.exit('No se pudo preparar el audio: ' + r.stderr.decode(errors='replace')[:300])


def dato(guion, campo, normal):
    m = re.search(r'\b' + campo + r"""\s*:\s*(['"`])((?:\\.|(?!\1).)*)\1""", guion)
    return re.sub(r'\\(.)', r'\1', m[2]).strip() if m else normal


def main():
    c = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    for n in ('audio', 'mapa', 'historia', 'salida'):
        c.add_argument(n, type=Path)
    c.add_argument('--portada', type=Path)
    c.add_argument('--video', type=Path)
    c.add_argument('--vertical', action='store_true')
    a = c.parse_args()
    for f in (a.audio, a.mapa, a.historia, a.portada):
        if f and not f.is_file():
            sys.exit(f'No existe {f}')
        if f and f.resolve() == a.salida.resolve():
            sys.exit('La salida no puede ser uno de los archivos de entrada.')
    mapa, guion = json.loads(lee(a.mapa)), lee(a.historia)
    if not re.search(r'\bHISTORIA\s*=', guion):
        sys.exit('historia.js tiene que declarar: const HISTORIA = { escenas: [...] };')
    otro = mapa.get('audio_sha256') and mapa['audio_sha256'] != huella(a.audio)
    if otro and abs(mapa['dur'] - duracion(a.audio)) > .12:
        sys.exit('Ese mapa es de otra canción: vuelve a pasar analizar.py.')
    if otro:
        print('Aviso: el mapa se hizo con otro archivo de la misma duración. Si no es la misma mezcla, vuelve a pasar analizar.py.')
    foto = ''
    if a.portada:
        d = a.portada.read_bytes()
        tipo = 'jpeg' if d[:3] == b'\xff\xd8\xff' else 'png' if d[:4] == b'\x89PNG' else 'webp' if d[8:12] == b'WEBP' else sys.exit('La portada tiene que ser JPG, PNG o WebP.')
        foto = f'<img alt="" src="data:image/{tipo};base64,{b64(d)}">'
    if a.video and a.video.resolve().parent != a.salida.resolve().parent:
        sys.exit('El vídeo tiene que estar en la misma carpeta que la página.')
    seguro = lambda s: re.sub(r'</(script)', r'<\\/\1', s, flags=re.I)
    partes = dict(TITULO=html.escape(dato(guion, 'titulo', a.audio.stem)), SUBTITULO=html.escape(dato(guion, 'subtitulo', 'Mejor con auriculares y la luz apagada.')),
                  FORMATO='vertical' if a.vertical else 'libre', IMAGEN=foto, VIDEO=f'href="{quote(a.video.name)}"' if a.video else '',
                  MAPA=json.dumps(mapa, separators=(',', ':')).replace('<', '\\u003c'), AUDIO=sonido(a.audio), HISTORIA=seguro(guion),
                  **{k: seguro(lee(A / (k.lower() + '.js'))) for k in ('FIGURAS', 'MP4', 'MOTOR', 'REPRODUCTOR')})
    pag = re.sub(r'@@([A-Z0-9]+)@@', lambda m: partes.get(m[1], m[0]), lee(A / 'pagina.html'))
    antes = pag.index(partes['HISTORIA'])                         # dónde cae la historia, para poder decir la línea de un error
    linea = pag.count('\n', 0, antes)
    pag = pag.replace('@@LINEAS@@', f'{linea}, {linea + partes["HISTORIA"].count(chr(10)) + 1}')
    a.salida.parent.mkdir(parents=True, exist_ok=True)
    a.salida.write_text(pag, encoding='utf-8')
    print(f'{a.salida}: {len(pag) / 1e6:.1f} MB')


if __name__ == '__main__':
    main()
