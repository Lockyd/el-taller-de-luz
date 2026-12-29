// Escribe un MP4 (vídeo H.264 y sonido AAC ya comprimidos por el navegador) sin librerías.
// video y audio son listas de { d: bytes, clave } ya en orden. cebado: muestras de silencio que el AAC mete al principio, para que el sonido no llegue tarde.
function mp4({ w, h, fps, video, avcC, color, audio, asc, hz, muestras, cebado }) {
  const n = (x, b = 4) => Uint8Array.from({ length: b }, (_, i) => Math.floor(x / 256 ** (b - 1 - i)) & 255), z = b => new Uint8Array(b);
  const une = p => { const o = z(p.reduce((s, x) => s + x.length, 0)); let i = 0; for (const x of p) { o.set(x, i); i += x.length; } return o; };
  const caja = (t, ...p) => { const c = une(p.map(x => typeof x === 'string' ? Uint8Array.from(x, y => y.charCodeAt(0)) : x)); return une([n(c.length + 8), Uint8Array.from(t, y => y.charCodeAt(0)), c]); };
  const llena = (t, marcas, ...p) => caja(t, n(marcas), ...p), lista = (t, filas) => llena(t, 0, n(filas.length), ...filas.flat().map(x => n(x)));
  const T = fps * 256, seg = video.length / fps, ms = Math.round(seg * 1000), matriz = une([65536, 0, 0, 0, 65536, 0, 0, 0, 1073741824].map(x => n(x)));
  // se alternan medio segundo de imagen y medio de sonido, como piden los reproductores
  const trozos = []; for (let k = 0, v = 0, a = 0; v < video.length || a < audio.length; k++) {
    const v1 = Math.min(video.length, Math.round((k + 1) * fps / 2)), a1 = v1 === video.length ? audio.length : Math.min(audio.length, Math.ceil(((k + 1) / 2 * hz + cebado) / 1024));
    if (v1 > v) trozos.push({ de: 'v', l: video.slice(v, v1) }); if (a1 > a) trozos.push({ de: 'a', l: audio.slice(a, a1) }); v = v1; a = a1;
  }
  const tabla = (de, l, dura, base) => {
    const c = trozos.filter(t => t.de === de), porTrozo = []; c.forEach((t, i) => { if (!i || c[i - 1].l.length !== t.l.length) porTrozo.push([i + 1, t.l.length, 1]); });
    return [lista('stts', [[l.length, dura]]), ...(de === 'v' ? [lista('stss', l.flatMap((x, i) => x.clave ? [[i + 1]] : []))] : []), lista('stsc', porTrozo), llena('stsz', 0, n(0), n(l.length), ...l.map(x => n(x.d.length))), lista('stco', c.map(t => [base + t.pos]))];
  };
  let pos = 0; for (const t of trozos) { t.pos = pos; pos += t.l.reduce((s, x) => s + x.d.length, 0); }
  const pista = (id, tipo, escala, dura, cab, entrada, tab, extra = []) => caja('trak',
    llena('tkhd', 3, z(8), n(id), z(4), n(ms), z(8), z(4), n(tipo === 'soun' ? 256 : 0, 2), z(2), matriz, n(tipo === 'vide' ? w * 65536 : 0), n(tipo === 'vide' ? h * 65536 : 0)), ...extra,
    caja('mdia', llena('mdhd', 0, z(8), n(escala), n(dura), n(0x55c40000)), llena('hdlr', 0, z(4), tipo, z(12), 'Pista\0'), caja('minf', cab, caja('dinf', llena('dref', 0, n(1), llena('url ', 1))), caja('stbl', llena('stsd', 0, n(1), entrada), ...tab))));
  const cp = { bt709: 1, bt470bg: 5, smpte170m: 6 }, ct = { bt709: 1, smpte170m: 6, 'iec61966-2-1': 13 }, cm = { rgb: 0, bt709: 1, bt470bg: 5, smpte170m: 6 };
  const colr = color?.matrix ? [caja('colr', 'nclx', n(cp[color.primaries] ?? 1, 2), n(ct[color.transfer] ?? 1, 2), n(cm[color.matrix] ?? 1, 2), n(color.fullRange ? 128 : 0, 1))] : [];
  const desc = (t, ...p) => { const c = une(p); return une([n(t, 1), n(c.length, 1), c]); };
  const indice = base => caja('moov', llena('mvhd', 0, z(8), n(1000), n(ms), n(65536), n(256, 2), z(10), matriz, z(24), n(3)),
    pista(1, 'vide', T, video.length * 256, llena('vmhd', 1, z(8)), caja('avc1', z(6), n(1, 2), z(16), n(w, 2), n(h, 2), n(0x480000), n(0x480000), z(4), n(1, 2), z(32), n(24, 2), n(65535, 2), caja('avcC', avcC), ...colr), tabla('v', video, 256, base)),
    pista(2, 'soun', hz, audio.length * 1024, llena('smhd', 0, z(4)), caja('mp4a', z(6), n(1, 2), z(8), n(2, 2), n(16, 2), z(4), n(hz * 65536), llena('esds', 0, desc(3, n(2, 2), n(0, 1), desc(4, n(0x40, 1), n(0x15, 1), z(3), n(192000), n(192000), desc(5, asc)), desc(6, n(2, 1))))), tabla('a', audio, 1024, base),
      [caja('edts', llena('elst', 0, n(1), n(Math.round(muestras / hz * 1000)), n(cebado), n(65536)))]));
  const cabeza = caja('ftyp', 'isom', n(512), 'isomiso2avc1mp41'), largo = indice(0).length;
  return new Blob([cabeza, indice(cabeza.length + largo + 8), n(pos + 8), 'mdat', ...trozos.flatMap(t => t.l.map(x => x.d))], { type: 'video/mp4' });
}
