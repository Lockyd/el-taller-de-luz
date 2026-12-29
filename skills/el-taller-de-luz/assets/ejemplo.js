// «Caé despacio»: una pluma de oro se suelta de la luna y tarda toda la noche en llegar a alguien.
// El oro es siempre ella: el anillo en el agua, el centro de la flor, un pájaro, una hebra, la savia, la llama. Todo lo demás es la noche.
const noche = ['#3c67d7', '#88baff', '#fff7db'], calida = ['#ffad56', '#ffdb95', '#fff5dc'];
const oro = ['#ff9a37', '#ffeaa8'], agua = ['#295abc', '#4f86dd', '#91ccfd'], plata = ['#5388ff', '#d3f7ff'];
const luna = pieza(coloca('luna', { y: .37, escala: 1.55 }), plata, { luz: .75, mezcla: 1 });
const mar = pieza('orilla', agua, { luz: .62, mezcla: 1 });
// el agua del final deja un hueco para que se vea a la pareja
const marAbierto = pieza(puntos(r => {
  for (;;) { const x = r() * 6 - 3, z = r() * 4.1 - 3.7, f = (.46 - z) / 2.44, X = Math.abs((x - .05 * f) / (1 + f) + .32); if (r() < (X - .57) / .3) return [x, -.94, z, x / 6 + .5]; }
}, 'agua', [0, 0, 0], .65), agua, { luz: .65, mezcla: 1 });
const HISTORIA = {
  titulo: 'Caé despacio',
  subtitulo: 'Mejor con auriculares y la luz apagada.',
  escenas: [
    // la luna sobre el agua: cada bombo es una onda. Hacia el 14, algo de oro se suelta de ella
    { t: 0, nombre: 'Luna y mar', colores: noche, fondo: '#070b19',
      figura: junta([.42, luna], [.48, mar], [.055, pieza(coloca('pluma', { escala: .31, gira: -.63, mover: 'quieta' }), oro, { luz: [[12.8, 0], [15.6, 1.5]], sitio: [[12, [.42, .36, .7]], [19.35, [0, .62, .9]]], mece: .6 })], [.045, 'estrellas']),
      camara: { z: 3.98, z2: 2.86, y: .30, y2: .18, alza: -.10, alza2: .05 }, golpe: .54, vida: .08, flujo: .03, brillo: .93, luzSala: .62 },
    // «Caé despacio, sobre mí»: casi sin graves, solo la pluma
    { t: 19.35, nombre: 'Pluma', colores: calida, fondo: '#070915', figura: junta([.79, pieza(coloca('pluma', { escala: 1.16 }), ['#ff9c3e', '#ffcf80', '#fff4c4'], { luz: 1.24, mezcla: .3 })], [.21, mar]),
      camara: { z: 2.75, z2: 2.3, y: .22, y2: -.01, alza: -.02, alza2: .16, x: .035 }, entrada: 2.5, orden: 'trazo', vida: .10, flujo: .02, golpe: .16, brillo: 1.15, luzSala: .42 },
    // toca el agua, y el anillo de luz recorre la sala
    { t: 37.45, nombre: 'Ondas', colores: ['#3761bd', '#ffca73', '#fff2c7'], fondo: '#090d1d', onda: { en: [0, -.92, 0], fuerza: .8 },
      figura: junta([.86, pieza(coloca('mar', { y: .02 }), agua, { luz: .62, mezcla: 1 })], [.14, pieza('ondas', oro, { luz: t => 1.2 + .8 * golpe('grave', t, .15), mezcla: 1 })]),
      camara: { z: 2.9, z2: 3.5, y: -.5, y2: -.40, alza: .42, alza2: .70 }, entrada: 1.5, orden: 'centro', flujo: .045, golpe: 1.15, luzSala: .5, brillo: .93, vida: .07 },
    // y de ahí nace algo
    { t: 46.5, nombre: 'Flor', colores: ['#e0567c', '#ffc681', '#fff0d6'], fondo: '#130a12',
      figura: junta([.76, pieza('flor', ['#ffc161', '#ffac5c', '#ee6a72', '#e43e80', '#d8327c', '#e8568a', '#ffd39e'], { luz: .9, mezcla: .07 })], [.095, pieza(coloca('esfera', { escala: .20, y: .11 }), oro, { luz: 1.5, mezcla: 1 })], [.145, mar]),
      camara: { z: 3.25, z2: 2.5, y: -.12, y2: -.02, alza: .30, alza2: .86 }, entrada: 2.6, orden: 'centro', giro: .136, flujo: .05, vida: .11, brillo: 1.1, golpe: .7, luzSala: .42 },
    // los pétalos echan a volar; uno de los pájaros es ella
    { t: 58.97, nombre: 'Bandada', colores: ['#5a7fd8', '#ffd797', '#fbf3ff'], fondo: '#0d0b1a', figura: junta([.86, pieza('bandada', ['#2f6be0', '#5f97f5', '#cfe2ff'], { luz: .5, mezcla: 1 })], [.09, pieza('pajaro', oro, { luz: 1.5, mezcla: 1 })], [.05, 'brasas']),
      camara: { z: 3.35, z2: 2.95, y: .04, y2: .10, alza: -.05, alza2: -.24 }, entrada: 2.4, orden: 'trazo', flujo: .05, vida: .08, golpe: .17, brillo: 1.0, luzSala: .75 },
    // dos hebras que no llegan a tocarse
    { t: 75.37, nombre: 'Espiral', colores: ['#506ae6', '#ffd59d', '#fff3e1'], fondo: '#080b1b', figura: junta([.41, pieza('helice', ['#5168f9', '#7df1ff', '#5168f9'], { luz: 1.1, mezcla: .15 })], [.41, pieza('contrahelice', oro, { luz: 1.45, mezcla: 1 })], [.18, 'brasas']),
      camara: { z: 3.13, z2: 2.65, y: .09, alza: -.18, alza2: .22 }, giro: .65, entrada: 2.6, orden: 'subiendo', flujo: .08, vida: .14, golpe: .9, brillo: 1.1, luzSala: .55, estela: .05 },
    // «Respirá, nada más»: el bombo desaparece
    { t: 91.78, nombre: 'Pulmones', colores: ['#38a6c1', '#ffe0a0', '#fffbd9'], fondo: '#030b10', figura: pieza('pulmones', ['#ffc568', '#ffc568', '#7fd9d8', '#5ae5f5', '#5ae5f5', '#d8fff4'], { luz: 1.13, mezcla: .05 }),
      camara: { z: 3.0, z2: 2.5, y: .14, y2: .03, alza: -.07, alza2: .02 }, entrada: 2.7, orden: 'subiendo', flujo: .022, golpe: 0, vida: .06, estela: .039, luzSala: .5 },
    // los pulmones, del revés, eran un árbol: los mismos puntos dan media vuelta
    { t: 109.14, nombre: 'Árbol', colores: ['#23ac9a', '#ffd084', '#fff1ce'], fondo: '#06120f', pareados: true, orden: 'gira', figura: pieza('arbol', ['#ffc568', '#ffc568', '#a5c66f', '#25c198', '#2fd3a4', '#ffeaac'], { luz: 1.13, mezcla: .05 }),
      camara: { z: 3.1, z2: 3.0, y: .12, y2: .10, alza: .01, alza2: -.18 }, entrada: 3.3, giro: .035, flujo: .045, vida: .12, brillo: .95, golpe: .3, luzSala: .62 },
    // «Dejá la luz donde está»
    { t: 128.58, nombre: 'Llama', colores: ['#ff6a1c', '#ffbe55', '#ffe594'], fondo: '#120805', figura: pieza(coloca('llama', { escala: .72 }), ['#ffe08a', '#ff9a3c', '#ff5a14'], { luz: 1.1, mezcla: .12, escala: [[133.6, 1], [136.9, .5]] }),
      camara: { z: 3.3, z2: 2.5, y: .02, alza: -.08 }, entrada: 2.4, vida: .22, flujo: .03, golpe: .3, brillo: [[133.6, 1.5], [136.6, .5]], luzSala: .8 },
    // la cima: esa luz era una galaxia
    { t: 136.9, nombre: 'Galaxia', colores: noche, fondo: '#0a0820', onda: { en: [0, 0, 0], color: '#ffd9a0', fuerza: 1.5 }, figura: pieza('galaxia', ['#ffca70', '#ffa94d', '#f0719f', '#7a6cf5', '#4f7df5', '#6fb6ff'], { luz: .8, mezcla: .10, escala: [[136.9, .12], [139.4, .55], [144.8, 1]] }),
      camara: { z: 3.2, z2: 3.3, alza: .52, alza2: .9, y: -.05 }, entrada: 2.2, orden: 'centro', vida: .14, flujo: .07, golpe: .8, luzSala: .45, brillo: 1.06, estela: .05 },
    // la lluvia empieza azul y, a mitad, cae oro
    { t: 159.72, nombre: 'Corazón bajo la lluvia', colores: ['#d94355', '#ffc165', '#ffe9b5'], fondo: '#170814', figura: junta([.68, pieza('corazon', ['#fb3a5e', '#ff6a5a', '#fb3a5e'], { luz: 1.15, mezcla: .3 })], [.32, pieza('lluvia', ['#519cfb', '#a8d0ff'], { luz: .8, mezcla: 1, cambia: ['#ff9a37', '#ffd98a'], cuando: [168.3, 170.6] })]),
      camara: { z: 3.18, z2: 2.7, y: .08, y2: .02, alza: .12, alza2: -.12 }, entrada: 2.6, flujo: .055, vida: .10, brillo: .94, golpe: .85, luzSala: .45, estela: .04 },
    // llega: ya no cae sola
    { t: 177.83, nombre: 'Juntos', colores: calida, fondo: '#080a18', deriva: .2,
      figura: junta([.52, pieza(coloca('pareja', { x: -.32, y: -.09, z: .46 }), ['#ffa24a', '#fff1b1'], { luz: 1.14, mezcla: 1 })], [.22, pieza(coloca('luna', { x: 1.41, y: .87, z: -1.31, escala: 1.55 }), plata, { luz: .75, mezcla: 1 })], [.22, marAbierto],
        [.04, pieza(coloca('pluma', { x: .365, y: -.125, z: .57, escala: .205, gira: -.86, mover: 'quieta' }), oro, { luz: [[190.5, 0], [193, 1.6]], sitio: [[190.5, [-.1, 1.6, .28]], [200, [0, 0, 0]]], mece: [[190.5, 1], [198, .6], [200.5, 0]] })]),
      camara: { z: 3.6, z2: 2.95, y: .22, y2: .04, alza: -.01, alza2: .03, orbita: -.075 }, entrada: 3.2, orden: 'subiendo', luzSala: .5, golpe: .12, vida: .045, flujo: .02, brillo: .85 },
  ],
};
