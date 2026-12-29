# El Taller de Luz

**Dale una canción a dos modelos y deja que cada uno invente su propia historia.**

[Descargar la skill en ZIP](https://raw.githubusercontent.com/Lockyd/el-taller-de-luz/main/descargas/el-taller-de-luz.zip) · [Descargar el archivo .skill](https://raw.githubusercontent.com/Lockyd/el-taller-de-luz/main/descargas/el-taller-de-luz.skill) · [Ver el código](skills/el-taller-de-luz/)

![Caé despacio. Astra imagina un farol suspendido y Opus una luna sobre el agua.](docs/portada.jpg)

En *Caé despacio*, una gota escapa de un farol y teje un capullo. En otra interpretación, una pluma se desprende de la luna. Las dos historias nacen de la misma música y usan el mismo templo en 3D.

La skill analiza la canción completa. Los graves mueven las figuras, la melodía recorre las grietas del templo y los agudos encienden destellos. El modelo decide qué historia contar, dibuja figuras propias y dirige la cámara.

## Pruébala con tu canción

1. **Elige una forma de instalarla.** Los dos archivos de descarga contienen la misma skill. Puedes usarlos sin tener Git instalado.
   - **Claude** · Descarga el ZIP de arriba y súbelo sin descomprimir en **Complementos → Agregar → Cargar complemento**. Si tu menú dice *Personalizar*, sigue la [guía de Claude](https://support.claude.com/es/articles/12512180-usar-habilidades-en-claude).
   - **Codex** · Pega en una conversación el mensaje de instalación que tienes debajo.
   - **Otros asistentes compatibles** · Si aceptan archivos `.skill`, usa esa descarga. Si prefieren carpetas, descomprime el ZIP y utiliza la carpeta `el-taller-de-luz` que contiene `SKILL.md`.
2. **Adjunta tu MP3 o WAV** en una conversación con la skill activada. El asistente necesita poder leer archivos y ejecutar Python. Puedes añadir qué significa la canción para ti o dejar que elija libremente.
3. **Abre el HTML** que te entregue en un navegador con WebGL 2 y pulsa **Empezar**. El espectáculo lleva la música dentro y funciona sin conexión.

### Instalación en Codex

```text
Usa $skill-installer para instalar la skill desde
https://github.com/Lockyd/el-taller-de-luz/tree/main/skills/el-taller-de-luz
Comprueba qué dependencias le faltan a este equipo y ayúdame a prepararlas.
```

### Primer mensaje

> Usa la skill el-taller-de-luz con la canción adjunta. Interprétala libremente. Inventa una historia, crea figuras propias y entrégame el espectáculo completo en un HTML con portada. Revisa las escenas y las transiciones antes de entregarlo.

Para comparar dos interpretaciones, abre dos conversaciones independientes. Usa el mismo audio y el mismo mensaje en ambas. Deja que cada modelo descubra la canción por su cuenta.

## Cómo guardar un vídeo

Abre el HTML desde tu equipo en Chrome o Edge. Pulsa **Grabar vídeo** al inicio del fragmento y vuelve a pulsar al final. Para grabar en vertical, usa una ventana más alta que ancha. La disponibilidad del botón y los formatos de vídeo dependen del navegador.

## Si compartes tu creación

Si te apetece mencionarme cuando la compartas, me hará ilusión. Con una línea en la publicación o en la descripción basta.

> Hecho con El Taller de Luz, creado por [Lockyd](https://github.com/Lockyd).

La mención es **totalmente opcional**. Puedes usar, modificar y compartir la skill gratis, también en proyectos comerciales, con la [licencia MIT-0](LICENSE). El reproductor y los vídeos se quedan sin marcas de agua.

El HTML incluye la canción completa. Antes de compartirlo o publicar un vídeo, asegúrate de tener permiso para usar la música. Las descargas incluyen el motor y una historia de ejemplo. La música y los vídeos de *Caé despacio* se quedan fuera.

<details>
<summary>Requisitos y archivos para quienes quieran explorar el código</summary>

- Para analizar y montar, usa Python 3 con NumPy, SciPy y FFmpeg. Con ffprobe también puedes leer la letra si viene en las etiquetas. Matplotlib permite dibujar el mapa de la canción.
- Para revisar escenas o exportar desde Python, añade Pillow, Playwright y Chrome o Chromium. La exportación puede tardar bastante si el navegador no usa la gráfica.
- Para ver el HTML terminado basta un navegador compatible con WebGL 2 y texturas de coma flotante. Usa solo historias y páginas de confianza. Ejecutan JavaScript y, si el navegador no arranca con su aislamiento habitual, los scripts de revisión y vídeo vuelven a intentarlo sin ese aislamiento.

En un entorno de Python preparado para este proyecto puedes instalar los paquetes con estos comandos. La segunda línea descarga Chromium si lo necesitas. FFmpeg también puede instalarse por separado en el sistema.

```sh
python -m pip install numpy scipy imageio-ffmpeg matplotlib pillow playwright
python -m playwright install chromium
```

En macOS o Linux, si corresponde, sustituye `python` por `python3`.

[Instrucciones de la skill](skills/el-taller-de-luz/SKILL.md) · [Cómo crear figuras](skills/el-taller-de-luz/references/historia.md) · [Historia de ejemplo](skills/el-taller-de-luz/assets/ejemplo.js)

Si cambias las fuentes, ejecuta `python empaquetar.py` desde la raíz y después `python empaquetar.py --comprobar`. Para añadir un archivo nuevo al paquete, inclúyelo en la lista de ese script.

</details>
