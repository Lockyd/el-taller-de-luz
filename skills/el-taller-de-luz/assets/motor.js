// Motor de partículas de «El Taller de Luz». WebGL2, sin librerías.
// Lee MAPA (analizar.py), HISTORIA (historia.js) y FIGURAS (figuras.js).
const Q = new URLSearchParams(location.search), PRUEBA = Q.has('prueba');
const $ = id => document.getElementById(id), cv = $('lienzo');
const gl = cv.getContext('webgl2', { antialias: false, alpha: false, preserveDrawingBuffer: PRUEBA, powerPreference: 'high-performance' });
const falla = m => { $('aviso').textContent = m; $('aviso').hidden = false; $('portada').hidden = true; const v = $('video'); v.hidden = !v.hasAttribute('href'); throw new Error(m); };
let negado = ''; if (!gl) { const c = document.createElement('canvas'); c.addEventListener('webglcontextcreationerror', e => negado = e.statusMessage || ''); c.getContext('webgl2'); }
if (/blocked/i.test(negado)) falla('Chrome ha pausado los gráficos de esta página tras un fallo. Espera dos minutos y recarga.');
if (!gl || !gl.getExtension('EXT_color_buffer_float')) falla('Este navegador no puede dibujar las partículas (hace falta WebGL2). Prueba con Chrome, Edge o Firefox en un ordenador.');

// ---------- la canción ----------
const des = b => Uint8Array.from(atob(b), c => c.charCodeAt(0));
const CAN = Object.fromEntries(Object.entries(MAPA.canales).map(([k, v]) => [k, des(v)]));
const canal = (k, t) => { const a = CAN[k], f = Math.max(0, Math.min(a.length - 1.001, t * MAPA.fps)), i = f | 0; return (a[i] + ((a[i + 1] ?? a[i]) - a[i]) * (f - i)) / 255; };
const hastaAhora = (ev, t) => { let a = 0, b = ev.length; while (a < b) { const m = (a + b) >> 1; ev[m][0] <= t ? a = m + 1 : b = m; } return a; };
// Un golpe sube en los 60 ms anteriores y llega arriba en su instante exacto (se conoce de antemano), y luego se apaga.
// Si apareciera de una imagen a la siguiente, cada bombo se vería como un tirón.
const golpe = (k, t, caida) => {
  const ev = MAPA.golpes[k], i = hastaAhora(ev, t); let s = 0;
  for (let j = Math.max(0, i - 4); j < i; j++) s += Math.min(1, ev[j][1]) * Math.exp(-(t - ev[j][0]) / caida);
  if (i < ev.length && ev[i][0] - t < .06) { const x = 1 - (ev[i][0] - t) / .06; s += Math.min(1, ev[i][1]) * x * x * (3 - 2 * x); }
  return Math.min(1.3, s);
};
const melodia = t => .55 * canal('melodia', t) + .45 * golpe('melodia', t, .22);
// Por dónde va la luz de la melodía. Se suma una vez para toda la canción: así, en un segundo dado siempre está en el mismo sitio,
// se llegue tocando, saltando o grabando a otra velocidad.
const CAMINO = new Float64Array(MAPA.n + 1); for (let i = 1; i <= MAPA.n; i++) CAMINO[i] = CAMINO[i - 1] + (.10 + .5 * melodia((i - .5) / MAPA.fps)) / MAPA.fps;
const luzEn = t => { const f = Math.max(0, Math.min(MAPA.n - .001, t * MAPA.fps)), i = f | 0; return (CAMINO[i] + (CAMINO[i + 1] - CAMINO[i]) * (f - i)) % 1; };

// ---------- la historia ----------
const mez = (a, b, k) => a.map((x, i) => x + (b[i] - x) * k), sua = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
// Casi todo lo que lleva un número admite también una lista [[segundo, valor], ...], que pasa suave de uno a otro, o una función del segundo.
const val = (v, t, normal) => {
  if (v === undefined) return normal; if (typeof v === 'function') return v(t); if (!Array.isArray(v) || !Array.isArray(v[0])) return v;
  if (t <= v[0][0]) return v[0][1];
  for (let i = 1; i < v.length; i++) if (t < v[i][0]) { const [a, x] = v[i - 1], [b, y] = v[i], k = sua((t - a) / (b - a)); return Array.isArray(x) ? mez(x, y, k) : x + (y - x) * k; }
  return v[v.length - 1][1];
};
const hex = h => [1, 3, 5].map(i => Math.pow(parseInt(h.slice(i, i + 2), 16) / 255, 2.2));
const BASE = { entrada: 3, orden: 'azar', agarre: 1, flujo: .25, golpe: 1, brillo: 1, giro: 0, estela: .025, vida: .28, deriva: 1, luzSala: 1 };
const ORDEN = { azar: 0, trazo: 1, subiendo: 2, centro: 3, funde: 4, gira: 5 };
const OJO = { x: 0, y: -.02, z: 3.4, alza: .12, orbita: 0 };
{ // se repasa entera antes de empezar: un fallo aquí se entiende mejor que una pantalla negra
  const color = h => /^#[0-9a-f]{6}$/i.test(h), num = esNumero;
  const de = [...Object.keys(BASE), 't', 'figura', 'nombre', 'colores', 'fondo', 'mueve', 'camara', 'onda', 'pareados'], ojos = Object.keys(OJO).flatMap(k => [k, k + '2']);
  if (!HISTORIA.escenas?.length) falla('La historia no tiene escenas.');
  HISTORIA.escenas.forEach((e, i, a) => {
    const mal = m => falla(`Escena ${i + 1}${e.nombre ? ' («' + e.nombre + '»)' : ''}: ${m}`);
    if (!Number.isFinite(e.t) || (i ? e.t <= a[i - 1].t : e.t !== 0) || e.t >= MAPA.dur) mal(i ? 'su t tiene que ser mayor que el de la anterior y menor que la duración.' : 'la primera empieza en t: 0.');
    for (const k in e) if (!de.includes(k)) mal(`no existe el campo «${k}».`);
    if (typeof e.figura !== 'function' && !(typeof e.figura === 'string' && Object.hasOwn(FIGURAS, e.figura))) mal(`no existe la figura «${e.figura}».`);
    if (!Array.isArray(e.colores) || e.colores.length !== 3 || !e.colores.every(color) || (e.fondo && !color(e.fondo))) mal('colores son tres (cuerpo, voz y chispa) y se escriben #rrggbb, igual que fondo.');
    if (e.orden && !(e.orden in ORDEN)) mal(`no existe el orden «${e.orden}». Hay: ${Object.keys(ORDEN).join(', ')}.`);
    if (e.mueve && !(e.mueve in MOVER)) mal(`no existe el movimiento «${e.mueve}».`);
    if (ORDEN[e.orden] > 3 && !e.pareados) mal(`orden: '${e.orden}' necesita pareados: true y una figura hecha con los mismos puntos que la anterior.`);
    if (e.pareados && !i) mal('la primera no puede ir pareada con otra.');
    if (e.onda && e.onda !== true && (Object.keys(e.onda).some(k => !['en', 'color', 'fuerza', 't'].includes(k)) || (e.onda.en && !esSitio(e.onda.en)) || (e.onda.color && !color(e.onda.color)))) mal('onda es true o { en: [x, y, z], color: "#rrggbb", fuerza, t }.');
    for (const k in BASE) if (k !== 'orden' && e[k] !== undefined && !num(e[k])) mal(`${k} tiene que ser un número, una lista [[segundo, valor], …] en orden o una función.`);
    for (const k in e.camara || {}) if (!ojos.includes(k) || !num(e.camara[k])) mal(`camara.${k} no vale. Tiene: ${Object.keys(OJO).join(', ')}, y lo mismo con un 2 detrás.`);
  });
  for (const k in HISTORIA.sala || {}) if (k === 'niebla' ? !num(HISTORIA.sala[k]) : !['pared', 'suelo', 'oro'].includes(k) || !color(HISTORIA.sala[k])) falla(`sala.${k} no vale.`);
}
const ESC = HISTORIA.escenas.map((e, i, a) => { const hasta = a[i + 1] ? a[i + 1].t : MAPA.dur; return { ...BASE, ...e, hasta, nombre: e.nombre || (typeof e.figura === 'string' ? e.figura : 'escena ' + (i + 1)), entrada: i ? Math.max(.05, Math.min(e.entrada ?? BASE.entrada, (hasta - e.t) * .65)) : .01, camara: { ...OJO, ...e.camara }, col: e.colores.map(hex), fon: hex(e.fondo || '#05060a') }; });
const escenaEn = t => { let i = 0; while (i + 1 < ESC.length && ESC[i + 1].t <= t) i++; return i; };
// Ondas de luz que nacen en un punto y barren la sala entera
const ONDAS = ESC.filter(e => e.onda).map(e => { const o = { t: e.t, en: [0, -.9, 0], color: '#ffc76b', fuerza: 1, ...(e.onda === true ? {} : e.onda) }; return { ...o, c: hex(o.color) }; });

// ---------- calidad ----------
const GPU = (() => { const e = gl.getExtension('WEBGL_debug_renderer_info'); return String(gl.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : gl.RENDERER)); })();
const recuerda = (k, v) => { try { return v === undefined ? sessionStorage.getItem(k) : sessionStorage.setItem(k, v); } catch { return null; } };
// alta: gráficas dedicadas potentes; media: el resto de ordenadores; baja: móviles. Se puede forzar con ?calidad=
const CAL = Q.get('calidad') || recuerda('calidad3') || (matchMedia('(pointer:coarse)').matches ? 'baja' : /RTX|RX (6[6-9]|7|9)\d|Apple M\d (Pro|Max|Ultra)|Arc.*[AB]\d{3}/i.test(GPU) ? 'alta' : 'media');
const NIVEL = { alta: { mapa: 64, sombras: 1, dpr: 2, pasos: 14 }, media: { mapa: 40, sombras: 1, dpr: 1.5, pasos: 10 }, baja: { mapa: 32, sombras: 0, dpr: 1.5, pasos: 7 } }[CAL] || falla('Calidad: alta, media o baja.');
// Una sola escalera de calidad, de menos a más: [partículas, parte de la resolución con que se calcula la sala, millones de píxeles].
// Al preparar se sube mientras la gráfica vaya holgada; tocando, se baja o se sube un peldaño según cómo vaya.
const FIJO = Math.min(4194304, +Q.get('n') || HISTORIA.particulas || 0), SW = 2048;
const ESCALERA = (FIJO ? [[FIJO, +Q.get('sala') || 1, 99]] : {
  alta: [[131072, .5, 1.3], [262144, .6, 2.1], [524288, .7, 2.8], [1048576, .7, 3.7], [2097152, .75, 3.7], [2097152, .75, 5.5], [2097152, .8, 8.3], [4194304, .8, 8.3]],
  media: [[32768, .5, .5], [65536, .5, .9], [65536, .55, 1.4], [131072, .6, 2.1], [262144, .65, 2.1], [524288, .7, 2.1], [1048576, .75, 2.8]],
  baja: [[32768, .5, .4], [32768, .55, .7], [65536, .6, 1], [131072, .65, 1.4]] }[CAL]).map(([n, sala, pix]) => ({ n: Math.max(1, Math.round(n / SW)) * SW, sala, pix: pix * 1e6 }));
let peldano = 0, N = ESCALERA[0].n, previas = 0;
const ponPeldano = k => { peldano = Math.max(0, Math.min(ESCALERA.length - 1, k)); N = ESCALERA[peldano].n; previas = Math.min(previas, N); };                  // las que se añaden nacen en su sitio; las demás ni se enteran
// las figuras tienen hasta 262.144 puntos; si hay más partículas, varias comparten punto con un pequeño desvío
const MAX = Math.max(...ESCALERA.map(p => p.n)), NF = Math.min(262144, MAX), LADO = [512, NF / 512];

// ---------- WebGL ----------
const VS = `#version 300 es
void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0.,1.);}`;
// Los programas se mandan preparar todos a la vez y se recogen después (enlaza): de uno en uno, en Windows se tarda varias veces más.
const PROG = [], paralelo = gl.getExtension('KHR_parallel_shader_compile'), pausa = ms => new Promise(r => setTimeout(r, ms));
const programa = (v, f) => {
  const P = { p: gl.createProgram(), s: [], u: null };
  for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); gl.attachShader(P.p, o); P.s.push(o); }
  gl.linkProgram(P.p); PROG.push(P); return P;
};
async function enlaza(avisa = () => { }) {
  for (const [i, { p, s }] of PROG.entries()) {
    avisa(i / PROG.length);
    while (paralelo && !gl.isContextLost() && !gl.getProgramParameter(p, paralelo.COMPLETION_STATUS_KHR)) await pausa(5);
    if (gl.isContextLost()) return;
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) falla('Shader ' + i + ': ' + (s.map(o => gl.getShaderInfoLog(o)).find(Boolean) || gl.getProgramInfoLog(p)));
    const u = PROG[i].u = {}; for (let j = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); j < n; j++) { const a = gl.getActiveUniform(p, j); u[a.name.replace('[0]', '')] = [gl.getUniformLocation(p, a.name), a.type]; }
    if (!paralelo) await pausa(0);
  }
}
const pon = (P, o) => {
  o = { ...o, uSeis: 6, uTotal: 768, uNF: NF }; let ud = 0; gl.useProgram(P.p);
  for (const k in o) {
    const h = P.u[k], v = o[k]; if (!h) continue; const [l, t] = h;
    if (t === gl.SAMPLER_2D) { gl.activeTexture(gl.TEXTURE0 + ud); gl.bindTexture(gl.TEXTURE_2D, v); gl.uniform1i(l, ud++); }
    else if (t === gl.INT) gl.uniform1i(l, v); else if (t === gl.FLOAT) gl.uniform1f(l, v);
    else if (t === gl.FLOAT_VEC2) gl.uniform2fv(l, v); else if (t === gl.FLOAT_VEC3) gl.uniform3fv(l, v); else gl.uniform4fv(l, v);
  }
};
const textura = (w, h, int, tipo, filtro, d = null) => {
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, int, w, h, 0, gl.RGBA, tipo, d);
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, filtro], [gl.TEXTURE_MAG_FILTER, filtro], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  return t;
};
const lienzoGL = (w, h, t) => {
  const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f);
  t.forEach((x, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, x, 0));
  gl.drawBuffers(t.map((_, i) => gl.COLOR_ATTACHMENT0 + i)); return { f, t, w, h };
};
const medio = (w, h, n = 1, filtro = gl.LINEAR) => lienzoGL(w, h, Array.from({ length: n }, () => textura(w, h, gl.RGBA16F, gl.HALF_FLOAT, filtro)));
// OJO: uSeis y uTotal son siempre 6 y 768. Van como datos y no como constantes a propósito: en Windows (Direct3D) un bucle
// de tamaño conocido se desenrolla entero al traducirlo, tarda muchos segundos y Chrome corta la gráfica.
// Y dentro de vec2, vec3 y vec4, los números siempre con punto: con enteros, en Windows no compila.
const COMUN = `precision highp float;precision highp int;precision highp sampler2D;uniform int uSeis,uTotal,uNF;
float az(uint n){n=(n<<13U)^n;n=n*(n*n*15731U+789221U)+1376312589U;return float(n&0x7fffffffU)/2147483647.;}
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
const vec3 R0=vec3(-3.6,-1.1,-3.8),R1=vec3(3.6,2.9,5.);const float RC=.21,VOnda=1.9;             // la sala, el radio de sus columnas y lo que corre una onda de luz
vec2 col(int i){return vec2(i<3?-2.65:2.65,-2.5+2.2*float(i%3));}`;

// ---------- 1. las partículas: dónde están y cómo se ven ----------
// Todo se calcula aquí una vez por partícula (sitio, velocidad, color y tamaño); al dibujarlas solo hay que leerlo.
const SIM = programa(VS, `#version 300 es
${COMUN}
uniform sampler2D uP,uV,uAp,uAm,uBp,uBm,uPie,uPal;
uniform float uT,uDt,uG,uGk,uMel,uEn,uAgarre,uFlujo,uEntrada,uSalto,uVida,uGl,uAg,uAgId,uTono,uBrillo,uOla;
uniform vec4 uTa,uTb,uLim;       // de cada escena: segundos en ella, parte ya pasada (0-1) y giro. uLim: de la figura que llega, su base, 1/alto y 1/radio
uniform int uOrden,uPrevias;uniform vec4 uOn[6],uOnda,uOndaC;uniform vec3 uCa[3],uCb[3];
layout(location=0) out vec4 oP;layout(location=1) out vec4 oV;layout(location=2) out vec4 oK;
// cada figura trae, punto a punto, cómo se mueve (m.x) y alrededor de qué centro (m.yzw)
vec3 mueve(vec4 p,vec4 m,vec4 e,float s,float s2){
  vec3 c=m.yzw,q=p.xyz-c;int k=int(m.x),id=int(p.w);float u=fract(p.w);
  if(k==1){float po=1.-smoothstep(.76,.98,e.y);q.x+=.10*sin(uT*2.3+q.y*3.)*(q.y+.6)*(q.y+.6)*po;q.xy=rot((sin(e.x*1.25)*.5+.35)*po)*q.xy;q.xz=rot(sin(e.x*.8+.5)*.75*po)*q.xz;  // cae como una pluma y al final se posa
    c+=vec3(sin(e.x*1.25)*.46*po,mix(.62,.26,smoothstep(0.,.44,e.y))-.22*smoothstep(.72,.99,e.y),0.);}
  else if(k==2){float h=.040*sin(p.x*3.+uT*1.7)+.034*sin(p.z*4.3-uT*1.5+p.x*1.7);                 // agua: cada golpe grave es una onda
    for(int i=0;i<uSeis;i++){float ed=max(uT-uOn[i].x,0.),r=length(p.xz-uOn[i].yz),fr=ed*1.5,gq=(r-fr)*4.5;
      h+=uOn[i].w*.19*sin((r-fr)*15.)*exp(-gq*gq)*exp(-ed*.75)*step(uOn[i].x,uT);}
    q.y+=h;}
  else if(k==3){q*=1.+.16*uGk;}                                                                   // late
  else if(k==4){q*=.80+.46*sqrt(uEn)+.035*sin(uT*1.6);}                                           // respira con el volumen
  else if(k==5){float f=u*6.283,al=abs(q.x);q.y+=al*(.25+1.05*sin(uT*(8.5+2.*sin(f*31.))+f*40.));float gi=uT*.42;                      // cada pájaro aletea (c es su cuerpo) y la bandada gira entera
    c+=vec3(sin(uT*.75+f*3.),.45*sin(uT*1.05+f*5.),cos(uT*.62+f*2.))*.40;q.xz=rot(gi)*q.xz;c.xz=rot(gi)*c.xz;}
  else if(k==6){float v=.45+.75*s2;q.y=mod(q.y+1.1-uT*v*1.6,4.)-1.1;q.x+=.09*sin(uT*.8+s*30.);}   // llueve
  else if(k==7){q.xz=rot(e.x*.75/(1.2+length(q.xz)))*q.xz;}                                       // galaxia
  else if(k==8){float a=e.x*.8;q.y=mod(q.y+1.1+uT*(.22+.40*s2),3.4)-1.1;q.xz=rot(a)*q.xz;}        // sube en espiral
  else if(k==9){float h=clamp(q.y+.5,0.,1.6);q.x+=h*h*(.13*sin(uT*2.1-q.y*3.4)+.07*sin(uT*5.3-q.y*8.));q.y*=1.+.10*uGk;}               // llama
  q.xz=rot(e.z*e.x)*q.xz;q+=c;
  if(id>0){vec4 A=texelFetch(uPie,ivec2(0,id),0),B=texelFetch(uPie,ivec2(1,id),0),C=texelFetch(uPie,ivec2(2,id),0);                    // lo suyo de cada pieza: escala, giros y sitio, alrededor de su centro
    q=(q-C.yzw)*A.z;q.xz=rot(A.w)*q.xz;q.xy=rot(B.w)*q.xy;q+=C.yzw+B.xyz;}
  return q;}
vec3 corriente(vec3 p,float t){p*=1.7;return vec3(sin(p.y*1.3+t)+cos(p.z*2.1-t*.7),sin(p.z*1.1-t*.8)+cos(p.x*1.9+t*.5),sin(p.x*1.4+t*.6)+cos(p.y*2.3-t))*.5;}
// color (rgb) y luz (a) de un punto: los de su pieza o, si no es de ninguna, los de la escena según su papel (cuerpo, voz o chispa)
vec4 tono(vec4 p,vec3 c0,vec3 c1,vec3 c2,float s,float s2,float s3){
  int id=int(p.w);vec3 c=s<.62?mix(c0,c1,.18*s2):s<.86?mix(c1,c1.gbr,.22*uTono):c2;
  if(id==0)return vec4(c,1.);
  vec4 A=texelFetch(uPie,ivec2(0,id),0);float x=mix(fract(p.w),s2,A.y)*.984375+.0078125,f=texelFetch(uPie,ivec2(2,id),0).x;
  vec3 q=textureLod(uPal,vec2(x,(float(id)*2.+.5)/256.),0.).rgb;if(f>0.)q=mix(q,textureLod(uPal,vec2(x,(float(id)*2.+1.5)/256.),0.).rgb,f);
  return vec4(s<.86?q:mix(q,c2,.5*step(.90,s3)),A.x);}
void main(){
  ivec2 ij=ivec2(gl_FragCoord.xy);int v0=ij.x+ij.y*2048;uint id=uint(v0);float s=az(id),s2=az(id+7919U);
  ivec2 fj=ivec2((v0%uNF)%512,(v0%uNF)/512);vec4 Bp=texelFetch(uBp,fj,0),Bm=texelFetch(uBm,fj,0),Ap=Bp,Am=Bm;
  bool cambia=uTb.x<uEntrada;if(cambia){Ap=texelFetch(uAp,fj,0);Am=texelFetch(uAm,fj,0);}         // la figura que se va solo cuesta mientras se está yendo
  if(v0>=uNF){vec3 z=vec3(az(id+11U),az(id+23U),az(id+37U))-.5;float wa=fract(Am.x),wb=fract(Bm.x);                                      // las que comparten punto se reparten a su alrededor: poco donde la figura es densa, más donde es suelta
    Ap.xyz+=z*vec3(1.,int(Am.x)==2?.1:1.,1.)*(.014+.10*wa*wa*wa);Bp.xyz+=z*vec3(1.,int(Bm.x)==2?.1:1.,1.)*(.014+.10*wb*wb*wb);}
  float turno=uOrden==0?s:uOrden==1?fract(Bp.w):uOrden==2?clamp((Bp.y-uLim.x)*uLim.y,0.,1.):clamp(length(Bp.xyz)*uLim.z,0.,1.);
  if(uOrden>0)turno=clamp(turno+(s2-.5)*.22,0.,1.);                                               // un poco de azar en la salida: la figura se deshace como polvo y no por bloques
  float ido=cambia?smoothstep(0.,.18,uTb.x/uEntrada-turno*.82):1.;
  vec3 b=mueve(Bp,Bm,uTb,s,s2),a=b;if(cambia)a=mueve(Ap,Am,uTa,s,s2);
  bool libre=s>.984;                                                                              // unas pocas no pertenecen a la figura: recorren la sala
  if(libre){float h1=az(id+31U),h2=az(id+577U),h3=az(id+9001U);vec3 z=vec3(h1,h2*h2,h3)*vec3(6.6,3.6,7.6)+vec3(-3.3,-1.,-3.6);
    b=z+vec3(sin(uT*(.11+.1*h2)+h3*40.),.45*sin(uT*(.13+.1*h1)+h1*50.),cos(uT*(.12+.1*h3)+h2*60.))*.8;a=b;}
  a=clamp(a,R0+.02,R1-.02);b=clamp(b,R0+.02,R1-.02);vec3 T=ido<.5?a:b;
  if(uOrden>3&&cambia&&!libre){ido=smoothstep(0.,uEntrada,uTb.x);                                 // punto con punto: una figura se vuelve la otra sin romperse (y, si gira, dando media vuelta)
    if(uOrden==4)T=mix(a,b,ido);else{T=mix(a,b*vec3(-1.,-1.,1.),ido);T.xy=rot(3.14159265*ido)*T.xy;}}
  bool ala=int(Bm.x)==5;
  if(!libre)T+=corriente(T*1.9+7.,uT*1.5)*(.004+uFlujo*(.085+.16*uMel))*(ala?.2:1.);              // vecinas juntas, como agua: la forma se mantiene pero fluye por dentro
  float hv=az(id+15013U),tv=1.3+1.9*s2,fa=fract(uT/tv+hv*37.);bool viva=hv<uVida&&!libre;vec3 q=T,v=vec3(0.);
  if(uSalto<.5&&v0<uPrevias){
    vec3 p=texelFetch(uP,ij,0).xyz;v=texelFetch(uV,ij,0).xyz;vec3 d=T-p;float ld=length(d),firme=ala&&ld<.5?1.:0.,k=uAgarre*(24.+30.*s2)*(1.+7.*firme);                 // las alas necesitan seguir muy de cerca su aleteo
    vec3 ac=d*k-v*(8.2*sqrt(uAgarre)*(1.+1.9*firme))+corriente(p,uT*.9+s*.6)*(uFlujo*3.+smoothstep(.15,.9,ld)*6.5);
    if(s<.62)ac+=normalize(p+1e-4)*uG*(2.5+44.*pow(fract(s2*7.+s*13.),3.));                       // graves: empujan la masa
    else if(s<.86)ac.y+=sin(fract(Bp.w)*18.-uT*7.)*uMel*4.5;                                      // melodía: ondea
    if(viva)ac=corriente(p*1.35+3.,uT*.7)*3.4+vec3(0.,.35,0.)+normalize(p+1e-4)*(.25+uG*7.*s2)-v*1.25;   // sueltas: solo las lleva el aire
    if(uOndaC.a>0.){vec3 w=p-uOnda.xyz;float r=length(w),x=r-uOnda.w*VOnda;ac+=w/max(r,.05)*exp(-x*x*30.)*uOndaC.a*9.;}
    v+=ac*uDt;float l=length(v);v*=min(1.,5.5/max(l,1e-4));q=p+v*uDt;
    if(length(q-T)>7.)q=T;                                                                        // las que dan la vuelta (lluvia) reaparecen
    if(viva&&fa<fract((uT-uDt)/tv+hv*37.)){q=T;v=corriente(T*3.,uT)*.25;}                         // renacen en la figura
    int kb=int(Bm.x);if((kb==6||kb==8)&&abs(d.y)>1.8&&length(d.xz)<.8)q=T,v=vec3(0.);
    if(q.y<R0.y+.012){q.y=R0.y+.012;v.y=abs(v.y)*.45;}                                            // rebotan en el suelo
    if(abs(q.x)>R1.x-.02){q.x=sign(q.x)*(R1.x-.02);v.x*=-.4;}if(q.z<R0.z+.02){q.z=R0.z+.02;v.z*=-.4;}}
  // cómo se ve
  float s3=az(id+104729U+uint(uAgId)*131U),g=step(.90,s3),gr=.7+.7*s2,u=fract(ido<.5?Ap.w:Bp.w),bs,bl,w;
  vec4 K=tono(Bp,uCb[0],uCb[1],uCb[2],s,s2,s3);w=fract(Bm.x);vec3 cv=mix(uCa[1],uCb[1],ido);
  if(cambia){K=mix(tono(Ap,uCa[0],uCa[1],uCa[2],s,s2,s3),K,ido);                                  // cada una cambia de color cuando le toca salir
    // y de luz según se va separando de las demás (la de cada figura depende de lo apretada que esté): si cambiara al salir, una figura pequeña se quemaría en blanco al deshacerse
    float D=length(b-a),f=uOrden>3?ido:ido*mix(1.,clamp(1.-length(q-b)/max(D,.01),0.,1.),smoothstep(.05,.4,D));
    f=max(f,ido*smoothstep(.86,1.,uTb.x/uEntrada));w=mix(sqrt(fract(Am.x)),sqrt(w),f);w*=w;}
  float o=fract(u-uOla);o=min(o,1.-o);float cresta=exp(-o*o*160.);
  if(s<.62)bs=bl=.55+.9*uGl+.35*uEn;                                                              // cuerpo
  else if(s<.86){bs=bl=.45+.7*uMel+3.4*uMel*cresta;gr*=1.1;K.rgb=mix(K.rgb,cv,min(1.,uMel*1.3)*cresta*.75);}                            // voz: una luz recorre la figura
  else{bs=.30+g*uAg*7.;bl=.30+g*uAg*1.8;gr*=1.+g*uAg*1.2;}                                        // chispa: destellos sueltos
  if(libre){K=vec4(mix(cv,mix(uCa[0],uCb[0],ido),s2),1.);w=.5;bs=bl=.10+.35*pow(s3,3.)+.4*uEn*s2+step(.95,s3)*uAg*5.;gr*=1.1;}
  if(viva){w=mix(w,max(w,.22),fa)*min(1.,fa*9.)*pow(1.-fa,1.3)*1.7;gr*=1.-.35*fa;}                // nacen, viajan y se apagan
  if(uOndaC.a>0.){float x=length(q-uOnda.xyz)-uOnda.w*VOnda,r=exp(-x*x*90.)*uOndaC.a;K.rgb=mix(K.rgb,uOndaC.rgb,min(1.,r));bs*=1.+4.*r;bl*=1.+4.*r;}
  float lz=uBrillo*(1.+1.2*min(1.,length(v)*.25));
  oP=vec4(q,ido);oV=vec4(v,min(400.,bl*pow(max(w,1e-5),.42)*.95/max(bs*w,1e-5)));                 // lo compacto deslumbra menos a la cámara, pero alumbra la sala igual: eso va en oV.a
  oK=vec4(K.rgb*(K.a*bs*w*lz),gr);}`);

const CAM = `uniform vec3 uOjo,uDer,uArr,uAde;uniform vec2 uRes;uniform float uFoco;`;
// Un triángulo por partícula. (gl.POINTS sería más corto, pero en Windows cada punto da un rodeo por otra etapa de la gráfica.)
const PUN = programa(`#version 300 es
${COMUN}
${CAM}
uniform sampler2D uP,uV,uK,uSala;uniform float uN,uEspejo,uFino,uEnf,uGorda,uGrano,uDestaca,uObt;uniform int uPaso;out vec3 vC;out vec2 vQ;flat out float vZ;
void main(){
  int v=gl_VertexID/3,e=gl_VertexID%3,id=v*uPaso;ivec2 ij=ivec2(id%2048,id/2048);gl_Position=vec4(9.,9.,9.,1.);vC=vec3(0.);vQ=vec2(0.);vZ=0.;
  vec4 K=texelFetch(uK,ij,0);vec3 p=texelFetch(uP,ij,0).xyz;if(uEspejo>.5)p.y=2.*R0.y-p.y;vec3 q=p-uOjo;float z=dot(q,uAde);if(z<.15)return;
  vec2 c=vec2(dot(q,uDer)*uRes.y/uRes.x,dot(q,uArr))*uFoco/z;if(max(abs(c.x),abs(c.y))>1.1)return;                                      // fuera de la vista
  float px=uRes.y*.0082*uFoco/z,coc=uRes.y*.0055*abs(z-uEnf)/z*(.35+uEspejo*.9);                  // lo que está fuera de foco se abre
  bool grano=id<65536;vec3 l=K.rgb*uN;if(grano)l*=uDestaca;                                       // unas pocas se ven siempre una a una; el resto, cuantas más haya, más finas
  float t=max(px*(grano?max(uGrano,uFino):uFino)*K.a,1.),d=min(sqrt(t*t+coc*coc)+1.,uRes.y*.05);
  float k=min(1.,uGorda*uGorda/(d*d));if(az(uint(v)+4441U)>k)return;                              // las muy grandes son lo más caro: se dibuja una parte, más brillante
  // como en una foto con el obturador abierto: la que corre deja un trazo desde donde estaba hasta donde está, y el movimiento se ve seguido en vez de a saltos
  vec3 w=texelFetch(uV,ij,0).xyz*uObt;if(uEspejo>.5)w.y=-w.y;vec3 q0=q-w;vec2 c0=vec2(dot(q0,uDer)*uRes.y/uRes.x,dot(q0,uArr))*uFoco/max(dot(q0,uAde),.15),m=(c-c0)*uRes;float ml=length(m),lar=min(ml*.5,uRes.y*.06),an=max(min(d,1.5),d*(1.-.42*lar/(lar+d)));
  l*=(px*px)/(an*(d+lar)*k)*smoothstep(.3,1.1,z);if(max(l.r,max(l.g,l.b))<.0004)return;            // las que rozan la cámara no deslumbran
  if(uEspejo<.5){if(d>7.)vZ=z;else if(z>texelFetch(uSala,ivec2(clamp(c*.5+.5,0.,.9999)*uRes),0).a+.06)return;}                          // ¿la tapa una columna? A las pequeñas basta mirarlo una vez
  vC=l;vQ=e==0?vec2(0.,2.):e==1?vec2(-1.7321,-1.):vec2(1.7321,-1.);vec2 y=ml>.01?m/ml:vec2(0.,1.);gl_Position=vec4(c-y*lar/uRes+(y*vQ.y*(d+lar)+vec2(y.y,-y.x)*vQ.x*an)/uRes,0.,1.);}`, `#version 300 es
precision highp float;in vec3 vC;in vec2 vQ;flat in float vZ;uniform sampler2D uSala;out vec4 o;
void main(){float r=dot(vQ,vQ);if(r>1.)discard;if(vZ>0.&&vZ>texelFetch(uSala,ivec2(gl_FragCoord.xy),0).a+.06)discard;o=vec4(vC*(1.-r)*(1.-r)*3.,1.);}`);

// ---------- 2. la luz: la que llega a la piedra y la que se queda en el aire ----------
// Cada partícula deja su luz en el foco más cercano de 768 repartidos por la sala (color, y posición media)
const FOC = programa(`#version 300 es
${COMUN}
uniform sampler2D uP,uV,uK;uniform int uPaso;uniform float uN;flat out vec3 vC,vP;
void main(){int v=gl_VertexID*uPaso;ivec2 ij=ivec2(v%2048,v/2048);vP=texelFetch(uP,ij,0).xyz;vC=texelFetch(uK,ij,0).rgb*(texelFetch(uV,ij,0).a*uN);
  vec3 g=vec3(12.,8.,8.),k=clamp(floor((vP-R0)/(R1-R0)*g),vec3(0.),g-1.);gl_Position=vec4((vec2(k.x+k.z*12.,k.y)+.5)/vec2(96.,8.)*2.-1.,0.,1.);gl_PointSize=1.;}`, `#version 300 es
precision highp float;flat in vec3 vC,vP;layout(location=0) out vec4 a;layout(location=1) out vec4 b;void main(){float l=dot(vC,vec3(.3,.5,.2))+1e-4;a=vec4(vC,1.);b=vec4(vP*l,l);}`);
// Cuánta luz de cada foco llega a cada trozo de suelo, techo, pared y columna, con la sombra de las columnas
const MAPA_LUZ = programa(VS, `#version 300 es${NIVEL.sombras ? '\n#define SOMBRAS' : ''}
${COMUN}
uniform sampler2D uF0,uF1,uReb;uniform float uLado;layout(location=0) out vec4 oL;layout(location=1) out vec4 oD;
void main(){
  ivec2 ij=ivec2(gl_FragCoord.xy);int L=int(uLado),t=ij.x/L+ij.y/L*4;vec2 u=(vec2(ij%L)+.5-1.)/(uLado-2.);vec3 p,n;
  vec3 q=mix(R0,R1,vec3(u.x,u.y,u.y));
  if(t==0)p=vec3(q.x,R0.y,q.z),n=vec3(0.,1.,0.);else if(t==1)p=vec3(q.x,R1.y,q.z),n=vec3(0.,-1.,0.);
  else if(t==2)p=vec3(q.x,q.y,R0.z),n=vec3(0.,0.,1.);else if(t==3)p=vec3(q.x,q.y,R1.z),n=vec3(0.,0.,-1.);
  else if(t<6){p=vec3(t==4?R0.x:R1.x,q.y,mix(R0.z,R1.z,u.x));n=vec3(t==4?1.:-1.,0.,0.);}
  else{vec2 c=col(t-6);float a=u.x*6.2832;n=vec3(cos(a),0.,sin(a));p=vec3(c.x,q.y,c.y)+n*RC;}
  vec3 E=vec3(0.),D=vec3(0.);float W=1e-5;
  for(int i=0;i<uTotal;i++){ivec2 f=ivec2(i%96,i/96);vec4 a=texelFetch(uF0,f,0);if(a.a>.5){vec4 b=texelFetch(uF1,f,0);
    vec3 l=b.xyz/b.w-p;float d2=dot(l,l),d=sqrt(d2);l/=d;float c=dot(n,l)*.95+.05;if(c>0.){float k=c/(d2+.10)*exp(-d*.30)*1.12,w=dot(a.rgb,vec3(.3,.5,.2))*k;
#ifdef SOMBRAS
      if(w>4e-5){for(int j=0;j<uSeis;j++){vec2 h=col(j)-p.xz,e=l.xz*d;float x=clamp(dot(h,e)/max(dot(e,e),1e-4),0.,1.),r=max(smoothstep(RC*.75,RC*1.2,length(h-e*x)),j==t-6?1.:0.);k*=r;w*=r;}}
#endif
      E+=a.rgb*k;D+=l*w;W+=w;}}}
  oL=vec4(E+texelFetch(uReb,ivec2(0),0).rgb,1.);oD=vec4(D/W,1.);}`);
// un rebote: la sala se ilumina un poco a sí misma
const REB = programa(VS, `#version 300 es
${COMUN}
uniform sampler2D uL;out vec4 o;void main(){vec3 c=vec3(0.);for(int i=0;i<uSeis;i++)c+=textureLod(uL,(vec2(float(i%4),float(i/4))+.5)/vec2(4.,3.),0.).rgb;o=vec4(c*.014,1.);}`);
// La neblina: integral exacta de cada foco a lo largo de la mirada
const AIRE = programa(VS, `#version 300 es
${COMUN}
${CAM}
vec3 mira(vec2 px){vec2 n=(px/uRes*2.-1.)*vec2(uRes.x/uRes.y,1.);return normalize(uAde*uFoco+uDer*n.x+uArr*n.y);}
float choca(vec3 o,vec3 d){vec3 a=(mix(R0,R1,step(0.,d))-o)/d;float T=min(a.x,min(a.y,a.z)),A=dot(d.xz,d.xz);
  for(int i=0;i<uSeis;i++){vec2 c=o.xz-col(i);float b=dot(c,d.xz),h=b*b-A*(dot(c,c)-RC*RC),s=(-b-sqrt(max(h,0.)))/A;if(h>0.&&s>.02&&s<T)T=s;}return T;}
uniform sampler2D uF0,uF1;uniform float uK;out vec4 o;
void main(){vec3 d=mira(gl_FragCoord.xy*uK),s=vec3(0.);float T=choca(uOjo,d);
  for(int i=0;i<uTotal;i++){ivec2 f=ivec2(i%96,i/96);vec4 a=texelFetch(uF0,f,0);if(a.a>.5){vec4 b=texelFetch(uF1,f,0);
    vec3 l=b.xyz/b.w-uOjo;float m=dot(l,d),h=sqrt(max(dot(l,l)-m*m,0.)+.03);s+=a.rgb*(atan((T-m)/h)+atan(m/h))/h;}}
  o=vec4(s,1.);}`);

// ---------- 3. la sala: arcos hundidos en los muros, columnas talladas en espiral, cúpula de casetones, y grietas reparadas con oro por las que corre la voz ----------
const SALA = programa(VS, `#version 300 es
${COMUN}
${CAM}
uniform sampler2D uL,uD,uR0,uR1,uR2;uniform float uLado,uT,uMel,uOla,uAg,uAgId,uFinoS;uniform vec3 uPared,uSuelo,uOro,uVoz;uniform vec4 uOnda,uOndaC;uniform vec2 uJit;uniform int uPasos;out vec4 o;
const vec3 DC=vec3(0.,2.9,-.7);const vec2 DR=vec2(2.35,1.55);                                     // la cúpula: centro, radio y alto
float hs(vec2 p){uvec2 q=uvec2(ivec2(floor(p))+4096);return az(q.x*1973U+q.y*9277U);}
float ru(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hs(i),hs(i+vec2(1.,0.)),f.x),mix(hs(i+vec2(0.,1.)),hs(i+1.),f.x),f.y);}
float fb(vec2 p){return ru(p)*.5+ru(p*2.1+7.)*.27+ru(p*4.3+3.)*.15+ru(p*9.1)*.08;}
vec4 lee(sampler2D s,int t,vec2 u){return textureLod(s,(vec2(float(t%4),float(t/4))+(clamp(u,0.,1.)*(uLado-2.)+1.)/uLado)/vec2(4.,3.),0.);}
vec3 mira(vec2 px){vec2 n=(px/uRes*2.-1.)*vec2(uRes.x/uRes.y,1.);return normalize(uAde*uFoco+uDer*n.x+uArr*n.y);}
// cuánto de un píxel (de ancho fp) tapa una línea de medio ancho h que pasa a distancia d: así una línea más fina que un píxel se atenúa en vez de romperse en escalones
float lineaF(float d,float h,float fp){float w=max(h,fp*.75);return smoothstep(w+fp*.5,w-fp*.5,d)*min(1.,h/w);}
// arco: distancia a su borde (negativa dentro). x va de centro a centro de cada tramo de 2,2
float arco(float x,float y){float b=abs(x),d=y<.98?b-.76:length(vec2(b,y-.98))-.76;return max(d,R0.y+.34-y);}
float tramo(float u){return (fract(u/2.2+.5)-.5)*2.2;}
// columna: fuste acanalado que gira, basa y capitel abierto
float fuste(float y){return smoothstep(.42,.55,y)*smoothstep(.80,1.05,4.-y);}
float colu(vec3 q){float y=q.y-R0.y,h=4.-y,r=length(q.xz),a=atan(q.z,q.x),e=(y-.36)/.045,g=(h-.86)/.04;
  float R=.185+.15*smoothstep(.34,.12,y)+.045*exp(-e*e)+.27*pow(smoothstep(.80,0.,h),2.2)+.035*exp(-g*g);
  return (r-R+.026*fuste(y)*(.5+.5*cos(a*10.+y*3.1)))*.72;}
struct Hit{float T;int t;int z;vec3 p,n;float cob;int cual;};                                     // z: 0 liso, 1 fondo del arco, 2 canto del arco, 3 cúpula
Hit golpea(vec3 o,vec3 d,int sin_,float fino,int pasos){
  Hit H;H.z=0;H.cob=1.;H.cual=-1;vec3 a=(mix(R0,R1,step(0.,d))-o)/d;H.T=min(a.x,min(a.y,a.z));
  if(H.T==a.y){H.t=d.y<0.?0:1;H.n=vec3(0.,d.y<0.?1.:-1.,0.);}else if(H.T==a.z){H.t=d.z<0.?2:3;H.n=vec3(0.,0.,d.z<0.?1.:-1.);}else{H.t=d.x<0.?4:5;H.n=vec3(d.x<0.?1.:-1.,0.,0.);}
  H.p=o+d*H.T;
  if(H.t==1&&length(H.p.xz-DC.xz)<DR.x){                                                          // dentro del círculo del techo se abre la cúpula
    vec3 k=vec3(1./DR.x,1./DR.y,1./DR.x),q=(H.p-DC)*k,v=d*k;float A=dot(v,v),b=dot(q,v),s=(-b+sqrt(max(b*b-A*(dot(q,q)-1.),0.)))/A;
    H.T+=s;H.p+=d*s;H.n=-normalize((H.p-DC)*k*k);H.z=3;}
  else if(H.t>=2&&H.t<=5){                                                                        // los arcos tienen fondo: se sigue la mirada hacia dentro
    vec3 tg=H.t<4?vec3(1.,0.,0.):vec3(0.,0.,1.);float u=dot(H.p,tg)+(H.t<4?0.:.3+1.1),x=tramo(u),d0=arco(x,H.p.y);
    if(d0<0.){float L=.46/max(-dot(d,H.n),.08),ds=L/float(pasos),du=dot(d,tg),s=0.,pd=d0,se=-1.;
      for(int i=0;i<pasos;i++){if(se<0.){float s2=s+ds,dd=arco(x+du*s2,H.p.y+d.y*s2);if(dd>0.)se=mix(s,s2,pd/(pd-dd));s=s2;pd=dd;}}
      if(se<0.){H.T+=L;H.p+=d*L;H.z=1;}
      else{H.T+=se;H.p+=d*se;H.z=2;float X=x+du*se,Y=H.p.y;H.n=Y<R0.y+.36?vec3(0.,1.,0.):Y<.98?-tg*sign(X):-normalize(tg*X+vec3(0.,Y-.98,0.));}}}
  float DA=dot(d.xz,d.xz);
  for(int i=0;i<uSeis;i++){vec2 c=o.xz-col(i);float b=dot(c,d.xz),h=b*b-DA*(dot(c,c)-.2304);
    if(h>0.&&i!=sin_){float rz=sqrt(h),s=max((-b-rz)/DA,.02),s1=min((-b+rz)/DA,H.T);
      if(s<s1){float w=9.,ws=s;bool fin=false;
        for(int k=0;k<pasos*3;k++){if(!fin&&s<s1){float e=colu(vec3(o.x+d.x*s-col(i).x,o.y+d.y*s,o.z+d.z*s-col(i).y)),px=fino*s+.0006;if(e/px<w){w=e/px;ws=s;}if(e<px*.3)fin=true;else s+=max(e,.0025);}}
        if(fin||(fino>0.&&w<1.4)){H.T=ws;H.t=6+i;H.z=0;H.cual=i;H.p=o+d*ws;H.cob=fin?1.:clamp(1.4-w,0.,1.);
          vec3 q=H.p-vec3(col(i).x,0.,col(i).y);vec2 e=vec2(.004,-.004);H.n=normalize(e.xyy*colu(q+e.xyy)+e.yyx*colu(q+e.yyx)+e.yxy*colu(q+e.yxy)+e.xxx*colu(q+e.xxx));}}}}
  return H;}
// grietas: el borde entre las piezas de una rotura, solo en algunas zonas. Devuelve distancia, recorrido (para que la luz viaje) y qué pieza es
vec3 grieta(vec2 a){vec2 q=a*.80+(vec2(ru(a*2.1),ru(a*2.1+31.))-.5)*.42+(vec2(ru(a*8.),ru(a*8.+11.))-.5)*.10+(vec2(ru(a*21.),ru(a*21.+5.))-.5)*.035,i=floor(q),f=q-i;float m=9.,m2=9.;vec2 ca=vec2(0.);
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(float(x),float(y)),c=i+g;float e=length(g+vec2(hs(c),hs(c+57.))-f);if(e<m){m2=m;m=e;ca=c;}else if(e<m2)m2=e;}
  float zona=smoothstep(.34,.50,ru(a*.62+19.));return vec3((m2-m)/.80+(1.-zona)*.4,ru(a*.45+3.)*2.+a.y*.22,hs(ca+91.));}
vec3 pinta(Hit H,vec3 d,out float rug,out vec3 nn){
  vec3 p=H.p,n=H.n,f=(clamp(p,R0,R1)-R0)/(R1-R0);int t=H.t;vec2 u,a;vec3 alb=uPared,brilla=vec3(0.);rug=.5;nn=n;float oc=1.,oro=0.;bool vetas=t!=0;
  if(t!=0)alb*=1.75;float ang=0.;if(t>=6)ang=atan(p.z-col(t-6).y,p.x-col(t-6).x);
  if(t<2){u=f.xz;a=p.xz;}else if(t<4){u=f.xy;a=p.xy+float(t)*7.;}else if(t<6){u=f.zy;a=p.zy+float(t)*7.;}else{u=vec2(fract(ang/6.2832),f.y);a=vec2(ang*.26+float(t)*3.,p.y);}
  float m=fb(a*2.3+float(t)*13.),fi=fb(a*23.),lejos=length(p-uOjo),px=lejos*uFinoS,fina=px/max(.22,abs(dot(n,normalize(p-uOjo))));
  if(t==0){vec2 g=a/1.2,b=abs(fract(g)-.5),w=vec2(.004+.0011*lejos/max(.25,abs(normalize(p-uOjo).y))*.6);float j=max(smoothstep(.5-w.x,.5,b.x),smoothstep(.5-w.y,.5,b.y));vec2 id=floor(g);
    float v=hs(id+50.);alb=uSuelo*(.7+.5*v+.5*(m-.5));rug=.12+.55*smoothstep(.42,.75,fb(a*1.1+5.))+.12*fi;oc=1.-.7*j;rug=min(rug+j*.6,1.);nn=normalize(vec3((ru(a*7.)-.5)*.018+(hs(id)-.5)*.006,1.,(ru(a*7.+9.)-.5)*.018+(hs(id+9.)-.5)*.006));}
  else if(H.z==3){                                                                                // casetones: cuatro anillos que se estrechan hacia el ojo de la cúpula
    vec3 q=(p-DC)/vec3(DR.x,DR.y,DR.x);float el=asin(clamp(q.y,0.,1.))/1.5708,an=atan(q.z,q.x)/6.2832*20.,fil=el*5.4;vec2 id=vec2(floor(an),floor(fil)),c=abs(vec2(fract(an),fract(fil))-.5);
    a=vec2(an*.5,fil*.8);float w=.022+fina*2.6;if(fil<4.4){
      float bi=max(c.x,c.y),hun=smoothstep(.40+w,.40-w,bi),esc=smoothstep(.27+w,.27-w,bi);vec3 tx=normalize(vec3(-q.z,0.,q.x)+1e-4),ty=normalize(cross(n,tx));vec2 sg=sign(vec2(fract(an),fract(fil))-.5);
      float bis=smoothstep(.40-.09,.40-.03,bi)*hun+smoothstep(.27-.07,.27-.02,bi)*esc;nn=normalize(n-(c.x>c.y?tx*sg.x:ty*sg.y)*bis*.9);oc=1.-.34*hun-.30*esc;
      oro=lineaF(abs(bi-.40),.024,fina*2.6);float pu=length(vec2(c.x*1.1,c.y))-.045;              // en cada casetón, un clavo de oro: los agudos los encienden de a pocos
      float cl=smoothstep(.012+fina*2.6,-.012-fina,pu);oro=max(oro,cl);brilla+=uOro*cl*step(.80,hs(id+uAgId*7.))*uAg*2.6;}
    else{float k=(fil-4.4);oc=.55+.45*smoothstep(0.,.5,abs(fract(k*3.)-.5)*2.);oro=lineaF(abs(k-.08),.03,fina*3.);}
    rug=.42;}
  else if(t==1){float dd=length(p.xz-DC.xz)-DR.x;vec2 b=abs(fract(p.xz/1.1)-.5);float j=max(b.x,b.y);oc=.8*(1.-.6*smoothstep(.485-fina,.497,j));alb*=.8;                     // techo liso y la moldura de la cúpula
    float mo=smoothstep(.34,.30,dd);oc*=mix(1.,.6+.4*cos(dd*62.),mo);oro=lineaF(abs(dd-.05),.013,fina)+lineaF(abs(dd-.31),.009,fina)*.9;}
  else if(t<6){vec3 tg=t<4?vec3(1.,0.,0.):vec3(0.,0.,1.);float uu=dot(p,tg)+(t<4?0.:1.4),x=tramo(uu),da=arco(x,p.y);
    if(H.z==1){float on=x*13.+.9*sin(p.y*1.7+floor(uu/2.2+.5)*2.)+.35*sin(p.y*4.1+x*5.),se=sin(on*2.),co=cos(on*2.);nn=normalize(n+tg*se*.95+vec3(0.,.10*co,0.));                         // cortina de piedra
      oc=(.30+.70*(.5+.5*co))*(.45+.55*smoothstep(0.,.42,-da))*.85;rug=.46;vetas=false;alb*=1.05;}
    else if(H.z==2){oc=.72;rug=.36;vetas=false;}
    else{float zo=smoothstep(R0.y+.30,R0.y+.29,p.y),bi=smoothstep(.13+fina,.13-fina,da)*step(0.,da);                                                                                  // muro liso, con la moldura del arco
      nn=normalize(n+(p.y<.98?tg*sign(x):normalize(tg*x+vec3(0.,p.y-.98,0.)))*bi*cos(da*48.)*.75*smoothstep(.05,.015,fina));oc=mix(1.,.62+.38*cos(da*48.+1.)*smoothstep(.05,.015,fina),bi)*(1.-.35*zo);
      oro=lineaF(abs(da-.165),.0075,fina)+lineaF(abs(p.y-R0.y-.30),.008,fina);rug=.30;}}
  else{float y=p.y-R0.y,fu=fuste(y),k=.5+.5*cos(ang*10.+y*3.1);float le=smoothstep(.07,.02,fina);oc=mix(1.,.38+.62*mix(.5,1.-k,le),fu);float fa=(fract((ang*10.+y*3.1)/6.2832+.5)-.5)*6.2832;oro=lineaF(abs(fa)*.0185,.0062,fina)*fu*.95+lineaF(abs(4.-y-.86),.009,fina);rug=.26;alb*=1.2;vetas=fu<.5||k<.6;}
  if(vetas){vec3 g=grieta(a*(t>=6?1.5:1.));float gr=.010+.022*ru(a*3.1+40.),ve=smoothstep(max(gr,fina*.9)+fina*.6,max(gr,fina*.9)*.45,g.x)*min(1.,gr/(fina*.9));oro=max(oro,ve);oc*=(1.-.35*smoothstep(.09,.0,g.x)*(1.-ve))*(.86+.28*g.z);nn=normalize(nn+(vec3(hs(vec2(g.z*900.,1.)),hs(vec2(g.z*900.,2.)),hs(vec2(g.z*900.,3.)))-.5)*.10);
    float ol=fract(g.y*.5-uOla);ol=min(ol,1.-ol);float pul=uMel*exp(-ol*ol*34.);brilla+=(uOro*1.1+uVoz*.18)*pul*(ve*1.8+exp(-g.x*17.)*.10);}                                      // la voz corre por el oro
  oro=clamp(oro,0.,1.);brilla+=uOro*oro*.016;alb*=.72+.55*m+.12*(fi-.5);
  if(uOndaC.a>0.){float w=length(p-uOnda.xyz)-uOnda.w*VOnda;w=exp(-w*w*(w>0.?26.:5.))*uOndaC.a;brilla+=(uOndaC.rgb+uOro*.4)*w*(oro*2.2+.045*oc);}                                   // la onda de luz pasa por la piedra y enciende el oro
  float bor=1.;if(t<6&&H.z<1){vec3 e=min(p-R0,R1-p);e+=abs(n)*9.;bor=smoothstep(-.12,.5,min(e.x,min(e.y,e.z)));}
  if(t==0)for(int i=0;i<uSeis;i++)bor*=smoothstep(-.14,.20,length(p.xz-col(i))-.32);              // el rincón recibe menos luz
  oc*=.45+.55*bor;
  vec4 E=lee(uL,t,u),D=lee(uD,t,u);float dl=length(D.xyz);vec3 l=D.xyz/max(dl,1e-3),base=t<6&&H.z<1?n:t>=6?normalize(vec3(cos(ang),0.,sin(ang))):H.z==3?vec3(0.,-1.,0.):t<4?vec3(0.,0.,t==2?1.:-1.):vec3(t==4?1.:-1.,0.,0.);
  float g=max(dot(nn,l),0.)/max(dot(base,l),.25);vec3 h=normalize(l-d);float po=mix(260.,14.,clamp(rug,0.,1.)),es=pow(max(dot(nn,h),0.),po)*(po+8.)*.012*smoothstep(.3,.95,dl);
  float fr=.04+.5*pow(1.-max(dot(nn,-d),0.),5.);vec3 piedra=E.rgb*oc*(alb*mix(1.,min(g,1.9),.95*dl)*.72+es*(fr+.05)*(t==0?1.6:2.6));
  float eo=pow(max(dot(nn,h),0.),22.);vec3 metal=uOro*(E.rgb*(.55+3.2*eo*smoothstep(.3,.9,dl))+dot(E.rgb,vec3(.3,.5,.2))*.35);                                                  // el oro recoge la luz de otra manera
  return mix(piedra,metal,oro*.92)+brilla;}
void main(){
  vec3 d=mira(gl_FragCoord.xy+uJit),nn;float rug;Hit H=golpea(uOjo,d,-1,uFinoS,uPasos);vec3 c=pinta(H,d,rug,nn),delante=c;float cb=H.cob,Tz=H.T;
  if(cb<.999){H=golpea(uOjo,d,H.cual,0.,uPasos);c=pinta(H,d,rug,nn);if(cb<.5)Tz=H.T;}
  if(H.t==0){vec3 p=H.p,r=reflect(d,nn),x;float r2;Hit K=golpea(p+vec3(0.,.004,0.),r,-1,0.,uPasos/2);vec3 e=pinta(K,r,r2,x);                                                   // la sala, en el suelo
    vec3 v=p+reflect(d,nn)*vec3(1.,-1.,1.)*2.2-uOjo;v.y=p.y+reflect(d,nn).y*-2.2-uOjo.y;float z=dot(v,uAde);vec2 s=vec2(dot(v,uDer)*uRes.y/uRes.x,dot(v,uArr))*uFoco/z*.5+.5; // y las partículas
    float b=clamp(rug,0.,1.);vec3 a0=textureLod(uR0,s,0.).rgb,a1=textureLod(uR1,s,0.).rgb,a2=textureLod(uR2,s,0.).rgb;
    vec3 f=b<.5?mix(a0,a1,b*2.):mix(a1,a2,b*2.-1.);f=mix(f,a2,.18);
    float fr=.26+.70*pow(1.-max(dot(H.n,-d),0.),4.);c+=(f*1.15+e*.8)*fr*(1.-.6*b);}
  o=vec4(mix(c,delante,cb<.999?cb:0.),dot(d,uAde)*Tz);}`);
// Suavizado temporal. La sala se calcula con menos píxeles de los que se ven, cada vez desde una fracción de píxel distinta, y se suma a lo anterior
// recolocado según se ha movido la cámara: en unas cuantas imágenes tiene todo el detalle y ninguna línea hace escalones.
// Lo anterior se recorta a lo que hay alrededor ahora (media y desviación de los vecinos), para que nada deje fantasma.
const TAA = programa(VS, `#version 300 es
precision highp float;precision highp int;precision highp sampler2D;uniform sampler2D uA,uH;uniform vec2 uRes,uResS,uJit;uniform vec3 uOjo,uDer,uArr,uAde,uOjo0,uDer0,uArr0,uAde0;uniform float uFoco,uFoco0,uNuevo;out vec4 o;
vec3 ida(vec3 c){return c/(1.+max(c.r,max(c.g,c.b)));}vec3 vuelta(vec3 c){return c/max(1.-max(c.r,max(c.g,c.b)),.002);}
vec3 fina(vec2 u){vec2 p=u*uRes,c=floor(p-.5)+.5,f=p-c,w0=f*(-.5+f*(1.-.5*f)),w1=1.+f*f*(-2.5+1.5*f),w2=f*(.5+f*(2.-1.5*f)),w3=f*f*(-.5+.5*f),w=w1+w2,m=(c+w2/w)/uRes,a=(c-1.)/uRes,b=(c+2.)/uRes;
  vec4 s=vec4(textureLod(uH,vec2(m.x,a.y),0.).rgb,1.)*w.x*w0.y+vec4(textureLod(uH,vec2(a.x,m.y),0.).rgb,1.)*w0.x*w.y+vec4(textureLod(uH,m,0.).rgb,1.)*w.x*w.y+vec4(textureLod(uH,vec2(b.x,m.y),0.).rgb,1.)*w3.x*w.y+vec4(textureLod(uH,vec2(m.x,b.y),0.).rgb,1.)*w.x*w3.y;return max(s.rgb/s.a,0.);}
void main(){vec2 b=gl_FragCoord.xy/uRes*uResS-uJit;ivec2 i=ivec2(floor(b)),L=ivec2(uResS)-1;vec2 e=uRes/uResS;   // b: este píxel, medido en los píxeles de la sala; cada uno se miró en su centro
  vec3 m=vec3(0.),v=vec3(0.),c=vec3(0.);float z=1e9,W=0.,cerca=0.;
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ivec2 j=i+ivec2(x,y);vec4 q=texelFetch(uA,clamp(j,ivec2(0),L),0);vec3 t=ida(q.rgb);m+=t;v+=t*t;z=min(z,q.a);
    vec2 d=(vec2(j)+.5-b)*e;float w=exp(-dot(d,d)*1.7);c+=t*w;W+=w;cerca=max(cerca,w);}
  m/=9.;v=sqrt(max(v/9.-m*m,0.));c=W>1e-3?c/W:m;float hondo=texelFetch(uA,clamp(i,ivec2(0),L),0).a;
  vec2 n=(gl_FragCoord.xy/uRes*2.-1.)*vec2(uRes.x/uRes.y,1.);vec3 p=uOjo+(uAde*uFoco+uDer*n.x+uArr*n.y)*(z/uFoco)-uOjo0;float z0=dot(p,uAde0);
  vec2 u=vec2(dot(p,uDer0)*uRes.y/uRes.x,dot(p,uArr0))*uFoco0/z0*.5+.5;bool fuera=z0<.1||u.x<0.||u.y<0.||u.x>1.||u.y>1.;
  float k=fuera||uNuevo>.99?1.:uNuevo*(.12+cerca);                                                // cuanto más cerca cayó la muestra de este píxel, más cuenta
  vec3 h=ida(fina(u));h=clamp(h,m-v*1.35-.0015,m+v*1.35+.0015);o=vec4(vuelta(mix(h,c,min(k,1.))),hondo);}`);

// ---------- 4. el acabado ----------
const DES = programa(VS, `#version 300 es
precision highp float;uniform sampler2D uA;uniform vec2 uPaso;uniform int uModo;uniform float uPor,uMas;uniform sampler2D uX;out vec4 o;
void main(){vec2 s=vec2(textureSize(uA,0));vec2 x=gl_FragCoord.xy*(uModo==0?uPor:1.)/s;vec3 c=vec3(0.);
if(uModo==0){for(int i=0;i<4;i++){vec2 y=x+(vec2(float(i&1),float(i>>1))*2.-1.)/s;c+=min(texture(uA,y).rgb,vec3(12.));if(uMas>0.){vec3 q=texture(uX,y).rgb;float l=max(q.r,max(q.g,q.b));c+=q*smoothstep(.10,.45,l)*uMas;}}c*=.25;}
else{float w=0.;for(int i=-7;i<=7;i++){float g=exp(-float(i*i)/11.);c+=g*texture(uA,x+uPaso*float(i)/s).rgb;w+=g;}c/=w;}o=vec4(c,1.);}`);
const FIN = programa(VS, `#version 300 es
${COMUN}
uniform sampler2D uA,uB1,uB2,uSala,uAire;uniform vec2 uRes;uniform vec3 uF;uniform float uCorte,uEn,uT,uNiebla;out vec4 o;
vec3 sala(ivec2 i){ivec2 L=ivec2(uRes)-1;vec3 c=texelFetch(uSala,i,0).rgb,a=texelFetch(uSala,min(i+ivec2(1,0),L),0).rgb,b=texelFetch(uSala,max(i-ivec2(1,0),ivec2(0)),0).rgb,d=texelFetch(uSala,min(i+ivec2(0,1),L),0).rgb,e=texelFetch(uSala,max(i-ivec2(0,1),ivec2(0)),0).rgb;
return clamp(c+(c-(a+b+d+e)*.25)*.45,min(c,min(min(a,b),min(d,e))),max(c,max(max(a,b),max(d,e))));}
void main(){vec2 x=gl_FragCoord.xy/uRes,c=x-.5;c.x*=min(uRes.x/uRes.y,1.6);
vec3 h=texture(uA,x).rgb+texture(uB1,x).rgb*.22+texture(uB2,x).rgb*.16+sala(ivec2(gl_FragCoord.xy))+texture(uAire,x).rgb*uNiebla+uF*.10;
h*=1.-.42*dot(c,c)*1.6;h*=1.15;float l=max(h.r,max(h.g,h.b));vec3 k=h*(1.+l*.12)/(1.+l);h=mix(k,1.-exp(-h),.35);                 // conserva el color en lo más brillante
h=pow(clamp(h,0.,1.),vec3(1./2.2));h=mix(h,h*h*(3.-2.*h),.45)*uCorte;o=vec4(h+(az(uint(gl_FragCoord.x)*1973U+uint(gl_FragCoord.y)*9277U+uint(uT*60.)*26699U)-.5)/150.,1.);}`);

// ---------- memoria de la gráfica ----------
gl.bindVertexArray(gl.createVertexArray());
const texK = textura(SW, MAX / SW, gl.RGBA16F, gl.HALF_FLOAT, gl.NEAREST);
const est = [0, 1].map(() => lienzoGL(SW, MAX / SW, [textura(SW, MAX / SW, gl.RGBA32F, gl.FLOAT, gl.NEAREST), textura(SW, MAX / SW, gl.RGBA16F, gl.HALF_FLOAT, gl.NEAREST), texK]));
const focos = medio(96, 8, 2, gl.NEAREST), mapa = medio(4 * NIVEL.mapa, 3 * NIVEL.mapa, 2), rebote = medio(1, 1, 1, gl.NEAREST);
let L, tamano = null;
const medir = () => {
  const P = ESCALERA[peldano], d = PRUEBA ? 1 : Math.min(devicePixelRatio || 1, NIVEL.dpr, Math.sqrt(P.pix / Math.max(1, cv.clientWidth * cv.clientHeight)));
  const [w, h] = tamano || [cv.clientWidth, cv.clientHeight].map(x => Math.max(2, Math.round(x * d))), ws = Math.max(2, Math.round(w * P.sala)), hs = Math.max(2, Math.round(h * P.sala));
  if (L && L.p.w === w && L.p.h === h && L.s.w === ws && L.s.h === hs) return;
  if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
  if (L) Object.values(L).flat().filter(o => o.f).forEach(o => { o.t.forEach(t => gl.deleteTexture(t)); gl.deleteFramebuffer(o.f); });
  const m = k => medio(Math.max(1, Math.ceil(w / k)), Math.max(1, Math.ceil(h / k)));
  L = { p: m(1), s: medio(ws, hs), ta: [m(1), m(1)], r: m(2), r1: [m(4), m(4)], r2: [m(16), m(16)], ai: m(12), b1: [m(4), m(4)], b2: [m(16), m(16)], limpio: true };
};

// ---------- las figuras ----------
// Curva de Hilbert: recorre el espacio de modo que los puntos vecinos quedan seguidos. Ordenando así todas las figuras, al pasar de una a otra
// las partículas que estaban juntas viajan juntas, y el cambio se ve como un líquido en vez de como un enjambre.
const HILBERT = Uint16Array.from({ length: 32768 }, (_, c) => {                                    // por qué orden se pasa por cada celda de un cubo de 32x32x32
  const X = [c & 31, c >> 5 & 31, c >> 10]; let t, k = 0;
  for (let q = 16; q > 1; q >>= 1) for (let i = 0; i < 3; i++) if (X[i] & q) X[0] ^= q - 1; else { t = (X[0] ^ X[i]) & (q - 1); X[0] ^= t; X[i] ^= t; }
  X[1] ^= X[0]; X[2] ^= X[1]; t = 0; for (let q = 16; q > 1; q >>= 1) if (X[2] & q) t ^= q - 1;
  for (let b = 4; b >= 0; b--) for (let i = 0; i < 3; i++) k = k * 2 + ((X[i] ^ t) >> b & 1);
  return k;
});
let baraja = null;                                                                                 // la misma para todas: reparte los papeles por toda la figura sin separar a las vecinas entre escenas
const FILAS = [null], texPie = textura(3, 128, gl.RGBA32F, gl.FLOAT, gl.NEAREST), texPal = textura(64, 256, gl.RGBA16F, gl.HALF_FLOAT, gl.LINEAR), datosPie = new Float32Array(3 * 128 * 4);
const nuevaFila = (o, escena) => {
  const k = FILAS.length; if (k > 127) falla('Hay demasiadas piezas: como mucho 127 en toda la obra.');
  const tira = cs => { const c = cs.map(hex), a = new Float32Array(256); for (let i = 0; i < 64; i++) { const x = i / 63 * (c.length - 1), j = Math.min(c.length - 2, x | 0); a.set(c.length < 2 ? c[0] : mez(c[j], c[j + 1], x - j), i * 4); } return a; };
  gl.bindTexture(gl.TEXTURE_2D, texPal); [o.colores, [].concat(o.cambia || o.colores)].forEach((c, i) => gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, k * 2 + i, 64, 1, gl.RGBA, gl.FLOAT, tira(c)));
  const f = { k, o, t0: ESC[escena].t, n: 0, c: [0, 0, 0] }; FILAS.push(f); return f;
};
const FIG = [];
const figura = i => FIG[i] || (FIG[i] = (() => {
  const e = ESC[i], F = cual_(e.figura), mal = m => falla(`Escena ${i + 1} («${e.nombre}»): ${m}`), previa = e.pareados ? figura(i - 1) : null;
  let pts; try { pts = F(NF, azar(1000 + i)); } catch (x) { mal(x.message); }
  if (!(pts instanceof Float32Array) || pts.length !== NF * 8) mal('la figura tiene que dar ocho números por punto. Lo más fácil es hacerla con puntos(), hilo() o dibujo().');
  const a = new Float32Array(NF * 4), m = new Float32Array(NF * 4), luz = new Float32Array(NF), filas = new Map(), lo = [9, 9, 9], hi = [-9, -9, -9];
  for (let j = 0; j < NF * 8; j += 8) {
    if (!Number.isFinite(pts[j] + pts[j + 1] + pts[j + 2] + pts[j + 3] + pts[j + 4] + pts[j + 5] + pts[j + 6] + pts[j + 7])) mal('hay puntos que no son números.');
    for (let c = 0; c < 3; c++) { const x = pts[j + c]; if (x < lo[c]) lo[c] = x; if (x > hi[c]) hi[c] = x; }
    const id = pts[j + 3] | 0; if (id) { let f = filas.get(id); if (!f) filas.set(id, f = nuevaFila(PIEZAS[id], i)); f.n++; for (let c = 0; c < 3; c++) f.c[c] += pts[j + c]; pts[j + 3] = f.k + pts[j + 3] % 1; }
  }
  for (const f of filas.values()) f.c = f.c.map(x => x / f.n);
  // el orden: por vecindad o, si va pareada, el mismo que la anterior (el punto 7 de una es el punto 7 de la otra)
  let ord = previa?.ord; if (e.pareados && !ord) mal('va pareada, pero la anterior ya se ha olvidado.');
  if (!ord) {
    const cl = new Uint16Array(NF), van = new Uint32Array(32769), [gx, gy, gz] = [0, 1, 2].map(c => 31.99 / Math.max(.2, hi[c] - lo[c])); ord = new Uint32Array(NF);
    // las casillas llevan el borde difuminado con un poco de azar: si no, al deshacerse una figura se ven bloques de canto recto
    const cas = (x, j, q) => Math.max(0, Math.min(31, x + ((Math.imul(j + 1, q) >>> 0) / 536870912 - 4) | 0));
    for (let j = 0, k = 0; j < NF; j++, k += 8) { cl[j] = HILBERT[cas((pts[k] - lo[0]) * gx, j, 2654435761) + cas((pts[k + 1] - lo[1]) * gy, j, 3266489917) * 32 + cas((pts[k + 2] - lo[2]) * gz, j, 668265263) * 1024]; van[cl[j] + 1]++; }
    for (let c = 0; c < 32768; c++) van[c + 1] += van[c]; for (let j = 0; j < NF; j++) ord[van[cl[j]]++] = j;
  }
  if (!baraja) { const r = azar(77); baraja = Uint32Array.from({ length: NF }, (_, j) => j); for (let j = NF - 1; j > 0; j--) { const k = r() * (j + 1) | 0, x = baraja[j]; baraja[j] = baraja[k]; baraja[k] = x; } }
  for (let j = 0; j < NF; j++) {
    const s = ord[baraja[j]] * 8, d = j * 4;
    for (let c = 0; c < 4; c++) { a[d + c] = pts[s + c]; m[d + c] = pts[s + 4 + c]; }
    luz[j] = 1 - 2 * (m[d] % 1); m[d] = Math.floor(m[d]); if (!(m[d] > 0) && e.mueve) m[d] = MOVER[e.mueve];
  }
  // reparto de luz: donde los puntos se amontonan brilla menos cada uno, para que un trazo fino y una nube se vean igual de bien
  // (se mira de frente y desde arriba, y en cada parte vale la vista más despejada: el mar visto de frente es solo una raya)
  const G = 340, R = 5.1, cel = v => Math.max(2, Math.min(G - 4, (v + R) / (2 * R) * G - .5));
  const denso = eje => {
    let h = new Float32Array(G * G); const d = new Float32Array(NF);
    for (let j = 0; j < NF; j++) h[Math.round(cel(a[j * 4 + eje])) * G + Math.round(cel(a[j * 4]))] += 1e5 / NF;
    for (const v of [1, G]) { const g = new Float32Array(G * G); for (let k = 2 * G; k < G * (G - 2); k++) g[k] = (h[k - 2 * v] + h[k + 2 * v] + 4 * (h[k - v] + h[k + v]) + 6 * h[k]) / 16; h = g; }
    for (let j = 0; j < NF; j++) { const x = cel(a[j * 4]), y = cel(a[j * 4 + eje]), i = x | 0, k = (y | 0) * G + i, u = x - i, v = y - (y | 0); d[j] = (h[k] * (1 - u) + h[k + 1] * u) * (1 - v) + (h[k + G] * (1 - u) + h[k + G + 1] * u) * v; }
    return d;
  }, d1 = denso(1), d2 = denso(2);
  const parte = j => (a[j * 4 + 3] | 0) * 16 + m[j * 4], vista = new Map(); for (let j = 0; j < NF; j++) { const k = parte(j); vista.set(k, (vista.get(k) || 0) + Math.log((d1[j] + .1) / (d2[j] + .1))); }
  for (let j = 0; j < NF; j++) m[j * 4] += .98 * luz[j] * Math.max(.02, Math.min(1, Math.pow(5 / Math.max(1, vista.get(parte(j)) > 0 ? d2[j] : d1[j]), .74)));
  // su tamaño, sin contar los puntos perdidos, para repartir los turnos de llegada
  const mu = j => (j * 97 % NF) * 4, ys = Float32Array.from({ length: 2048 }, (_, j) => a[mu(j) + 1]).sort(), rs = Float32Array.from({ length: 2048 }, (_, j) => Math.hypot(a[mu(j)], a[mu(j) + 1], a[mu(j) + 2])).sort();
  return { t: [a, m].map(x => textura(...LADO, gl.RGBA32F, gl.FLOAT, gl.NEAREST, x)), filas: [...filas.values()], ord: ESC[i + 1]?.pareados ? ord : null, lim: [ys[40], 1 / Math.max(.05, ys[2007] - ys[40]), 1 / Math.max(.05, rs[2007]), 0] };
})());

// ---------- un paso y un dibujo ----------
let cual = 0, tSim = -1, salto = true;
const pasa = (P, d, o) => { gl.bindFramebuffer(gl.FRAMEBUFFER, d ? d.f : null); gl.viewport(0, 0, d ? d.w : cv.width, d ? d.h : cv.height); pon(P, o); gl.drawArrays(gl.TRIANGLES, 0, 3); };
const trozo = (x, y, w, h, f) => { gl.enable(gl.SCISSOR_TEST); gl.scissor(x, y, w, h); f(); gl.disable(gl.SCISSOR_TEST); };
const ahora = t => {
  const i = escenaEn(t), b = ESC[i], a = ESC[Math.max(0, i - 1)], k = i ? sua((t - b.t) / Math.max(.4, b.entrada)) : 1;
  const m = c => { const x = val(b[c], t); return k < 1 ? val(a[c], t) * (1 - k) + x * k : x; };
  return { i, a, b, k, m, g: golpe('grave', t, .13), gl: golpe('grave', t, .32), mel: melodia(t), en: canal('energia', t) };
};
const onda = t => { let o = null; for (const x of ONDAS) if (t >= x.t && t < x.t + 5) o = x; return o ? { uOnda: [...o.en, t - o.t], uOndaC: [...o.c, o.fuerza * Math.exp(-(t - o.t) * .45) * sua((o.t + 5 - t) / 1.5)] } : { uOnda: [0, 0, 0, 0], uOndaC: [0, 0, 0, 0] }; };
function piezas(t, filas) {                                                                        // lo que hace cada pieza en este instante
  if (!filas.length) return;
  for (const { k, o, t0, c } of filas) {
    const me = val(o.mece, t, 0), [x, y, z] = val(o.sitio, t, [0, 0, 0]);
    datosPie.set([Math.max(0, val(o.luz, t, 1)), val(o.mezcla, t, 0), val(o.escala, t, 1), val(o.giro, t, 0) * (t - t0), x + me * .35 * Math.sin(t * 1.14), y, z, val(o.gira, t, 0) + me * .6 * Math.sin(t * 2.35), o.cambia && o.cuando ? sua((t - o.cuando[0]) / (o.cuando[1] - o.cuando[0])) : 0, ...c], k * 12);
  }
  gl.bindTexture(gl.TEXTURE_2D, texPie); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 3, FILAS.length, gl.RGBA, gl.FLOAT, datosPie.subarray(0, FILAS.length * 12));
}
function paso(t, dt) {
  const E = ahora(t), { a, b, i, m } = E, ev = MAPA.golpes.grave, j = hastaAhora(ev, t), on = [], gp = m('golpe');
  for (let q = 0; q < 6; q++) { const e = ev[j - 1 - q], h = (j - 1 - q) * 2.399963; on.push(e ? e[0] : 1e9, Math.cos(h) * .55, Math.sin(h) * .4, e ? Math.min(1.2, e[1]) * gp : 0); }
  const B = figura(i), A = E.k < 1 ? figura(i - 1) : B, de = est[cual], ha = est[1 - cual], tr = e => [t - e.t, (t - e.t) / (e.hasta - e.t), val(e.giro, t), 0];
  piezas(t, A === B ? B.filas : [...A.filas, ...B.filas]); gl.disable(gl.BLEND);
  trozo(0, 0, SW, N / SW, () => pasa(SIM, ha, { uP: de.t[0], uV: de.t[1], uAp: A.t[0], uAm: A.t[1], uBp: B.t[0], uBm: B.t[1], uPie: texPie, uPal: texPal, uT: t, uDt: dt, uG: E.g * gp, uGk: E.gl * gp, uGl: E.g, uMel: E.mel, uEn: E.en,
    uAgarre: m('agarre'), uFlujo: m('flujo'), uVida: m('vida'), uEntrada: b.entrada, uSalto: salto ? 1 : 0, uPrevias: previas, uTa: tr(a), uTb: tr(b), uLim: B.lim, uOrden: ORDEN[b.orden], uOn: on, uCa: a.col.flat(), uCb: b.col.flat(),
    uAg: golpe('agudo', t, .09), uAgId: hastaAhora(MAPA.golpes.agudo, t), uTono: canal('tono', t), uBrillo: m('brillo') * (.8 + .35 * E.en), uOla: luzEn(t), ...onda(t) }));
  previas = N; cual = 1 - cual; salto = false; tSim = t;
}
const tinte = k => hex((HISTORIA.sala || {})[k] || { pared: '#626f8c', suelo: '#5d6782', oro: '#ffb84d' }[k]), PARED = tinte('pared'), SUELO = tinte('suelo'), ORO = tinte('oro');
let encuadre = 0;                                                                                  // solo para la portada: aparta la figura a la derecha y deja sitio al título
function camara(t, E, res) {
  const c = Object.keys(OJO).map(c => { const f = e => { const p = val(e.camara[c], t), g = val(e.camara[c + '2'], t); return g === undefined ? p : p + (g - p) * sua((t - e.t) / (e.hasta - e.t)); }, y = f(E.b); return E.k < 1 ? f(E.a) + (y - f(E.a)) * E.k : y; });
  const dv = E.m('deriva'), az_ = c[4] + dv * (.30 * Math.sin(t * .17) + .06 * Math.sin(t * .43)), el = Math.min(1.1, c[3] + dv * .035 * Math.sin(t * .29)), z = c[2];
  const ob = [c[0], c[1], 0], ojo = [ob[0] + z * Math.sin(az_) * Math.cos(el), Math.max(-.95, Math.min(2.75, ob[1] + z * Math.sin(el))), ob[2] + z * Math.cos(az_) * Math.cos(el)];
  const u = v => { const l = Math.hypot(...v); return v.map(x => x / l); }, x = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  let ade = u(ob.map((v, i) => v - ojo[i])), der = u(x(ade, [0, 1, 0])); if (encuadre) { ade = u(ade.map((v, i) => v - der[i] * encuadre)); der = u(x(ade, [0, 1, 0])); }
  return { uOjo: ojo, uAde: ade, uDer: der, uArr: x(der, ade), uFoco: 1.42 * Math.min(res[0] / res[1], 1.25) / 1.25, uEnf: z };
}
const halton = (n, b) => { let f = 1, x = 0; while (n) { f /= b; x += f * (n % b); n = n / b | 0; } return x; };
let etapa = '', hastaEtapa = 99, vuelta = 0, cuadroJ = 0, camAntes = null, muestras = 1;
function dibuja(t, dt) {
  let nE = 0; const sigue_ = n => { if (nE++ >= hastaEtapa) return false; etapa = n; return true; };
  medir(); const E = ahora(t), { a, b, k, m } = E, res = [cv.width, cv.height], C = { ...camara(t, E, res), uRes: res }, P = { uP: est[cual].t[0], uV: est[cual].t[1], uK: texK, uObt: Math.min(.07, Math.max(dt * .95, m('estela'))) }, uN = 163840 / N * .40, O = onda(t), M = NIVEL.mapa;
  const pinta = (P, d, n, o, que = gl.TRIANGLES) => { gl.bindFramebuffer(gl.FRAMEBUFFER, d.f); gl.viewport(0, 0, d.w, d.h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); pon(P, o); gl.drawArrays(que, 0, n); gl.disable(gl.BLEND); };
  if (!sigue_('focos')) return;
  // el trabajo de la luz se reparte en dos imágenes: suelo, techo y paredes en una; columnas y neblina en la siguiente
  const todo = muestras > 1 || hastaEtapa < 99 || vuelta < 4, una = todo || vuelta % 2 === 0, otra = todo || vuelta % 2 === 1, cada = Math.max(1, Math.floor(N / 65536)), nf = Math.floor(N / cada); vuelta++;
  if (una) pinta(FOC, focos, nf, { ...P, uPaso: cada, uN: 24 / nf * m('luzSala') }, gl.POINTS);
  if (!sigue_('luz de la sala')) return;
  const luz = () => pasa(MAPA_LUZ, mapa, { uF0: focos.t[0], uF1: focos.t[1], uReb: rebote.t[0], uLado: M });
  gl.disable(gl.BLEND); if (una) { trozo(0, 0, 4 * M, 2 * M, luz); pasa(REB, rebote, { uL: mapa.t[0] }); } if (otra) trozo(0, 2 * M, 4 * M, M, luz);
  if (!sigue_('neblina')) return;
  if (otra) pasa(AIRE, L.ai, { ...C, uF0: focos.t[0], uF1: focos.t[1], uK: 12 });
  if (!sigue_('reflejo')) return;
  // el reflejo de las partículas en el suelo, nítido y cada vez más borroso. Nunca más de 131.072, haya las que haya: el suelo difumina la imagen y no se nota
  const R = [L.r.w, L.r.h], cr = Math.max(1, Math.ceil(N / 131072)), nr = Math.floor(N / cr);
  pinta(PUN, L.r, nr * 3, { ...P, ...C, uN: uN * cr, uRes: R, uPaso: cr, uGrano: 0, uDestaca: 1, uGorda: R[1] * .02, uEspejo: 1, uFino: Math.max(Math.pow(163840 / nr, .3), .8), uSala: L.p.t[0] });
  const borra = (q, de, por, mas = 0) => { pasa(DES, q[0], { uA: de, uX: mas ? L.ta[0].t[0] : de, uMas: mas, uPaso: [0, 0], uModo: 0, uPor: por }); return (x, y) => { pasa(DES, q[1], { uA: q[0].t[0], uPaso: [x, 0], uModo: 1, uPor: 1, uMas: 0, uX: q[0].t[0] }); pasa(DES, q[0], { uA: q[1].t[0], uPaso: [0, y], uModo: 1, uPor: 1, uMas: 0, uX: q[1].t[0] }); }; };
  borra(L.r1, L.r.t[0], 2)(.5, 1); borra(L.r2, L.r1[0].t[0], 4)(.7, 1.3);
  if (!sigue_('paredes y suelo')) return;
  // tocando, una muestra por imagen; al capturar una foto suelta, varias de una vez
  const rs = [L.s.w, L.s.h];
  for (let q = 0; q < muestras; q++) {
    const nj = ++cuadroJ % 32 + 1, jit = [halton(nj, 2) - .5, halton(nj, 3) - .5], A0 = L.limpio && !q ? C : camAntes || C;
    pasa(SALA, L.s, { ...C, uRes: rs, uJit: jit, uFinoS: 2 / (Math.pow(rs[1], .6) * Math.pow(res[1], .4) * C.uFoco), uL: mapa.t[0], uD: mapa.t[1], uR0: L.r.t[0], uR1: L.r1[0].t[0], uR2: L.r2[0].t[0], uLado: M, uT: t, uPared: PARED, uSuelo: SUELO, uOro: ORO, uVoz: mez(a.col[1], b.col[1], k), uMel: E.mel * (.35 + .65 * E.en), uOla: luzEn(t), uAg: golpe('agudo', t, .09), uAgId: hastaAhora(MAPA.golpes.agudo, t) % 97, uPasos: NIVEL.pasos, ...O });
    pasa(TAA, L.ta[1], { ...C, uResS: rs, uJit: jit, uA: L.s.t[0], uH: L.ta[0].t[0], uOjo0: A0.uOjo, uDer0: A0.uDer, uArr0: A0.uArr, uAde0: A0.uAde, uFoco0: A0.uFoco, uNuevo: L.limpio && !q ? 1 : muestras > 1 ? 1 / (q + 1) : .10 }); L.ta.reverse(); camAntes = C;
  }
  if (!sigue_('partículas')) return;
  pinta(PUN, L.p, N * 3, { ...P, ...C, uN, uPaso: 1, uGrano: .74, uDestaca: Math.pow(Math.max(1, N / 262144), .72), uGorda: Math.max(8, res[1] * .018), uEspejo: 0, uFino: .82 * Math.pow(163840 / N, .3), uSala: L.ta[0].t[0] });
  if (!sigue_('acabado')) return;
  L.limpio = false; borra(L.b1, L.p.t[0], 4, .9)(1, 1); borra(L.b2, L.b1[0].t[0], 4)(1, 1);
  pasa(FIN, null, { uA: L.p.t[0], uB1: L.b1[0].t[0], uB2: L.b2[0].t[0], uSala: L.ta[0].t[0], uAire: L.ai.t[0], uNiebla: .0024 * val((HISTORIA.sala || {}).niebla, t, 1), uRes: res, uF: mez(a.fon, b.fon, k), uEn: E.en, uT: t, uCorte: Math.min(sua(t / 1.5), sua((MAPA.dur - t) / Math.min(2, MAPA.dur * .16))) });
}
// Avanza hasta t con UN solo cálculo por imagen. (Hacer varios cuando se va tarde es un círculo vicioso: cuanto más lento va, más trabajo hay.)
function hasta(t) {
  const d = t - tSim; if (tSim < 0 || d < 0 || d > .6) salto = true;
  paso(t, salto ? 1 / 60 : Math.min(1 / 30, d));
}
