# Cómo se escribe historia.js

```js
const oro = ['#ff9a37', '#ffeaa8'], agua = ['#295abc', '#91ccfd'];
const HISTORIA = {
  titulo: 'Nombre de la canción',
  subtitulo: 'Una línea para la portada.',
  escenas: [
    { t: 0, nombre: 'Luna', colores: ['#3c67d7', '#88baff', '#fff7db'], fondo: '#070b19',
      figura: junta([.45, pieza(coloca('luna', { y: .35, escala: 1.5 }), ['#5388ff', '#d3f7ff'], { luz: .75, mezcla: 1 })], [.55, pieza('orilla', agua, { luz: .6, mezcla: 1 })]),
      camara: { z: 3.9, z2: 2.9, y: .3, alza: -.1 }, golpe: .5, flujo: .03, vida: .08, luzSala: .6 },
    { t: 19.4, nombre: 'Pluma', colores: ['#ffad56', '#ffdb95', '#fff5dc'], fondo: '#070915',
      figura: junta([.8, pieza('pluma', oro, { luz: 1.2 })], [.2, pieza('orilla', agua, { luz: .6, mezcla: 1 })]),
      camara: { z: 2.7, z2: 2.3, y: .2, y2: 0 }, entrada: 2.5, orden: 'trazo', golpe: .2, flujo: .02, vida: .1, luzSala: .4 },
  ],
};
```
La primera escena empieza en `t: 0`; cada una dura hasta la siguiente. `titulo` y `subtitulo`, como texto fijo entre comillas. Los nombres de tus constantes dan igual: el archivo va en su propia caja. Si algo está mal escrito, la página dice en qué escena.

## Lo que admite una escena
| Campo | Normal | Para qué |
|---|---|---|
| `t` | | segundo en que empieza |
| `figura` | | nombre de la lista, o una figura hecha con las funciones de abajo |
| `nombre` | | se ve en la lista de escenas de la página y en la hoja de revisión |
| `colores` | | [cuerpo, voz, chispa] en `#rrggbb`. Pintan lo que no sea una pieza, el polvo suelto, la luz de la melodía (voz) y los destellos (chispa) |
| `fondo` | `#05060a` | muy oscuro y teñido; con fondos claros la luz no se ve |
| `entrada` | 3 | segundos en formarse. 1-1,6 si entra de golpe, 3-4 si es suave |
| `orden` | `'azar'` | quién llega antes: `azar`, `trazo` (se dibuja), `subiendo`, `centro`. Con `pareados`: `funde` y `gira` |
| `golpe` | 1 | fuerza del bombo. 0-0,3 en lo íntimo, 1,5 en la cima |
| `brillo` | 1 | todo a la vez, figura y sala |
| `luzSala` | 1 | cuánta de su luz llega a la sala, sin cambiar la figura. 0,3-0,7 suele ir bien |
| `giro` | 0 | radianes por segundo. Multiplícalo por lo que dura la escena: una figura plana a 1,5 se queda de canto |
| `flujo` | .25 | cuánto divagan. 0,02-0,06 en figuras finas |
| `agarre` | 1 | cuánto tiran hacia su sitio. 0,6 es perezoso |
| `vida` | .28 | parte que se suelta de la figura, viaja y vuelve a nacer. Es lo que hace que parezca viva: 0,05-0,1 en siluetas delicadas, 0,3-0,5 en algo que arde o se deshace |
| `estela` | .025 | lo largo de los trazos que dejan al correr, en segundos |
| `deriva` | 1 | cuánto flota sola la cámara. 0,2 para un encuadre casi fijo |
| `mueve` | el de la figura | movimiento de las partes quietas |
| `onda` | | `true` o `{ en: [x, y, z], color, fuerza, t }`: un anillo de luz que nace ahí y barre la sala |
| `camara` | `{ z: 3.4 }` | `x`, `y` (a dónde mira), `z` (distancia, hasta 4,5), `alza` (0 de frente, 1 desde arriba, -0,12 desde abajo, que enseña la cúpula) y `orbita` (rodea la figura, en radianes). Con `z2`, `y2`, `alza2`, `orbita2` va hasta ese valor durante la escena |

**Números que cambian.** Donde va un número (en la escena, en la cámara o en una pieza) puedes poner una lista `[[segundo, valor], …]`, que pasa suave de uno a otro, o una función del segundo: `brillo: [[133.6, 1.5], [136.6, .5]]`, `luz: t => 1 + .8 * golpe('grave', t, .15)`. Los segundos son los de la canción. En las funciones puedes usar `golpe('grave' | 'caja' | 'agudo' | 'melodia', t, loQueTardaEnApagarse)`, `canal('energia' | 'grave' | 'melodia' | 'agudo', t)` (0-1) y `MAPA`, que trae todo el análisis.

## Piezas: cada cosa con su color y su papel
```js
pieza(figura, colores, { luz: 1, mezcla: 0, escala: 1, sitio: [0, 0, 0], giro: 0, gira: 0, mece: 0, cambia: colores2, cuando: [168, 170] })
```
`colores` es uno o varios `#rrggbb`, repartidos a lo largo de la figura (en un árbol, del tronco a las hojas; en la galaxia, del centro afuera). `mezcla: 1` los reparte al azar: bien para agua, arena, piedra o plumaje. Todo lo demás es opcional:
- `luz`: su brillo. A 0 no se ve, así que `luz: [[12, 0], [15, 1.4]]` la hace aparecer.
- `sitio`: cuánto se aparta de donde está. Para que llegue de fuera: `sitio: [[190, [-.1, 1.6, .3]], [200, [0, 0, 0]]]`.
- `escala`, `giro` (radianes por segundo, sobre sí misma), `gira` (inclinación) y `mece` (se balancea como si cayera).
- `cambia` y `cuando`: pasa a otros colores entre esos dos segundos.

Aplica `pieza` a cada parte antes de juntarlas. Tres o cuatro piezas por escena es mucho.

## Combinar
```js
junta([.7, figuraA], [.3, figuraB])          // reparte las partículas; cada parte conserva su movimiento
coloca(figura, { x, y, z, escala, gira, mover: 'quieta' })
```
Lo pequeño necesita pocas partículas (0,04-0,1): si le das más, se quema.
La sala mide de x = -3,6 a 3,6, de y = -1,1 (suelo) a 2,9 (techo) y de z = -3,8 a 5, con columnas en x = ±2,65. La figura principal va bien entre -1,5 y 1,5 de ancho y -0,8 y 1 de alto: si deja aire con el suelo, se ve su reflejo. En vertical, deja lo importante entre -0,7 y 0,7.

## Figuras de la lista
- **Cielo y suelo:** `estrellas` `luna` `mar` (todo el suelo) `orilla` (agua solo al fondo, deja suelo para el reflejo) `ondas` (tres anillos sobre el agua) `lluvia` `galaxia`
- **Cuerpos:** `esfera` `anillos` `espiral` `helice` y `contrahelice` (dos hebras que se cruzan: júntalas con colores distintos) `brasas`
- **Cosas:** `pluma` `flor` `pulmones` `arbol` `llama` `bandada` `pajaro` (uno, grande) `corazon` `pareja` (dos personas juntas, de espaldas)

`mar`, `ondas`, `flor` y `galaxia` ganan mucho con `alza` entre 0,3 y 1. `estrellas`, `lluvia` y `brasas` son fondos, con poca luz.

**Movimientos:** `quieta`, `cae` (baja meciéndose y al final de la escena se posa), `agua` (cada golpe grave es una onda), `late` (crece con el bombo), `respira` (se hincha con el volumen), `vuela`, `llueve`, `galaxia`, `sube`, `llama`.

## Convertir una figura en otra
Las partículas vecinas viajan juntas de una escena a la siguiente sin hacer nada. Si además las dos figuras están hechas con los mismos puntos en el mismo orden, `pareados: true` en la segunda las transforma punto a punto: con `orden: 'funde'`, directamente; con `orden: 'gira'`, dando media vuelta. `pulmones` y `arbol` están hechas así: del revés, unos son el otro.
```js
const forma = k => puntos(r => { const u = r(), a = u * TAU, R = k ? .8 : .8 * (1 + .35 * Math.cos(a * 5)); return [Math.cos(a) * R, Math.sin(a) * R, 0, u]; });
// { figura: forma(0), … }, { figura: forma(1), pareados: true, orden: 'funde', … }: una estrella que se vuelve círculo
```

## Figuras propias
**Un dibujo.** Pinta en blanco en un lienzo de 1000 × 1000 y se convierte en partículas. Es lo mejor para siluetas y objetos:
```js
const casa = dibujo(x => { x.fillRect(300, 500, 400, 300); x.beginPath(); x.moveTo(260, 500); x.lineTo(500, 280); x.lineTo(740, 500); x.fill(); },
  { alto: 2, grosor: .05, borde: .7, mover: 'quieta' });
```
`borde` va de 0 (relleno) a 1 (solo contorno). Para dos cuerpos que se tocan, usa el contorno: rellenos se funden en una mancha.

**Una línea.** `u` va de 0 a 1: `const ola = hilo(u => [u * 3 - 1.5, Math.sin(u * 12) * .3, 0], .02);`

**Ramas** (raíces, rayo, coral): `ramas({ niveles: 9, largo: .42, abre: .42, encoge: .78, desde: [0, -.95, 0], rumbo: Math.PI / 2, semilla: 3 })`

**Letras:** `texto('RESPIRA')`. Con moderación: una palabra corta en un momento clave.

**Cualquier otra cosa.** Una función que da un punto cada vez. `r()` es el azar (0-1), siempre igual entre una carga y otra; no uses `Math.random`:
```js
const tornado = puntos(r => { const u = r(), a = u * 40 + r(), R = .1 + u * .8; return [Math.cos(a) * R, u * 2 - 1, Math.sin(a) * R, u]; }, 'quieta');
```
El cuarto número es el recorrido (0-1): por ahí viaja la luz de la melodía y se reparten los colores, así que haz que siga la forma. Los argumentos siguientes son el movimiento, el centro y la luz (0-1, para apagar un fondo).

## La sala
Junto a `escenas` se puede poner `sala: { pared: '#626f8c', suelo: '#5d6782', oro: '#ffb84d', niebla: 1 }`. Son los colores de la piedra a plena luz: tonos medios, porque la oscuridad ya la pone la falta de luz. `oro` es el metal de las grietas, las molduras y la cúpula: plata `#cfd8e6`, cobre `#e0794a` o cualquier color que cuente algo. `niebla` a 0 deja el aire limpio y a 2-3 lo hace denso; también admite `[[segundo, valor], …]`.
