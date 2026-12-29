"""Encuentra ffmpeg y ffprobe (también en Windows) y mide archivos de audio. No instala ni descarga nada."""
import hashlib, os, shutil, subprocess
from pathlib import Path


def localizar(nombre):
    puesto = os.environ.get(nombre.upper())                       # FFMPEG o FFPROBE pueden decir dónde está
    if puesto:
        ruta = shutil.which(puesto.strip('"'))
        if not ruta:
            raise SystemExit(f'La variable {nombre.upper()} apunta a un programa que no existe.')
        return ruta
    ruta = shutil.which(nombre)
    if ruta or os.name != 'nt':
        return ruta
    for raiz in filter(None, (os.environ.get('LOCALAPPDATA'), Path.home() / 'AppData' / 'Local')):
        for f in sorted((Path(raiz) / 'Microsoft' / 'WinGet' / 'Packages').glob(f'Gyan.FFmpeg*/*/bin/{nombre}.exe'), reverse=True):
            return str(f)
    return None


def ffmpeg():
    ruta = localizar('ffmpeg')
    if not ruta:
        try:
            from imageio_ffmpeg import get_ffmpeg_exe
            ruta = get_ffmpeg_exe()
        except (ImportError, RuntimeError, OSError):
            raise SystemExit('Falta ffmpeg. En Windows: winget install Gyan.FFmpeg. En Mac: brew install ffmpeg. En Linux: apt install ffmpeg. '
                             'También vale: pip install imageio-ffmpeg.')
    return ruta


def ffprobe():
    return localizar('ffprobe')


def duracion(audio):
    """Segundos que duran de verdad las muestras. Lo que declara el archivo puede llevar relleno."""
    total = 0
    with subprocess.Popen([ffmpeg(), '-nostdin', '-v', 'error', '-i', str(audio), '-map', '0:a:0', '-ac', '1', '-ar', '48000', '-f', 's16le', '-'], stdout=subprocess.PIPE) as p:
        for d in iter(lambda: p.stdout.read(1 << 20), b''):
            total += len(d)
    if p.returncode or not total:
        raise SystemExit('No se puede leer el audio.')
    return total / 96000


def huella(archivo):
    h = hashlib.sha256()
    with open(archivo, 'rb') as f:
        for d in iter(lambda: f.read(1 << 20), b''):
            h.update(d)
    return h.hexdigest()
