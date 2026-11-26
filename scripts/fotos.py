# Fotos publicables → img/fotos/<nombre>-<ancho>.{webp,jpg} + img/fotos/fotos.json. NUNCA se amplía.
#   python -I -X utf8 scripts/fotos.py
# Regla dura del encargo:
# - SUYAS (ref/origen/web/): las img_backgrounds_* a 1920×1048, con la nitidez medida (scripts/nitidez.py →
#   ref/raw/nitidez.json): a pantalla completa solo las de cociente ≥ 0,68. Las de galería (img_apartamentos_*_*.jpg,
#   513×264) solo como miniatura, a su tamaño.
# - img_actividades_* son de terceros: NO. actividades_entorno (embalse con piraguas): no se ha podido comprobar que sea
#   de la zona → fuera.
# - Ninguna foto con personas (comprobado a ojo en la hoja de contactos ref/hoja-fondos.jpg).
# También img/og.jpg (1200×630, de la portada).
import json
from pathlib import Path
from PIL import Image

RAIZ = Path(__file__).resolve().parent.parent
SAL = RAIZ / 'img/fotos'; SAL.mkdir(parents=True, exist_ok=True)
WEB = RAIZ / 'ref/origen/web'
NITIDEZ = {r['foto']: r['cociente'] for r in json.loads((RAIZ / 'ref/raw/nitidez.json').read_text(encoding='utf-8'))}
PROHIBIDAS = ('img_actividades_', 'img_backgrounds_actividades_entorno')

GRANDES = {   # nombre: (fondo, anchos, alt)
    'valle': ('laescanda01', [640, 960, 1280, 1600, 1920]),
    'casa-villanueva': ('trasgu03', [480, 800, 1200, 1600]),
    'casa-villanueva-patio': ('villanueva', [480, 800, 1200]),
    'casa-proaza': ('laescanda03', [480, 800, 1200, 1600]),
    'casa-proaza-jardin': ('proaza', [480, 800, 1200]),
    'nuberu': ('nuberu04', [480, 800, 1200]),
    'trasgu': ('trasgu02', [480, 800, 1200]),
    'cuelebre': ('cuelebre01', [480, 800, 1100]),
    'xana': ('xana01', [480, 800, 1200]),
    'mesoria': ('mesoria03', [480, 800, 1200]),
    'pison': ('pison02', [480, 800, 1200]),
    'espigas': ('xana03', [480, 800, 1200]),
    'ventana': ('contacto', [480, 800, 1200]),
}
lista = []

def guardar(nombre, im, anchos, fuente, nitidez=None):
    im = im.convert('RGB'); w0, h0 = im.size; hechos = []
    for w in sorted(set(min(a, w0) for a in anchos)):
        r = im if w == w0 else im.resize((w, round(h0 * w / w0)), Image.LANCZOS)
        r.save(SAL / f'{nombre}-{w}.webp', 'WEBP', quality=80, method=6)
        r.save(SAL / f'{nombre}-{w}.jpg', 'JPEG', quality=82, optimize=True, progressive=True)
        hechos.append(w)
    lista.append({'nombre': nombre, 'ancho': max(hechos), 'alto': round(h0 * max(hechos) / w0), 'anchos': hechos, 'fuente': fuente, 'nitidez': nitidez})
    print(nombre.ljust(26), max(hechos), 'x', round(h0 * max(hechos) / w0), hechos, nitidez or '')

for nombre, (fondo, anchos) in GRANDES.items():
    f = f'img_backgrounds_{fondo}.jpg'
    assert not f.startswith(PROHIBIDAS)
    n = NITIDEZ[fondo + '.jpg']
    if max(anchos) >= 1600:
        assert n >= 0.68, f'{f}: cociente {n}, no aguanta a pantalla completa'
    guardar(nombre, Image.open(WEB / f), anchos, f, n)

# galerías por estancia: las miniaturas de su web, a su tamaño (513 px) y nunca ampliadas
GALERIAS = json.loads((RAIZ / 'data/fotos.json').read_text(encoding='utf-8'))
for apto, estancias in GALERIAS['apartamentos'].items():
    for e in estancias:
        f = WEB / e['fichero']
        guardar(e['foto'], Image.open(f), [513], e['fichero'])

(SAL / 'fotos.json').write_text(json.dumps(lista, ensure_ascii=False, indent=1), encoding='utf-8')
vivos = {f'{d["nombre"]}-{w}.{e}' for d in lista for w in d['anchos'] for e in ('webp', 'jpg')} | {'fotos.json'}
for p in SAL.iterdir():
    if p.name not in vivos:
        p.unlink(); print('  fuera', p.name)
# og:image: el valle, 1200×630 (recorte centrado un poco arriba: las peñas y las casas)
im = Image.open(WEB / 'img_backgrounds_laescanda01.jpg').convert('RGB')
w, h = im.size; alto = round(w * 630 / 1200); y = round((h - alto) * 0.45)
im.crop((0, y, w, y + alto)).resize((1200, 630), Image.LANCZOS).save(RAIZ / 'img/og.jpg', 'JPEG', quality=84, optimize=True)
print('→ img/fotos/fotos.json, img/og.jpg')
