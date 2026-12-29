"""Abre la página en modo prueba con Chrome sin ventana. Lo usan revisar.py y video.py."""
import os, re, shutil, sys
from pathlib import Path


class Pagina:
    def __init__(self, ruta, ancho, alto, n, calidad='media', **mas):
        try:
            from playwright.sync_api import Error, sync_playwright
        except ImportError:
            sys.exit('Falta playwright: pip install playwright (y, si no hay Chrome en el equipo, playwright install chromium).')
        archivo = Path(ruta).resolve()
        if not archivo.is_file():
            sys.exit(f'No existe {ruta}')
        self.err, self.b, self.p = [], None, sync_playwright().start()
        exe = os.environ.get('ESPECTACULO_CHROME') or next(filter(None, map(shutil.which, ('google-chrome', 'chromium', 'chromium-browser'))), None)
        # en un ordenador normal, Chrome con su protección puesta; dentro de un contenedor no arranca así y se prueba sin ella
        fallos, comunes = [], ['--mute-audio', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader']
        for modo in ([dict(executable_path=exe)] if exe else []) + [dict(channel='chrome'), {}]:
            for caja in (True, False):
                try:
                    self.b = self.p.chromium.launch(**modo, chromium_sandbox=caja, args=comunes)
                    break
                except Error as e:
                    fallos.append(str(e).splitlines()[0])
            if self.b:
                break
        else:
            self.cierra()
            sys.exit('No se pudo abrir Chrome ni Chromium. Prueba: playwright install chromium\n' + '\n'.join(dict.fromkeys(fallos)))
        self.pg = self.b.new_page(viewport=dict(width=ancho, height=alto))
        self.pg.set_default_timeout(600000)
        self.pg.on('pageerror', lambda e: self.err.append(str(e)))
        self.pg.on('console', lambda m: m.type == 'error' and self.err.append(m.text))
        # la página se sirve desde memoria y sin red: solo puede ver lo que lleva dentro
        url = f'http://localhost/obra.html?prueba&calidad={calidad}&n={int(n)}' + ''.join(f'&{k}={v}' for k, v in mas.items())
        self.pg.route('**/*', lambda r: r.fulfill(path=archivo, content_type='text/html; charset=utf-8') if r.request.url == url else r.abort())
        self.pg.goto(url)
        try:
            self.pg.wait_for_function('window.listo || !document.getElementById("aviso").hidden', timeout=240000)
            if not self.js('!!window.listo'):
                raise RuntimeError(self.js('document.getElementById("aviso").textContent'))
        except Exception as e:
            self.cierra()
            sys.exit('La página no arranca. ' + (str(e) if isinstance(e, RuntimeError) else '\n'.join(self.err[:5]) or str(e)))
        self.gpu = self.js('GPU')
        self.lenta = bool(re.search(r'swiftshader|llvmpipe|softpipe|software|basic render|warp\b', self.gpu, re.I))

    def js(self, s, *a):
        return self.pg.evaluate(s, *a)

    def cierra(self):
        if self.b:
            self.b.close()
        if self.p:
            self.p.stop()
        self.b = self.p = None

    def __enter__(self):
        return self

    def __exit__(self, *_):
        self.cierra()


def vertical(pagina):
    """¿Se montó con --vertical?"""
    with open(pagina, encoding='utf-8') as f:
        return '<body data-formato="vertical">' in f.read(20000)
