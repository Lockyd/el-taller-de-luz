"""Genera dos descargas equivalentes de la skill. Solo usa la biblioteca estándar."""
from pathlib import Path
from io import BytesIO
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo
import argparse

RAIZ = Path(__file__).resolve().parent
NOMBRE = "el-taller-de-luz"
ORIGEN = RAIZ / "skills" / NOMBRE
ARCHIVOS = (
    "SKILL.md", "agents/openai.yaml", "references/historia.md",
    "assets/ejemplo.js", "assets/figuras.js", "assets/motor.js",
    "assets/mp4.js", "assets/pagina.html", "assets/reproductor.js",
    "scripts/_medios.py", "scripts/_navegador.py", "scripts/analizar.py",
    "scripts/montar.py", "scripts/revisar.py", "scripts/video.py",
)


def fuentes():
    archivos = {nombre: ORIGEN / nombre for nombre in ARCHIVOS}
    archivos["LICENSE"] = RAIZ / "LICENSE"
    return {f"{NOMBRE}/{nombre}": ruta.read_bytes() for nombre, ruta in archivos.items()}


def comprimir(contenido):
    datos = BytesIO()
    with ZipFile(datos, "w") as paquete:
        for nombre, archivo in sorted(contenido.items()):
            info = ZipInfo(nombre, date_time=(2026, 1, 1, 0, 0, 0))
            info.create_system = 3
            info.external_attr = 0o100644 << 16
            paquete.writestr(info, archivo, compress_type=ZIP_DEFLATED, compresslevel=9)
    return datos.getvalue()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--comprobar", action="store_true", help="Verifica las descargas sin escribir archivos")
    opciones = parser.parse_args()
    archivos = fuentes()
    datos = comprimir(archivos)
    carpeta = RAIZ / "descargas"
    licencia = ORIGEN / "LICENSE"
    if not opciones.comprobar:
        carpeta.mkdir(exist_ok=True)
        licencia.write_bytes(archivos[f"{NOMBRE}/LICENSE"])
    if not licencia.is_file() or licencia.read_bytes() != archivos[f"{NOMBRE}/LICENSE"]:
        raise SystemExit("La licencia de la skill no coincide con la del repositorio.")
    for extension in ("zip", "skill"):
        destino = carpeta / f"{NOMBRE}.{extension}"
        if not opciones.comprobar:
            destino.write_bytes(datos)
        with ZipFile(destino) as paquete:
            if (len(paquete.namelist()) != len(archivos)
                    or set(paquete.namelist()) != set(archivos)
                    or any(paquete.read(k) != v for k, v in archivos.items())):
                raise SystemExit(f"El contenido de {destino.name} no coincide con los archivos fuente.")
        print(f"{destino.name} · {len(archivos)} archivos comprobados")


if __name__ == "__main__":
    main()
