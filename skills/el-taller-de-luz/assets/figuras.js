// Biblioteca de figuras. Cada una es (n, r) => Float32Array(n*8): x, y, z, u, movimiento, cx, cy, cz
// u (0-1) es el recorrido por la figura: por ahí viaja la luz de la melodía, se reparten los colores y se dibuja con orden:'trazo'.
// Espacio visible con la cámara normal: x de -2,2 a 2,2, y de -1,1 a 1,1.
const MOVER = { quieta: 0, cae: 1, agua: 2, late: 3, respira: 4, vuela: 5, llueve: 6, galaxia: 7, sube: 8, llama: 9 };
const azar = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const TAU = Math.PI * 2, gauss = r => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(TAU * r());
const movimiento = m => { if (!(m in MOVER)) throw new Error('No existe el movimiento «' + m + '». Hay: ' + Object.keys(MOVER).join(', ')); return MOVER[m]; };
// una figura se puede dar hecha o por su nombre en la lista
const cual_ = F => typeof F === 'function' ? F : (typeof F === 'string' && Object.hasOwn(FIGURAS, F)) ? FIGURAS[F] : (() => { throw new Error('No existe la figura «' + F + '». Hay: ' + Object.keys(FIGURAS).join(', ')); })();
// Crea una figura a partir de una función que da un punto [x, y, z, u] cada vez.
// luz (0-1) apaga una figura entera: para fondos que no deben tapar a la protagonista.
const puntos = (f, mover = 'quieta', centro = [0, 0, 0], luz = 1) => (n, r) => {
  const a = new Float32Array(n * 8), k = movimiento(mover) + (1 - Math.max(.03, luz)) * .5;
  for (let i = 0; i < n; i++) { const p = f(r, i / n); a.set([p[0] + centro[0], p[1] + centro[1], (p[2] || 0) + centro[2], Math.max(0, Math.min(.999, p[3] ?? r())), k, ...centro], i * 8); }
  return a;
};
// Junta varias: junta([.3, figuraA], [.7, figuraB]). El número es la parte de partículas que se lleva cada una.
const junta = (...l) => (n, r) => {
  const a = new Float32Array(n * 8), s = l.reduce((x, y) => x + y[0], 0); let i = 0;
  l.forEach(([p, f], k) => { const m = k === l.length - 1 ? n - i : Math.floor(n * p / s); a.set(cual_(f)(m, r), i * 8); i += m; }); return a;
};
// Mueve, agranda o gira una figura hecha: coloca(figura, {x, y, z, escala, gira, mover})
const coloca = (F, { x = 0, y = 0, z = 0, escala = 1, gira = 0, mover } = {}) => (n, r) => {
  const a = cual_(F)(n, r), c = Math.cos(gira), s = Math.sin(gira);
  for (let i = 0; i < n * 8; i += 8) for (const k of [0, 5]) { const X = a[i + k] * escala, Y = a[i + k + 1] * escala; a[i + k] = X * c - Y * s + x; a[i + k + 1] = X * s + Y * c + y; a[i + k + 2] = a[i + k + 2] * escala + z; }
  if (mover) { const k = movimiento(mover); for (let i = 4; i < n * 8; i += 8) a[i] = k + a[i] % 1; }
  return a;
};
// lo que admite un número: el número, una lista [[segundo, valor], ...] en orden o una función del segundo
const esLista = (v, bien) => Array.isArray(v) && v.length > 0 && v.every((p, i) => Array.isArray(p) && Number.isFinite(p[0]) && bien(p[1]) && (!i || p[0] > v[i - 1][0]));
const esNumero = v => Number.isFinite(v) || typeof v === 'function' || esLista(v, Number.isFinite);
const esSitio = v => Array.isArray(v) && v.length === 3 && v.every(Number.isFinite);
// Una pieza es una figura con color, luz y movimiento propios dentro de la escena: pieza(figura, colores, {luz, mezcla, escala, sitio, giro, gira, mece, cambia, cuando})
// colores: uno o varios '#rrggbb', que se reparten a lo largo de su recorrido.
const PIEZAS = [null];
const pieza = (F, colores, o = {}) => {
  const c = [].concat(colores), de = 'luz mezcla escala sitio giro gira mece cambia cuando'.split(' ');
  for (const h of c.concat(o.cambia || [])) if (!/^#[0-9a-f]{6}$/i.test(h)) throw new Error('Color de pieza mal escrito: ' + h + '. Se escribe #rrggbb.');
  for (const k in o) {
    if (!de.includes(k)) throw new Error('Una pieza no tiene «' + k + '». Tiene: ' + de.join(', '));
    if (['luz', 'mezcla', 'escala', 'giro', 'gira', 'mece'].includes(k) && !esNumero(o[k])) throw new Error(`En una pieza, ${k} es un número, una lista [[segundo, valor], …] en orden o una función.`);
  }
  if (o.sitio && !esSitio(o.sitio) && typeof o.sitio !== 'function' && !esLista(o.sitio, esSitio)) throw new Error('En una pieza, sitio es [x, y, z] o una lista [[segundo, [x, y, z]], …] en orden.');
  if (!o.cambia !== !o.cuando || (o.cuando && !(o.cuando[1] > o.cuando[0]))) throw new Error('En una pieza, cambia va con cuando: [segundo en que empieza, segundo en que acaba].');
  const id = PIEZAS.push({ ...o, colores: c }) - 1;
  return (n, r) => { const a = cual_(F)(n, r); for (let i = 3; i < a.length; i += 8) a[i] = id + a[i] % 1; return a; };
};
// De un dibujo 2D a partículas: pinta en blanco sobre un lienzo de 1000x1000 (centro 500,500). Lo más claro recibe más partículas.
const dibujo = (pinta, { alto = 2, grosor = .06, mover = 'quieta', borde = .55 } = {}) => (n, r) => {
  const c = document.createElement('canvas'); c.width = c.height = 1000; const x = c.getContext('2d', { willReadFrequently: true });
  x.fillStyle = x.strokeStyle = '#fff'; x.lineCap = x.lineJoin = 'round'; pinta(x);
  const d = x.getImageData(0, 0, 1000, 1000).data, w = new Float32Array(1e6); let s = 0;
  const v = (i, j) => i < 0 || j < 0 || i > 999 || j > 999 ? 0 : d[(j * 1000 + i) * 4] * d[(j * 1000 + i) * 4 + 3] / 65025;
  for (let j = 0; j < 1000; j++) for (let i = 0; i < 1000; i++) { const a = v(i, j); let q = a; if (a > 0 && borde > 0) q = a * (1 - borde) * .5 + borde * 6 * Math.max(0, a - (v(i - 5, j) + v(i + 5, j) + v(i, j - 5) + v(i, j + 5)) / 4); s += q; w[j * 1000 + i] = s; }
  if (!s) throw new Error('El dibujo ha salido vacío: pinta en blanco.');
  return puntos(r => { let a = 0, b = 999999; const q = r() * s; while (a < b) { const m = (a + b) >> 1; w[m] < q ? a = m + 1 : b = m; } const X = a % 1000, Y = a / 1000 | 0; return [(X + r() - 500) / 1000 * alto, (500 - Y - r()) / 1000 * alto, gauss(r) * grosor, X / 1000]; }, mover)(n, r);
};
const texto = (t, { alto = 3.6, fuente = '600 150px Georgia, serif' } = {}) => dibujo(x => { x.font = fuente; x.textAlign = 'center'; x.textBaseline = 'middle'; const l = t.split('\n'), h = parseInt(fuente.match(/(\d+)px/)[1]) * 1.2; l.forEach((s, i) => x.fillText(s, 500, 500 + (i - (l.length - 1) / 2) * h, 980)); }, { alto, grosor: .02, borde: .2 });
// Una línea con cuerpo, a partir de p(u) => [x, y, z]
const hilo = (p, ancho = .02, mover) => puntos(r => { const u = r(), q = p(u), a = typeof ancho === 'function' ? ancho(u) : ancho; return [q[0] + gauss(r) * a, q[1] + gauss(r) * a, (q[2] || 0) + gauss(r) * a, u]; }, mover);
// Ramas que se dividen: raíces, coral, rayo
const ramas = ({ niveles = 9, largo = .42, abre = .42, encoge = .78, desde = [0, -.95, 0], rumbo = Math.PI / 2, semilla = 3, grosor = .022, vuelo = 2.6, mover = 'quieta', centro = [0, 0, 0] } = {}) => (n, r) => {
  const q = azar(semilla), S = []; let tot = 0;
  (function crece(p, a, b, l, k) { if (k >= niveles) return; const f = [p[0] + Math.cos(a) * Math.cos(b) * l, p[1] + Math.sin(a) * l, p[2] + Math.cos(a) * Math.sin(b) * l + (q() - .5) * l * .5], w = l * (1 + .15 * k); tot += w; S.push([p, f, k, tot]);
    for (let i = 0; i < 2; i++) crece(f, a + (i ? 1 : -1) * abre * (.6 + .8 * q()), b + (q() - .5) * vuelo, l * encoge * (.85 + .3 * q()), k + 1); })(desde, rumbo, 0, largo, 0);
  return puntos(r => { const x = r() * tot; let a = 0, b = S.length - 1; while (a < b) { const m = (a + b) >> 1; S[m][3] < x ? a = m + 1 : b = m; } const [p, f, k] = S[a], u = r(), g = grosor * Math.pow(.72, k) + .002; return [0, 1, 2].map(c => p[c] + (f[c] - p[c]) * u + gauss(r) * g - centro[c]).concat((k + u) / niveles); }, mover, centro)(n, r);
};

// Los pulmones y el árbol son la misma red, punto por punto: vista del derecho respira, y del revés tiene copa.
// Por eso, puestos en dos escenas seguidas con orden:'gira', uno se convierte en el otro sin romperse. (Idea y trazado de Astra.)
let red = null;
const pulmonArbol = lado => n => {
  if (!red || red[0].length !== n * 8) red = tejeRed(n);
  const a = red[lado].slice(); if (lado) red = null; return a;
};
function tejeRed(n) {
  const r = azar(51783), P = new Float32Array(n * 8), A = new Float32Array(n * 8), T = [], puntas = [], bordes = []; let total = 0;
  // cada tramo guarda sus dos extremos en los pulmones (0-2) y en el árbol (3-5)
  const une = (a, b, nivel) => { total += Math.sqrt(b.reduce((s, x, j) => s + (x - a[j]) ** 2, 0)) * Math.pow(.79, nivel); T.push({ a, b, nivel, total }); };
  const extremo = (lado, t, d, z) => {
    const x = Math.cos(t) * d, y = Math.sin(t) * d, hueco = lado > 0 ? .067 * (1 - y * y) * Math.max(0, -x) : 0;
    return [lado * (.468 + .38 * x - .153 * y - .072 * x * y + hueco), .753 * y + (.106 * x * x - .085 * x) * Math.max(0, -y) - .103 * d, .245 * z,
      -lado * (.499 + .746 * x - .06 * y + .05 * Math.sin(5 * y + lado)), .566 - .46 * y - .29 * x - .054 * x * x + .041 * Math.sin(5 * x - 2 * y + lado), .525 * z];
  };
  const parte = (nodo, grupo, nivel) => {
    if (grupo.length === 1) return une(nodo, grupo[0], nivel);
    let eje = 0, mayor = 0;
    for (let k = 0; k < 3; k++) { let a = 9, b = -9; for (const q of grupo) { a = Math.min(a, q[k]); b = Math.max(b, q[k]); } const g = (b - a) * (k === 2 ? .62 : 1) * (.8 + .4 * r()); if (g > mayor) { mayor = g; eje = k; } }
    grupo.sort((s, t) => s[eje] - t[eje]); const m = grupo.length / 2;
    for (const g of [grupo.slice(0, m), grupo.slice(m)]) {
      const c = [0, 0, 0, 0, 0, 0]; for (const q of g) for (let k = 0; k < 6; k++) c[k] += q[k] / m;
      const av = .58 + .23 * r(); for (let k = 0; k < 6; k++) c[k] = nodo[k] + (c[k] - nodo[k]) * av + (r() - .5) * mayor * .135;
      une(nodo, c, nivel); parte(c, g, nivel + 1);
    }
  };
  const base = [0, .238, 0, .016, -.271, 0]; une([0, .996, 0, 0, -.935, 0], base, 0);
  for (const lado of [-1, 1]) {
    const centro = [lado * .355, .017, .007 * lado, -lado * .318, .078, .069 * lado], grupo = []; une(base, centro, 1);
    for (let i = 0; i < 512; i++) { const d = Math.sqrt(.14 + .86 * r()), t = TAU * (i + r()) / 512, q = extremo(lado, t, d, (r() * 2 - 1) * Math.sqrt(1 - d * d)); grupo.push(q); puntas.push(q); bordes.push(extremo(lado, t, 1, 0)); }
    parte(centro, grupo, 2);
  }
  for (let i = 0; i < n; i++) {
    const k = i * 8, tipo = r(), borde = tipo < .054, hoja = tipo < .155; let a, b, t, g, u, c;
    if (hoja) { const j = r() * puntas.length | 0, e = puntas[j]; a = b = borde ? [bordes[j][0], bordes[j][1], 0, e[3], e[4], e[5]] : e; g = borde ? .004 : .010; t = c = 0; u = .938 + .061 * r(); }
    else { const w = r() * total; let lo = 0, hi = T.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; T[m].total < w ? lo = m + 1 : hi = m; } const s = T[lo]; a = s.a; b = s.b; t = r(); g = .024 * Math.pow(.73, s.nivel + t) + .0017; c = Math.sin(Math.PI * t) * ((lo % 2) * 2 - 1) * .119; u = Math.min(.999, (s.nivel + t) / 12); }
    const x = gauss(r), y = gauss(r), z = gauss(r);
    for (let h = 0; h < 2; h++) {
      const q = h ? A : P, j = h * 3, dx = b[j] - a[j], dy = b[j + 1] - a[j + 1], R = h ? (hoja ? .014 : g * 1.35) : g, C = h ? c : c * .42;
      q[k] = a[j] + t * dx - C * dy + R * x; q[k + 1] = Math.min(1.235, Math.max(-1.015, a[j + 1] + t * dy + C * dx + R * y)); q[k + 2] = a[j + 2] + t * (b[j + 2] - a[j + 2]) + R * z; q[k + 3] = u;
    }
    P[k + 4] = MOVER.respira; P[k + 6] = .085;
  }
  return [P, A];
}
const helice = fase => hilo(u => { const a = u * TAU * 3.48 + fase, R = (.18 + .63 * Math.sin(u * Math.PI)) * (.91 + .11 * Math.cos(21 * u)); return [R * Math.cos(a), 1.98 * u - 1, R * Math.sin(a)]; }, u => .007 + .024 * Math.sin(u * 12) ** 2);

const FIGURAS = {
  // cielo y suelo
  estrellas: puntos(r => [(r() * 2 - 1) * 3.4, r() * 3.8 - 1, r() * 7 - 3.6], 'quieta', [0, 0, 0], .7),
  luna: puntos(r => { for (;;) { const a = TAU * r(), z = r() * 2 - 1, s = Math.sqrt(1 - z * z), x = Math.cos(a) * s, w = Math.sin(a) * s; const m = Math.sin(x * 4 + 1) * Math.sin(z * 5 - 1) + .6 * Math.sin(x * 9 + z * 7); if (w < -.1 || r() > .35 + .5 * Math.max(0, x * .8 + z * .4) + (m > .35 ? -.28 : .1)) continue; return [x * .5, z * .5, w * .5, (z + 1) / 2]; } }),
  mar: puntos(r => { const x = (r() * 2 - 1) * 3.5, z = r() * 7 - 3.7; return [x, -.92, z, x / 7 + .5]; }, 'agua'),
  // agua solo al fondo: delante queda el suelo pulido, donde se refleja la protagonista
  orilla: puntos(r => { const x = r() * 6 - 3; return [x, -.94, r() * 4.1 - 3.7 + .35 * Math.sin(x * 1.7), x / 6 + .5]; }, 'agua', [0, 0, 0], .65),
  ondas: puntos(r => { const a = TAU * r(), i = Math.floor(r() * 3), d = .42 + .47 * i + gauss(r) * .009; return [d * Math.cos(a), -.90 + gauss(r) * .007, d * Math.sin(a), (.5 + i) / 3]; }, 'agua'),
  lluvia: puntos(r => [(r() * 2 - 1) * 3.2, r() * 4 - 1.1, r() * 5.5 - 3.4], 'llueve', [0, 0, 0], .3),
  brasas: puntos(r => { const a = TAU * r(), d = Math.abs(gauss(r)) * 1.05 + .1; return [Math.cos(a) * d, (r() * 2 - 1) * 1.2, Math.sin(a) * d]; }, 'sube', [0, 0, 0], .22),
  galaxia: puntos(r => {
    const q = r(), a = TAU * r();                                                                                                                       // u es la distancia al centro, para darle color por capas
    if (q < .10) { const d = .26 * Math.pow(r(), 1.15); return [Math.cos(a) * d, gauss(r) * .05, Math.sin(a) * d, d / 1.9]; }                          // núcleo
    if (q < .28) { const d = .08 + Math.pow(r(), .8) * 1.9; return [Math.cos(a) * d, gauss(r) * .12, Math.sin(a) * d, .55 + .44 * d / 2]; }             // bruma
    const d = Math.pow(r(), .76) * 1.78, b = Math.log(d + .10) * 2.1 + Math.floor(r() * 3) * TAU / 3 + .26 * Math.sin(d * 2.7) + gauss(r) * (.087 + .04 * d);
    return [Math.cos(b) * d, gauss(r) * (.065 + .042 * Math.cos(d * 4.5)), Math.sin(b) * d, d / 1.9]; }, 'galaxia'),
  // cuerpos sencillos
  esfera: puntos(r => { const a = TAU * r(), z = r() * 2 - 1, s = Math.sqrt(1 - z * z), R = .72 * (r() < .8 ? 1 : Math.cbrt(r())); return [Math.cos(a) * s * R, z * R, Math.sin(a) * s * R, (z + 1) / 2]; }, 'late'),
  anillos: puntos(r => { const k = Math.floor(r() * 5), a = TAU * r(), R = .32 + k * .19; const x = Math.cos(a) * R, y = Math.sin(a) * R, i = k * .5; return [x, y * Math.cos(i) + gauss(r) * .008, y * Math.sin(i), a / TAU]; }, 'late'),
  espiral: hilo(u => { const a = u * TAU * 7, R = .15 + .75 * Math.sin(u * Math.PI); return [Math.cos(a) * R, u * 2 - 1, Math.sin(a) * R]; }, .018),
  helice: helice(0), contrahelice: helice(Math.PI),                                                                                                     // dos hebras que se cruzan: dales colores distintos
  // cosas
  pluma: puntos(r => {
    const eje = y => .20 * Math.sin((y + .62) * 1.15) - .10, q = r();                                                                                    // el cañón, curvado
    if (q < .05) { const u = Math.pow(r(), 1.2), y = u * 1.60 - .90, g = .010 * (1 - .85 * u); return [eje(y) + gauss(r) * g, y, gauss(r) * g, u]; }
    if (q < .10) {                                                                                                                                       // la pelusa de la base: hebras sueltas que se rizan
      const t = azar(Math.floor(r() * 90) * 17 + 5), l = t() < .5 ? -1 : 1, y = -.60 + .24 * t(), L = .09 + .13 * t(), a = .5 * t() - .15, c = (t() - .4) * 2.4, s = r(), w = a + c * s * .5;
      return [eje(y) + l * L * s * Math.cos(w), y + L * s * Math.sin(w), (t() - .5) * .16 * s, .02 + .05 * s];
    }
    const lado = r() < .53 ? 1 : -1, d = r(), b = (Math.floor(Math.pow(r(), .88) * 90) + .5 + (r() - .5) * .35) / 90, y = -.50 + b * 1.20, h = d * d;
    // las barbas van pegadas junto al cañón y en la punta se abren en mechones, unos más que otros
    const m = b * 10.7 + (lado > 0 ? .45 : 0) + .35 * Math.sin(b * 23 + lado), t = azar(Math.floor(m) * 31 + (lado > 0 ? 7 : 3)), abre = .10 + 1.5 * Math.pow(t(), 2.4), corto = 1 - .13 * t();
    const an = .225 * Math.pow(Math.sin(Math.PI * Math.min(1, .10 + b * .90)), .58) * (lado > 0 ? 1 : .74) * corto;
    return [eje(y) + lado * d * an, y + d * (.27 - .15 * b * b) - h * .05 - (m % 1 - .5) * .075 * abre * h + gauss(r) * .0015, -h * .07 + gauss(r) * .004 + (t() - .5) * .05 * h, .06 + b * .93]; }, 'cae'),
  flor: puntos(r => { const c = Math.floor(r() * 3), k = Math.floor(r() * 8), u = Math.sqrt(r()), v = r() * 2 - 1, a = (k + c * .5) * TAU / 8, R = .95 - c * .24, w = v * .30 * R * Math.sin(Math.PI * Math.pow(u, .8)), d = .06 + u * R, y = (c * .16 - .28) + u * u * (.22 + .30 * c) - v * v * .05; return [Math.cos(a) * d - Math.sin(a) * w, y, Math.sin(a) * d + Math.cos(a) * w, u]; }, 'late'),
  pulmones: pulmonArbol(0), arbol: pulmonArbol(1),
  llama: puntos(r => { const h = Math.pow(r(), 1.25), R = .36 * Math.pow(Math.sin(Math.PI * Math.pow(h, .5)), 1.1) * [1, .62, .30][Math.floor(r() * 3)] * (.94 + .12 * r()), a = TAU * r(); return [Math.cos(a) * R, h * 1.35 - .6, Math.sin(a) * R, h]; }, 'llama'),
  bandada: (n, r) => { const a = new Float32Array(n * 8); for (let i = 0; i < n; i++) { const g = azar((i % 130) * 977 + 5), c = [gauss(g) * .85, gauss(g) * .36, gauss(g) * .5], f = g(), s = .10 + .06 * g(), u = r() * 2 - 1, k = Math.abs(u);
    a.set([c[0] + u * s, c[1] - k * k * s * .22 + gauss(r) * .002, c[2] + ((r() - .5) * .42 * (1 - k) - k * .16) * s, Math.round(f * 40) / 41, MOVER.vuela, ...c], i * 8); } return a; },
  pajaro: puntos(r => { const s = r() * 2 - 1, k = Math.abs(s); return [.45 * s, (.065 - .068 * k * k) * k + gauss(r) * .003, ((r() - .5) * .24 * (1 - k) - k * .085) * .8, .33]; }, 'vuela', [0, .12, 0]),
  corazon: puntos(r => { for (;;) { const x = r() * 2.6 - 1.3, y = r() * 2.5 - 1.15, z = r() * 1.6 - .8, q = x * x + 2.25 * z * z + y * y - 1, f = q * q * q - x * x * y * y * y - .1125 * z * z * y * y * y; if (f < 0 && (f > -.045 || r() < .12)) return [x * .72, y * .72 - .08, z * .72, (Math.atan2(y, x) / TAU + 1) % 1]; } }, 'late'),
  // dos personas juntas, vistas de espaldas (silueta de Astra)
  pareja: junta([.95, dibujo(x => {
    x.moveTo(163, 878); for (const c of [[194, 795, 165, 715, 218, 598], [240, 540, 308, 554, 342, 513], [342, 513, 342, 478, 342, 478], [323, 463, 307, 444, 303, 414], [291, 391, 288, 370, 296, 367], [277, 281, 320, 228, 386, 231], [437, 221, 498, 270, 483, 342], [500, 340, 490, 373, 480, 389], [480, 428, 463, 455, 449, 470], [449, 470, 456, 497, 456, 497]]) x.bezierCurveTo(...c);
    x.quadraticCurveTo(475, 521, 518, 526); for (const c of [[522, 500, 502, 456, 497, 412], [480, 332, 537, 289, 598, 304], [658, 314, 678, 361, 670, 414], [668, 472, 704, 490, 698, 548], [738, 576, 790, 570, 806, 657]]) x.bezierCurveTo(...c);
    x.quadraticCurveTo(815, 795, 854, 882); x.quadraticCurveTo(530, 917, 163, 878); x.closePath(); x.fill();
  }, { alto: 2.08, grosor: .017, borde: .978 })], [.017, hilo(u => [.20 - .06 * Math.sin(5.8 * u) + .11 * u, .37 - .66 * u, .04], .007)], [.033, hilo(u => [.04 - .28 * u + .09 * u * u, -.05 - .70 * u, .06], .006)]),
};
