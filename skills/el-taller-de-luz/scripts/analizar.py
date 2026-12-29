#!/usr/bin/env python3
"""Escucha una canción entera y escribe su mapa.

Uso:  python3 analizar.py cancion.mp3 carpeta_de_salida
Deja: mapa.json (lo que lee el motor), resumen.txt (lo que se lee para escribir
      la historia) y mapa.png si matplotlib está instalado.
Necesita: ffmpeg, numpy y scipy.
"""
import base64, json, os, subprocess, sys
from _medios import ffmpeg, ffprobe, huella
try:
    import numpy as np
    from scipy import ndimage, signal
except ImportError as exc:
    sys.exit(f'Faltan numpy y scipy: pip install numpy scipy ({exc})')

SR, HOP, NFFT, FPS = 24000, 400, 2048, 60
EPS = 1e-9
NOTAS = 'Do Do# Re Re# Mi Fa Fa# Sol Sol# La La# Si'.split()


def etiquetas(ruta):
    """Título y letra si están en los metadatos del archivo."""
    probe = ffprobe()
    if not probe:
        return '', ''
    try:
        r = subprocess.run([probe, '-v', 'error', '-protocol_whitelist', 'file', '-show_entries', 'format_tags', '-of', 'json', ruta], capture_output=True, text=True, encoding='utf-8')
        g = {k.lower(): v for k, v in json.loads(r.stdout).get('format', {}).get('tags', {}).items()}
    except (OSError, ValueError):
        return '', ''
    return g.get('title', ''), next((v for k, v in g.items() if 'lyric' in k), '')


def norma(x, lo=5, hi=99.3):
    a, b = np.percentile(x, [lo, hi])
    # Una banda sostenida no debe transformar los errores de redondeo en latidos.
    if b - a < max(EPS, b * .01):
        return np.clip(x / max(b, x.max() * .5, EPS), 0, 1)
    return np.clip((x - a) / (b - a + EPS), 0, 1)


def seguidor(x, ataque, caida):
    ka = 1 - np.exp(-1 / (FPS * ataque)) if ataque > 0 else 1.0
    kr = 1 - np.exp(-1 / (FPS * caida))
    y, v = np.zeros_like(x), 0.0
    for i, s in enumerate(x):
        v += (s - v) * (ka if s > v else kr)
        y[i] = v
    return y


def golpes(flujo, t, rel, separacion, pct, minimo, ventana=40):
    """Un golpe sobresale de lo que suena a su alrededor, de la canción entera y de un mínimo: en un ambient no hay golpes que buscar."""
    loc = ndimage.uniform_filter1d(flujo, ventana * 2)
    sd = np.sqrt(np.maximum(0, ndimage.uniform_filter1d((flujo - loc) ** 2, ventana * 2)))
    p, _ = signal.find_peaks(flujo, height=loc + rel * sd, distance=separacion)
    p = p[flujo[p] > max(minimo, np.percentile(flujo, pct))]
    if not len(p):
        return []
    ref = np.percentile(flujo[p], 90) + EPS
    amp = np.clip(flujo[p] / ref, 0, 1.5)
    # el espectro mira 85 ms a la vez y ve venir el golpe una pizca antes: se devuelve a su sitio
    return [[round(float(t[i]) + .008, 3), round(float(a), 2)] for i, a in zip(p, amp) if a > .22]


def tempo_y_pulsos(onset):
    sin_pulso = (0., 0., np.array([], dtype=int))
    if len(onset) < FPS * 3 or len(signal.find_peaks(onset, height=1e-4, distance=9)[0]) < 4:
        return sin_pulso
    ac = signal.correlate(onset - onset.mean(), onset - onset.mean(), 'full', method='fft')[len(onset) - 1:]
    lags = np.arange(int(FPS * 60 / 190), int(FPS * 60 / 60))
    peso = np.exp(-.5 * (np.log2((60 * FPS / lags) / 110) / .8) ** 2)
    L = lags[np.argmax(ac[lags] * peso)]
    claridad = float(np.clip(ac[L] / (ac[0] + EPS), 0, 1))
    if claridad <= .25:
        return 0., claridad, sin_pulso[2]
    y0, y1, y2 = ac[L - 1], ac[L], ac[L + 1]
    per = L + np.clip(.5 * (y0 - y2) / (y0 - 2 * y1 + y2 + EPS), -.5, .5)
    # seguimiento de pulso por programacion dinamica (Ellis): tolera que el tempo respire
    o = onset / (onset.std() + EPS)
    n, marca, atras = len(o), o.copy(), -np.ones(len(o), int)
    saltos = np.arange(-int(round(2 * per)), -int(round(per / 2)) + 1)
    coste = -100 * np.log(-saltos / per) ** 2
    for i in range(n):
        js = i + saltos
        ok = js >= 0
        if ok.any():
            c = marca[js[ok]] + coste[ok]
            k = int(np.argmax(c))
            marca[i] = o[i] + c[k]
            atras[i] = js[ok][k]
    b = n - int(2 * per) + int(np.argmax(marca[-int(2 * per):]))
    pulsos = []
    while b >= 0:
        pulsos.append(b)
        b = atras[b]
    return 60 * FPS / per, claridad, np.array(pulsos[::-1])


def secciones(feat, pulsos, t, dur):
    """Cortes donde lo de antes y lo de despues se parecen poco (novedad de Foote)."""
    nb = feat.shape[1]
    K = max(4, min(16, nb // 6))
    F = (feat - feat.mean(1, keepdims=True)) / (feat.std(1, keepdims=True) + EPS)
    F /= np.linalg.norm(F, axis=0, keepdims=True) + EPS
    g = signal.windows.gaussian(2 * K, K / 2)
    g[K:] *= -1
    # gᵀ(FᵀF)g = ||Fg||². Solo se necesita la diagonal de la similitud local.
    diferencia = ndimage.correlate1d(F, g, axis=1, mode='nearest')
    nov = (diferencia ** 2).sum(axis=0)
    nov = nov / (nov.max() + EPS)
    p, _ = signal.find_peaks(nov, height=.18, distance=12, prominence=.08)
    cortes = [0.0] + [float(t[pulsos[i]]) for i in p if 5 < t[pulsos[i]] < dur - 4] + [dur]
    return [c for i, c in enumerate(cortes) if i == 0 or c - cortes[i - 1] > 4 or c == dur]


def rasgos(S):
    f = np.fft.rfftfreq(NFFT, 1 / SR)
    # lo que se sostiene (voz, melodia) y lo que golpea (percusion), por separado
    H = ndimage.median_filter(S, size=(1, 31))
    P = ndimage.median_filter(S, size=(31, 1))
    Sh, Sp = S * H**2 / (H**2 + P**2 + EPS), S * P**2 / (H**2 + P**2 + EPS)

    def banda(M, a, b):
        return np.sqrt((M[(f >= a) & (f < b)] ** 2).mean(0))

    def flujo(M, a, b):
        L = np.log1p(100 * M[(f >= a) & (f < b)])
        return np.maximum(np.diff(L, axis=1, prepend=L[:, :1]), 0).mean(0)

    rms = np.sqrt((S ** 2).mean(0))
    # el croma da el color de la melodia
    fr = f[1:]
    pc = np.mod(np.round(69 + 12 * np.log2(fr / 440)), 12).astype(int)
    sel = (fr > 150) & (fr < 3000)
    croma = np.array([(Sh[1:][sel & (pc == k)] ** 2).sum(0) for k in range(12)])
    croma /= croma.sum(0, keepdims=True) + EPS
    fg, fa, fm = flujo(S, 30, 150), flujo(Sp, 6000, 11500), flujo(Sh, 300, 3000)
    fc = flujo(Sp, 1500, 6000)
    ed = np.geomspace(40, 11000, 34)
    LM = np.log(np.array([(S[(f >= ed[i]) & (f < max(ed[i + 2], ed[i] + 24))] ** 2).mean(0) for i in range(32)]) + 1e-8)
    return np.vstack([rms, fg, fa, fm, fc, flujo(S, 30, 11500),
                      banda(S, 25, 160), banda(S, 5000, 11500), banda(Sh, 300, 3000), croma, LM])


def cargar(ruta):
    """Reduce el espectro por bloques. El ancho del filtro de mediana es 31.

    Se guardan 15 cuadros por cada lado y uno anterior más para el flujo
    espectral. La duración procede del número de muestras realmente leídas.
    """
    cmd = [ffmpeg(), '-nostdin', '-v', 'error', '-protocol_whitelist', 'file', '-i', ruta, '-map', '0:a:0',
           '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-']
    cola = np.zeros((NFFT // 2, 2), np.float32)
    pendiente = np.empty((NFFT // 2 + 1, 0), np.float32)
    previos, muestras, bloques = 0, 0, []

    def espectro(x):
        return np.abs(signal.stft(x, fs=SR, nperseg=NFFT, noverlap=NFFT-HOP,
                                  boundary=None, padded=False)[2])

    with subprocess.Popen(cmd, stdout=subprocess.PIPE) as proc:
        try:
            while True:
                raw = proc.stdout.read(1024 * HOP * 8)
                x = np.frombuffer(raw, '<f4').reshape(-1, 2)
                if not np.isfinite(x).all():
                    sys.exit('El audio contiene muestras no válidas.')
                muestras += len(x)
                if not raw and muestras < SR // 10:
                    sys.exit('No se pudo leer al menos una décima de segundo de audio.')
                x = np.vstack([cola, x if raw else np.zeros((NFFT // 2, 2), np.float32)])
                if len(x) < NFFT:
                    cola = x
                    continue
                # Promediar magnitudes impide que los canales en contrafase se anulen.
                S = espectro(x[:, 0])
                if not np.array_equal(x[:, 0], x[:, 1]):
                    S = .5 * (S + espectro(x[:, 1]))
                cola = x[S.shape[1] * HOP:].copy()
                S = np.hstack([pendiente, S])
                fin = S.shape[1] - (15 if raw else 0)
                if fin > previos:
                    bloques.append(rasgos(S)[:, previos:fin].copy())
                    previos = min(16, fin)
                    pendiente = S[:, fin-previos:].copy()
                else:
                    pendiente = S
                if not raw:
                    break
        finally:
            proc.stdout.close()
        if proc.wait():
            sys.exit('FFmpeg no pudo leer la pista de audio completa.')
    return muestras / SR, np.hstack(bloques)


def main():
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    ruta, sal = sys.argv[1:]
    ruta = os.path.abspath(ruta)
    if not os.path.isfile(ruta):
        sys.exit(f'No se encuentra el archivo de audio {ruta}')
    original = os.stat(ruta)
    audio_sha256 = huella(ruta)
    os.makedirs(sal, exist_ok=True)
    dur, rasgo = cargar(ruta)
    rms, fg, fa, fm, fc, ataques, graves, agudos, melodia = rasgo[:9]
    croma, LM = rasgo[9:21], rasgo[21:]
    if rms.max() < 1e-8:
        sys.exit('El archivo está en silencio.')
    n = len(rms)
    t = np.arange(n) / FPS
    ang = np.arange(12) * 2 * np.pi / 12
    cx = ndimage.uniform_filter1d((croma * np.cos(ang)[:, None]).sum(0), 20)
    cy = ndimage.uniform_filter1d((croma * np.sin(ang)[:, None]).sum(0), 20)
    # La ventana de Fourier y la diferencia entre cuadros afectan a los bordes.
    # Un tono fijo o ruido de fondo continuo tampoco justifican golpes.
    margen = int(np.ceil(NFFT / (2 * HOP))) + 1
    interior = slice(margen, -margen)
    ignorar = np.ones(n, dtype=bool)
    if n > 2 * margen:
        def estable(x, fraccion):
            techo = ndimage.maximum_filter1d(x[interior], FPS)
            suelo = ndimage.minimum_filter1d(x[interior], FPS)
            return suelo >= fraccion * techo
        ignorar[interior] = estable(rms, .99) | (estable(rms, .80) & estable(ataques, .60))
    for banda in (fg, fa, fm, fc, ataques):
        banda[ignorar] = 0
    for banda in (graves, agudos, melodia):
        banda[banda < rms.max() * .001] = 0
    onset = ndimage.uniform_filter1d(ataques + 1.5 * fg, 3)
    onset = np.maximum(onset - ndimage.uniform_filter1d(onset, 60), 0)
    bpm, claridad, pulsos = tempo_y_pulsos(onset)

    canales = dict(
        grave=seguidor(norma(np.sqrt(graves)), 0, .16),
        agudo=seguidor(norma(np.sqrt(agudos)), 0, .09),
        melodia=seguidor(norma(np.sqrt(melodia)), .03, .2),
        energia=norma(ndimage.uniform_filter1d(rms, FPS * 2), 2, 99.8),
        tono=(np.arctan2(cy, cx) / (2 * np.pi)) % 1.0)
    nivel = min(1, float(np.percentile(rms, 95)) / .004)               # en una grabación floja, todo es más pequeño
    ev = dict(grave=golpes(fg, t, 1.0, 9, 75, .03 * nivel), caja=golpes(fc, t, 1.4, 9, 75, .003 * nivel),
              agudo=golpes(fa, t, 1.0, 5, 72, .003 * nivel), melodia=golpes(fm, t, 1.3, 9, 60, .003 * nivel))
    if sum(len(ev[k]) for k in ('grave', 'caja', 'agudo')) < dur * .25:            # sin golpes no hay pulso que valga, por regular que parezca la onda
        bpm, claridad, pulsos = 0., 0., np.array([], int)

    # timbre + armonia + volumen, promediados por pulso, para encontrar las secciones
    rejilla = pulsos if len(pulsos) else np.arange(0, n, FPS // 2)
    base = np.vstack([LM, croma * 3, np.log(rms + 1e-6)[None] * 2])
    seg = [base[:, a:b].mean(1) for a, b in zip(rejilla[:-1], rejilla[1:]) if b > a]
    cortes = secciones(np.array(seg).T, rejilla, t, dur) if len(seg) > 24 else [0.0, dur]
    pulsos = pulsos[rms[pulsos] > rms.max() * .001]

    secs, lin = [], []
    bajos = np.array([g[0] for g in ev['grave']])
    for i, (a, b) in enumerate(zip(cortes[:-1], cortes[1:])):
        inicio, final = np.searchsorted(t, (a, b))
        m = slice(inicio, final)
        d = {k: round(float(canales[k][m].mean()), 2) for k in ('energia', 'grave', 'agudo', 'melodia')}
        energia = canales['energia'][m]
        h = len(energia) // 2
        d['cambio'] = round(float(energia[h:].mean() - energia[:h].mean()), 2)
        d['golpes_por_s'] = round(float(np.diff(np.searchsorted(bajos, (a, b)))[0]) / (b - a), 2)
        notas = croma[:, m].mean(1)
        d['notas'] = '-'.join(NOTAS[k] for k in np.argsort(notas)[::-1][:3] if notas[k] > .01)
        secs.append(dict(i=i, desde=round(a, 3), hasta=round(b, 3), **d))
        tr = 'sube' if d['cambio'] > .08 else 'baja' if d['cambio'] < -.08 else 'estable'
        lin.append(f"{i:2d}  {a:7.2f}-{b:7.2f}s  energia {d['energia']:.2f} ({tr:7s}) grave {d['grave']:.2f}  agudo {d['agudo']:.2f}  "
                   f"melodia {d['melodia']:.2f}  golpes/s {d['golpes_por_s']:.2f}  {d['notas']}")

    en = canales['energia']
    suave = ndimage.uniform_filter1d(en, min(FPS * 8, max(1, n // 4)))
    # Las pequeñas diferencias de redondeo en una señal sostenida no son una cima.
    interior_rms = rms[interior] if n > 2 * margen + 2 else rms
    minimo, maximo = np.percentile(interior_rms, [5, 95])
    cima_clara = bool(dur >= 1 and (maximo-minimo > .08*maximo or
                      interior_rms.max() > 1.2*maximo))
    pico = float(t[np.argmax(np.where(rms > rms.max() * .001, suave, -1))])
    # momentos: donde el volumen cambia de golpe (comparando los 2 s de antes con los 2 de despues)
    w = 2 * FPS
    c = np.cumsum(np.concatenate([[0], rms]))
    idx = np.arange(w, n - w)
    salto = np.log((c[idx + w] - c[idx]) / w + 1e-4) - np.log((c[idx] - c[idx - w]) / w + 1e-4)
    mom = []
    for signo, nombre in ((1, 'entra fuerza'), (-1, 'se vacia')):
        p, _ = signal.find_peaks(signo * salto, height=.35, distance=4 * FPS)
        mom += [(float(t[idx[i]]), nombre, float(abs(salto[i]))) for i in p]
    mom = sorted(sorted(mom, key=lambda z: -z[2])[:max(14, int(dur / 15))])

    b64 = lambda v: base64.b64encode(np.clip(np.round(v * 255), 0, 255).astype(np.uint8).tobytes()).decode()
    firme = len(pulsos) >= 3
    mapa = dict(version=1, audio_sha256=audio_sha256, dur=round(dur, 3), fps=FPS, n=n,
                bpm=round(float(bpm), 2) if firme else 0,
                claridad=round(claridad, 3), pulso_firme=firme,
                pulsos=[round(float(t[i]), 3) for i in pulsos] if firme else [],
                canales={k: b64(v) for k, v in canales.items()}, golpes=ev, secciones=secs,
                momentos=[dict(t=round(a, 2), que=b, fuerza=round(c_, 2)) for a, b, c_ in mom], cima=round(pico, 2), cima_clara=cima_clara)
    actual = os.stat(ruta)
    if (original.st_size, original.st_mtime_ns) != (actual.st_size, actual.st_mtime_ns):
        sys.exit('El archivo cambió durante el análisis. Vuelve a analizarlo.')
    with open(os.path.join(sal, 'mapa.json'), 'w', encoding='utf-8') as archivo:
        json.dump(mapa, archivo, separators=(',', ':'), allow_nan=False)

    ritmo = f'{bpm:.2f} bpm' if firme else 'pulso dudoso, usa los ataques y cambios de energía'
    titulo, letra = etiquetas(ruta)
    txt = [f'TÍTULO {titulo or os.path.basename(ruta)}', f'DURACIÓN {dur:.3f} s   TEMPO {ritmo} (claridad {claridad:.2f})',
           'GOLPES  ' + '  '.join(f'{k} {len(v)}' for k, v in ev.items()),
           (f'CIMA de energía hacia {pico:.2f} s' if cima_clara else 'Sin cima de energía clara. Evita forzar una expansión.'), '', 'SECCIONES (valores relativos de 0 a 1)', *lin, '',
           'MOMENTOS en que el volumen cambia de golpe', *[f'  {a:7.2f}s  {b}  ({c_:.2f})' for a, b, c_ in mom], '',
           'Interpreta las secciones según lo que oigas. La banda melódica puede incluir instrumentos.',
           '', 'LETRA incluida en los metadatos, sin sincronizar' if letra else ('Sin letra en los metadatos.' if ffprobe() else 'Sin ffprobe, no se han leído las etiquetas.'), letra.replace('\r', '\n')]
    with open(os.path.join(sal, 'resumen.txt'), 'w', encoding='utf-8') as archivo:
        archivo.write('\n'.join(txt) + '\n')
    print('\n'.join(txt[:-1]))

    try:
        import matplotlib; matplotlib.use('Agg')
        import matplotlib.pyplot as plt
    except ImportError:
        return
    fig, ax = plt.subplots(4, 1, figsize=(20, 9), sharex=True)
    for a, k, col in zip(ax, ('energia', 'grave', 'melodia', 'agudo'), ('k', '#c0392b', '#1e8449', '#2471a3')):
        a.plot(t, canales[k], color=col, lw=.6); a.set_ylabel(k); a.set_ylim(0, 1.12)
        if k in ev: a.plot([g[0] for g in ev[k]], [1.06] * len(ev[k]), '|', color=col, ms=6)
        for s in secs: a.axvline(s['desde'], color='#e67e22', lw=1.2)
    for s in secs[::max(1, len(secs) // 40)]:
        ax[0].text(s['desde'], 1.0, str(s['i']), color='#e67e22', fontsize=12)
    ax[-1].set_xlabel('segundos')
    plt.tight_layout()
    plt.savefig(os.path.join(sal, 'mapa.png'), dpi=60)
    plt.close(fig)


if __name__ == '__main__':
    main()
