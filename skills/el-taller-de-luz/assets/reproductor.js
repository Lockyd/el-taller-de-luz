// El reloj es el del audio: si el dibujo va lento se pierden imágenes, nunca la sincronía.
let ac, buf, fuente, t0 = 0, pos = 0, suena = false, prev = 0;
const reloj = () => suena ? Math.max(0, Math.min(MAPA.dur, ac.currentTime - t0 - (ac.outputLatency || 0))) : pos;
const mmss = t => { t = Math.round(t * 10) / 10; return (t / 60 | 0) + ':' + String(t % 60 | 0).padStart(2, '0'); };
// 'playback' pide colchón de audio de sobra: aquí da igual tardar unas centésimas más y así aguanta aunque el equipo esté ocupado
const abreAudio = () => new (window.AudioContext || webkitAudioContext)({ latencyHint: 'playback' });
// A veces el canal de audio se estropea y avanza más lento que el tiempo real (visto en Windows: a 0,65). Uno nuevo va bien, así que se cambia sin parar la canción.
let oido = null, lento = 0;
function vigilaAudio(ms) {
  const a = oido; oido = suena && !cinta && ac.state === 'running' ? { ac, ms, c: ac.currentTime } : null;
  if (!a || !oido || a.ac !== ac || ms - a.ms > 3000) { lento = 0; return; }
  lento = (oido.c - a.c) * 1000 / (ms - a.ms) < .93 ? lento + 1 : 0;
  if (lento > 1) { const p = reloj(), viejo = ac; lento = 0; oido = null; para(); ac = abreAudio(); ac.resume(); toca(p); viejo.close().catch(() => { }); }
}
function toca(p) {
  para(); fuente = ac.createBufferSource(); fuente.buffer = buf; fuente.connect(ac.destination); if (cinta?.son) fuente.connect(cinta.son); fuente.start(0, p); t0 = ac.currentTime - p; suena = true; parejo = -1; $('pausa').textContent = 'Pausa';
  const f = fuente; f.onended = () => { if (f === fuente && suena) { suena = false; pos = MAPA.dur; $('pausa').textContent = 'Otra vez'; despierta(); if (cinta) cinta.fin(); } };
}
function para() { if (suena) { pos = reloj(); suena = false; } if (fuente) { fuente.onended = null; try { fuente.stop(); } catch { } fuente = null; } $('pausa').textContent = 'Seguir'; }
// Saltar a otro momento: se coloca todo de nuevo en vez de esperar a que las partículas lleguen
function ve(p) { p = Math.max(0, Math.min(MAPA.dur - .05, p)); salto = true; tSim = -1; vuelta = 0; if (L) L.limpio = true; redibuja = true; if (suena) toca(p); else { pos = p; $('pausa').textContent = 'Seguir'; } }

// ---------- calidad en marcha: un peldaño menos si no llega, uno más si va sobrada ----------
let cuenta = 0, desde = 0, ips = 0, espera_ = 0, peor = 0, tope = ESCALERA.length - 1, caidas = 0;
function vigila(ms, real) {
  if (document.hidden || !desde) { desde = ms; cuenta = 0; peor = 0; oido = null; return; }
  cuenta++; peor = Math.max(peor, real); if (ms - desde < 1000) return;
  ips = cuenta * 1000 / (ms - desde); desde = ms; cuenta = 0; vigilaAudio(ms);
  const meta = 1000 / ciclo(), justo = ips < meta * .82 || tarda > ciclo() * .85, sobra = ips > meta * .95 && tarda && tarda < ciclo() * .42;
  if (espera_ > 0) espera_--;
  else if (suena && !cinta && justo && peldano > 0) { ponPeldano(peldano - 1); espera_ = 2; if (++caidas > 2) tope = Math.min(tope, peldano + 1); }
  else if (suena && !cinta && sobra && peldano < tope) { ponPeldano(peldano + 1); espera_ = 8; }
  if (!$('datos').hidden) $('datos').textContent = `${ips.toFixed(0)} imágenes/s (la peor, ${peor.toFixed(0)} ms) · la gráfica tarda ${tarda ? tarda.toFixed(1) : '¿?'} de ${ciclo().toFixed(1)} ms · ${N.toLocaleString('es')} partículas · ${cv.width}×${cv.height} · calidad ${CAL}, peldaño ${peldano + 1} de ${ESCALERA.length} · ${GPU}`;
  peor = 0;
}
// El reloj del audio avanza a saltos (en Windows, de 0 a 11 ms por imagen): seguirlo tal cual hace que todo tiemble aunque vaya a 144.
// Este avanza parejo con la pantalla y se va corrigiendo poco a poco hacia el del audio, así que ni tiembla ni se desincroniza.
let parejo = 0;
function relojParejo(dt) {
  const r = reloj(), e = r - (parejo + dt);
  // el del audio a veces retrocede de golpe más de una décima: si se le siguiera, la imagen se congelaría hasta volver a ese punto. Se corrige andando un poco más despacio, nunca hacia atrás.
  parejo = !suena || parejo < 0 || e > .25 || e < -.5 ? r : parejo + dt + Math.max(-.15 * dt, Math.min(.15 * dt, e * dt * 2.5));
  return Math.min(MAPA.dur - .001, Math.max(0, parejo));
}
// lo que tarda la gráfica en cada imagen, medido por ella misma
const crono = gl.getExtension('EXT_disjoint_timer_query_webgl2'); let medida = null, tarda = 0, pantalla = 16.7, antes = 0, quieto = 0; const medidas = [];
// Unas 60 imágenes por segundo, y siempre un reparto exacto de lo que da la pantalla (144 Hz: una de cada 2, 72; 120: 60; 240: una de cada 4).
// Clavar 60 en una pantalla de 144 haría que unas imágenes duraran más que otras, y eso se ve como un temblor.
let turno = 0; const reparto = () => Math.max(1, Math.round(1000 / pantalla / 60)), ciclo = () => pantalla * reparto();
function cuadro(ms) {
  requestAnimationFrame(cuadro);
  const paso_ = ms - antes; antes = ms; if (paso_ > 2 && paso_ < pantalla * 1.5) pantalla += (paso_ - pantalla) * .03;
  if (cinta?.creando) { prev = ms; desde = 0; return; }                                              // el clip se dibuja aparte, a su ritmo
  if (medida && gl.getQueryParameter(medida, gl.QUERY_RESULT_AVAILABLE)) { const m = gl.getQueryParameter(medida, gl.QUERY_RESULT) / 1e6; if (!gl.getParameter(crono.GPU_DISJOINT_EXT)) tarda = tarda ? tarda + (m - tarda) * .1 : m; gl.deleteQuery(medida); medida = null; }
  turno += Math.max(1, Math.round(paso_ / pantalla)) || 1; if (turno < reparto()) return; turno = 0;   // si la pantalla se salta un refresco, cuenta igual
  // en pausa la gráfica descansa
  quieto = suena || redibuja || Math.abs(pos - tSim) > .6 ? 0 : quieto + 1; redibuja = false; if (quieto > 40) { prev = ms; desde = 0; return; }
  vigila(ms, ms - prev);
  const dt = Math.min(.1, (ms - prev) / 1000 || 1 / 60), mide = crono && !medida; prev = ms;
  if (mide) { medida = gl.createQuery(); gl.beginQuery(crono.TIME_ELAPSED_EXT, medida); }
  const t = relojParejo(dt); if (suena && t > tSim || tSim < 0 || Math.abs(t - tSim) > .6) hasta(t); dibuja(tSim, dt);
  if (mide) gl.endQuery(crono.TIME_ELAPSED_EXT);
  if (document.activeElement !== $('barra') || suena) $('barra').value = t / MAPA.dur; $('reloj').textContent = mmss(t) + ' / ' + mmss(MAPA.dur);
  const i = escenaEn(t); if ($('capitulo').selectedIndex !== i) $('capitulo').selectedIndex = i;
}
let redibuja = false; addEventListener('resize', () => redibuja = true);

// ---------- grabar: se marcan el principio y el final escuchando, y luego se dibuja imagen a imagen ----------
// Capturar la pantalla en directo da tirones (una de 144 Hz no se reparte en 60 imágenes) y pierde alguna. Así salen todas, a 60 exactas y con más calidad, vaya como vaya el equipo.
let cinta = null, corta = false;
const CLIP = { fps: 60, bits: 24e6 };                                                               // 24 Mb/s: lo más que admite X sin rechazarlo
async function codec(w, h) {
  if (!window.VideoEncoder || !window.AudioEncoder) return null;
  const a = { codec: 'mp4a.40.2', sampleRate: 48000, numberOfChannels: 2, bitrate: 192000 };                          // lo más que comprime Windows
  try {
    if (!(await AudioEncoder.isConfigSupported(a)).supported) return null;
    for (const codec of ['avc1.64002a', 'avc1.640033', 'avc1.4d002a', 'avc1.42e02a']) { const v = { codec, width: w, height: h, bitrate: CLIP.bits, framerate: CLIP.fps, latencyMode: 'quality', avc: { format: 'avc' } }; if ((await VideoEncoder.isConfigSupported(v)).supported) return { v, a }; }
  } catch { } return null;
}
const respira = () => new Promise(r => { const c = new MessageChannel(); c.port1.onmessage = r; c.port2.postMessage(0); });                     // un respiro que no se frena si la pestaña queda detrás
async function clip(desde, hasta, C, avisa = () => { }) {
  const n = Math.max(1, Math.round((hasta - desde) * CLIP.fps)), video = [], audio = []; let cv_ = null, ca = null, mal = null, dura = 0;
  const V = new VideoEncoder({ output: (c, m) => { const d = new Uint8Array(c.byteLength); c.copyTo(d); video.push({ d, clave: c.type === 'key', t: c.timestamp }); if (m?.decoderConfig) cv_ = m.decoderConfig; }, error: e => mal = e });
  const A = new AudioEncoder({ output: (c, m) => { const d = new Uint8Array(c.byteLength); c.copyTo(d); audio.push({ d }); dura = c.duration; if (m?.decoderConfig) ca = m.decoderConfig; }, error: e => mal = e });
  V.configure(C.v); A.configure(C.a);
  // el sonido, con una entrada y una salida suaves
  const hz = buf.sampleRate, i0 = Math.round(desde * hz), m = Math.min(buf.length - i0, Math.round(n / CLIP.fps * hz)), izq = buf.getChannelData(0), der = buf.getChannelData(Math.min(1, buf.numberOfChannels - 1));
  for (let i = 0; i < m; i += 4800) {
    const k = Math.min(4800, m - i), d = new Float32Array(k * 2); for (let j = 0; j < k; j++) { const s = (i + j) / hz, g = Math.min(1, desde > .05 ? s / .15 : 1, hasta < MAPA.dur - .05 ? (m / hz - s) / .6 : 1); d[j] = izq[i0 + i + j] * g; d[k + j] = der[i0 + i + j] * g; }
    const x = new AudioData({ format: 'f32-planar', sampleRate: hz, numberOfFrames: k, numberOfChannels: 2, timestamp: Math.round(i / hz * 1e6), data: d }); A.encode(x); x.close();
  }
  // la imagen: se llega al principio con el movimiento ya en marcha, y de ahí en adelante, una a una
  ponPeldano(ESCALERA.length - 1); salto = true; tSim = -1; vuelta = 0; medir(); L.limpio = true; for (let i = Math.min(180, Math.floor(desde * 60)); i >= 1; i--) { paso(desde - i / 60, 1 / 60); if (i < 13) { dibuja(tSim, 1 / 60); } if (i % 30 === 0) await respira(); }
  muestras = 2;
  for (let i = 0; i < n && !mal && !corta; i++) {
    const t = desde + i / CLIP.fps; paso(t, 1 / 60); dibuja(t, 1 / 60);
    const f = new VideoFrame(cv, { timestamp: Math.round(i * 1e6 / CLIP.fps), duration: Math.round(1e6 / CLIP.fps), alpha: 'discard' }); V.encode(f, { keyFrame: i % 120 === 0 }); f.close();
    if (i % 6 === 0) avisa(i / n); do await respira(); while (V.encodeQueueSize > 8 && !mal);
  }
  muestras = 1; if (corta || mal) { V.close(); A.close(); if (mal) throw mal; return null; }
  await Promise.all([V.flush(), A.flush()]); V.close(); A.close(); if (mal) throw mal;
  if (video.some((x, i) => i && x.t < video[i - 1].t)) throw new Error('el compresor desordena las imágenes');
  const bytes = x => new Uint8Array(x.buffer || x, x.byteOffset || 0, x.byteLength), hace = (cebado, k = video.length, q = audio.length) => mp4({ w: cv.width, h: cv.height, fps: CLIP.fps, video: video.slice(0, k), avcC: bytes(cv_.description), color: cv_.colorSpace, audio: audio.slice(0, q), asc: bytes(ca.description), hz, muestras: Math.min(m, q * 1024), cebado });
  // algunos compresores de sonido meten un poco de silencio al principio. Se mide con un trocito, comparándolo con la canción, y se descuenta: así cae en su sitio en cualquier equipo
  let retraso = 0;
  try {
    const x = (await new OfflineAudioContext(2, hz, hz).decodeAudioData(await hace(0, 60, 150).arrayBuffer())).getChannelData(0), a = Math.min(12000, x.length >> 2), k = Math.min(48000, x.length - a - 4000); let mejor = 0;
    for (let d = 0; d < 4000; d++) { let s = 0; for (let i = 0; i < k; i += 9) s += x[a + i + d] * izq[i0 + a + i]; if (s > mejor * 1.001) { mejor = s; retraso = d; } }
  } catch { }
  return hace(retraso);
}
const guarda = (b, ext) => { const a = document.createElement('a'), u = URL.createObjectURL(b); a.href = u; a.download = document.title.replace(/[\\/:*?"<>|]+/g, ' ').trim() + ext; a.click(); setTimeout(() => URL.revokeObjectURL(u), 60000); };
async function graba() {
  const b = $('grabar'); if (cinta?.creando) { corta = true; return; } if (cinta) { cinta.fin(); return; }
  const vertical = document.body.dataset.formato === 'vertical' || innerHeight > innerWidth, medida_ = vertical ? [1080, 1920] : [1920, 1080], C = await codec(...medida_), desde = reloj() >= MAPA.dur - .1 ? 0 : reloj();
  b.textContent = 'Parar y guardar' + (vertical ? ' (vertical)' : '');
  const vuelve = () => { cinta = null; corta = false; tamano = null; b.textContent = 'Grabar vídeo'; salto = true; tSim = -1; redibuja = true; despierta(); };
  if (!C) {                                                                                         // navegadores sin compresor propio: se captura en directo
    const tipo = ['video/mp4;codecs=avc1.640033,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm'].find(t => MediaRecorder.isTypeSupported(t)), son = ac.createMediaStreamDestination(), trozos = []; tamano = medida_; medir();
    const rec = new MediaRecorder(new MediaStream([...cv.captureStream(60).getVideoTracks(), ...son.stream.getAudioTracks()]), { mimeType: tipo, videoBitsPerSecond: 24e6, audioBitsPerSecond: 256e3 });
    rec.ondataavailable = e => e.data.size && trozos.push(e.data); rec.onstop = () => { para(); vuelve(); guarda(new Blob(trozos, { type: tipo }), tipo.includes('mp4') ? '.mp4' : '.webm'); };
    para(); cinta = { son, fin: () => rec.stop() }; rec.start(1000); toca(desde); return;
  }
  cinta = { fin: async () => {
    const hasta_ = suena ? reloj() : pos; para(); if (hasta_ - desde < .5) { vuelve(); return; }
    cinta.creando = true; tamano = medida_; const antes_ = peldano; b.textContent = 'Creando el vídeo…';
    try { const v = await clip(desde, hasta_, C, x => b.textContent = `Creando… ${Math.round(x * 100)} % (pulsa para dejarlo)`); if (v) guarda(v, '.mp4'); }
    catch (e) { b.title = 'No se ha podido crear: ' + e.message; console.warn(e); }
    ponPeldano(antes_); pos = desde; vuelve();
  } };
  if (!suena) toca(desde);
}
let siesta; const despierta = () => { document.body.classList.remove('quieto'); clearTimeout(siesta); siesta = setTimeout(() => { if (!suena) return; const f = document.activeElement; if ($('mandos').contains(f) && !f.matches(':focus-visible')) f.blur(); document.body.classList.add('quieto'); }, 2500); };

// ---------- preparar: se hace entero mientras se ve la portada, para que al pulsar empiece al momento y nada se pare a mitad de canción ----------
let lista = false, avance = 0;
const avisa = x => { avance = x; if ($('empezar').disabled) $('empezar').textContent = `Preparando… ${Math.round(x * 100)} %`; };
const refresco = () => new Promise(r => requestAnimationFrame(r));
async function prepara() {
  // las figuras se calculan mientras la gráfica va compilando sus programas por su cuenta
  for (let i = 0; i < ESC.length; i++) { etapa = 'figura ' + (i + 1); figura(i); avisa(.35 * (i + 1) / ESC.length); await pausa(0); }
  etapa = 'programas'; await enlaza(x => avisa(.35 + x * .3)); if (gl.isContextLost()) return;
  medir(); if (PRUEBA) return;
  // la gráfica se calienta por partes, esperando a que acabe cada una: así nunca recibe de golpe todo el trabajo de la primera vez
  const pixel = new Uint8Array(4), espera = () => { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel); return pausa(20); };
  await refresco(); etapa = 'movimiento'; hasta(.02); await espera();
  for (hastaEtapa = 1; hastaEtapa <= 8; hastaEtapa++) { if (gl.isContextLost()) return; avisa(.65 + hastaEtapa * .02); dibuja(.02, 1 / 60); await espera(); }
  hastaEtapa = 99; if (gl.isContextLost()) return;
  // se mide la gráfica: se suben peldaños mientras cada imagen quepa holgada en su tiempo
  etapa = 'medida'; const p = []; while (p.length < 24) p.push(await refresco()); pantalla = p.slice(1).map((x, i) => x - p[i]).sort((a, b) => a - b)[11];
  let x = 0; const rafaga = n => { const c = performance.now(); for (let i = 0; i < n; i++) { hasta(x = (x + .01) % Math.min(5, MAPA.dur * .5) + .02); dibuja(x, .01); } gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel); return (performance.now() - c) / n; };
  // en reposo las gráficas bajan de velocidad: hay que darles trabajo un momento o parecen la mitad de rápidas de lo que son
  vuelta = 8; for (const c = performance.now(); performance.now() - c < 400;) { rafaga(4); await pausa(0); if (gl.isContextLost()) return; }
  // el último peldaño de la calidad alta (cuatro millones) se deja para quien lo pida con la tecla +: se ve casi igual y calienta el doble
  const hasta_ = ESCALERA.length - (CAL === 'alta' && !FIJO ? 1 : 0);
  for (let k = 0; k < hasta_; k++) {
    ponPeldano(k); rafaga(4); const ms = Math.min(rafaga(8), rafaga(8)); await pausa(0); medidas.push(ms); avisa(.82 + .16 * (k + 1) / hasta_);
    if (gl.isContextLost()) return; if (ms > ciclo() * .6 && k) { ponPeldano(k - 1); break; }
  }
  tope = hasta_ - 1; medir();
  tSim = -1; salto = true; vuelta = 0; L.limpio = true; hasta(0); dibuja(0, .01);
}

if (PRUEBA) {
  // para revisar.py y video.py: el reloj va a mano y todo sale siempre igual. &muestras= es cuántas veces se mira la sala en cada imagen
  $('portada').hidden = true; const MU = +Q.get('muestras') || 8, foto = q => cv.toDataURL('image/jpeg', q);
  window.salta = (t, antes = 3, lado = 0) => {
    encuadre = lado; t = Math.max(0, Math.min(MAPA.dur, t)); salto = true; tSim = -1; medir(); L.limpio = true; for (const d of [mapa, rebote]) { gl.bindFramebuffer(gl.FRAMEBUFFER, d.f); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); }
    const n = Math.floor(Math.min(t, antes) * 60); vuelta = 0; muestras = 1;
    for (let i = n; i >= 1; i--) { paso(t - i / 60, 1 / 60); if (i < 7) dibuja(t - i / 60, 1 / 60); }
    paso(t, 1 / 60); L.fijo = true; muestras = MU; dibuja(t, 1 / 60); return foto(.93);
  };
  window.sigue = (t, fps) => { const n = Math.max(1, Math.round(60 / fps)); muestras = Math.min(MU, 3); for (let i = n - 1; i >= 0; i--) paso(Math.max(0, t - i / 60), 1 / 60); dibuja(t, 1 / fps); return foto(.95); };
  prepara().then(() => window.listo = true);
} else {
  ESC.forEach((e, i) => $('capitulo').add(new Option(mmss(e.t) + '  ' + e.nombre, i)));
  // El audio se abre al pulsar (los navegadores lo exigen), pero se descifra antes
  const oye = (async () => { buf = await new OfflineAudioContext(2, 48000, 48000).decodeAudioData(des(AUDIO).buffer); })(); oye.catch(() => { });
  const prep = refresco().then(() => pausa(0)).then(prepara).then(() => { lista = !gl.isContextLost(); }); prep.catch(() => { });
  $('empezar').onclick = async () => {
    $('empezar').disabled = true; avisa(avance); ac = abreAudio(); const abre = ac.resume();
    try { await prep; } catch (e) { if ($('aviso').hidden) falla('No se ha podido preparar: ' + e.message); return; }
    if (!lista) return; try { await oye; await abre; } catch { falla('No se ha podido abrir el audio en este navegador.'); }
    $('portada').classList.add('fuera'); $('mandos').hidden = false; tSim = -1; salto = true; vuelta = 0; L.limpio = true; toca(0); despierta(); $('empezar').blur(); requestAnimationFrame(ms => { antes = prev = ms; cuadro(ms); });
  };
  const alterna = () => { if (suena) para(); else if (pos >= MAPA.dur - .05) { pos = 0; ve(0); toca(0); } else toca(pos); despierta(); };
  $('pausa').onclick = alterna; cv.onclick = () => { if (!$('mandos').hidden && !cinta) alterna(); };
  $('capitulo').onchange = () => { ve(ESC[$('capitulo').selectedIndex].t); $('capitulo').blur(); despierta(); };
  // guardar archivos funciona con la página abierta desde el disco o en una web propia, no dentro de Claude
  let suelta = false; try { suelta = window.top === window && !/claude/i.test(location.hostname); } catch { }
  if (suelta && window.MediaRecorder && cv.captureStream) { $('grabar').hidden = false; $('grabar').onclick = graba; }
  $('barra').oninput = e => ve(e.target.value * MAPA.dur);
  if (document.fullscreenEnabled) $('grande').onclick = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => { }); else $('grande').hidden = true;
  addEventListener('keydown', e => {
    if ($('mandos').hidden || e.target.tagName === 'SELECT' || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code === 'Space' && e.target.tagName !== 'BUTTON') { e.preventDefault(); alterna(); }
    if (e.key === 'f') $('grande').click();
    if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && e.target !== $('barra')) ve(reloj() + (e.key === 'ArrowLeft' ? -5 : 5));
    if (e.key === '+' || e.key === '-') { tope = ESCALERA.length - 1; caidas = 0; ponPeldano(peldano + (e.key === '+' ? 1 : -1)); redibuja = true; espera_ = 6; }
    if (e.key === 'i') { $('datos').hidden = !$('datos').hidden; $('datos').textContent = 'Midiendo…'; }
  });
  for (const e of ['pointermove', 'pointerdown', 'keydown']) addEventListener(e, despierta);
  cv.addEventListener('webglcontextlost', () => {
    para(); const menos = { alta: 'media', media: 'baja' }[CAL]; if (menos) recuerda('calidad3', menos);
    $('portada').hidden = true; $('mandos').hidden = true; $('aviso').hidden = false; $('video').hidden = !$('video').hasAttribute('href');
    $('aviso').textContent = `La tarjeta gráfica ha cortado el dibujo (${etapa}, calidad ${CAL}). ` + (menos ? `Espera dos minutos y recarga la página: probará con calidad ${menos}.` : 'Recarga la página o prueba con otro navegador.');
  });
}
