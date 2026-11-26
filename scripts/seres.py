# Los cuatro seres y el logo, CALCADOS de sus PNG (no reinterpretados): oro sobre pizarra con blanco en ojos y dientes.
#   python -I -X utf8 scripts/seres.py   → partes/seres.svg (un <symbol> por ser), partes/logo.svg,
#                                          data/seres.json (cajas) y ref/raw/seres-comprobacion.png (original | calco)
# Cómo: cada PNG se amplía ×8 (LANCZOS) con un desenfoque leve, cada píxel va al color más cercano de los tres de la
# marca (pizarra, oro, blanco) y cada máscara se traza con potrace (potracer: hay que pasarle el FONDO, ver memoria
# «Tubería de trazos de pluma»). Además, la silueta: oro ∪ blanco con los huecos rellenos, que se pinta en pizarra
# debajo para que el ser sea, como en su dibujo, oro sobre pizarra aunque vaya encima de una foto.
# El recorte entre el dibujo y su frase se mide por filas vacías (no a ojo).
import json
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter, ImageDraw
from scipy import ndimage
import potrace

RAIZ = Path(__file__).resolve().parent.parent
WEB = RAIZ / 'ref/origen/web'
PIZ = np.array([46, 52, 62.]); ORO = np.array([194, 141, 44.]); BLA = np.array([255, 255, 255.])
E = 4  # ampliación (×4 da el mismo dibujo con la mitad de nodos que ×8)

def fmt(v):
    return ('%.1f' % v).rstrip('0').rstrip('.')

def trazar(mask, escala, dx=0, dy=0, alphamax=1.0, tol=1.2):
    """mask: bool (True = tinta) a ×E. Devuelve un 'd' de SVG en las coordenadas del PNG original."""
    if not mask.any():
        return ''
    bm = potrace.Bitmap(~mask)  # potracer invierte: se le pasa el fondo
    p = bm.trace(turdsize=E * 2, alphamax=alphamax, opticurve=True, opttolerance=tol)
    k = 1 / escala
    out = []
    for c in p:
        sp = c.start_point
        d = [f'M{fmt(sp.x * k - dx)} {fmt(sp.y * k - dy)}']
        for s in c.segments:
            if s.is_corner:
                d.append(f'L{fmt(s.c.x * k - dx)} {fmt(s.c.y * k - dy)}L{fmt(s.end_point.x * k - dx)} {fmt(s.end_point.y * k - dy)}')
            else:
                d.append(f'C{fmt(s.c1.x * k - dx)} {fmt(s.c1.y * k - dy)} {fmt(s.c2.x * k - dx)} {fmt(s.c2.y * k - dy)} {fmt(s.end_point.x * k - dx)} {fmt(s.end_point.y * k - dy)}')
        out.append(''.join(d) + 'Z')
    return ''.join(out)

def clasificar(rgb):
    """rgb float (h,w,3) → índice del color más cercano: 0 pizarra, 1 oro, 2 blanco"""
    d = np.stack([np.linalg.norm(rgb - c, axis=2) for c in (PIZ, ORO, BLA)])
    return d.argmin(0)

def caja_dibujo(png):
    """Filas y columnas del dibujo (sin la frase ni el nombre): el primer bloque de filas con tinta, cortando en la
    primera racha de 4 filas vacías, dentro del marco (se ignora el borde blanco redondeado de la tarjeta)."""
    a = np.asarray(png.convert('RGB')).astype(float)
    k = clasificar(a)
    tinta = (k > 0)
    tinta[:12, :] = False; tinta[-12:, :] = False; tinta[:, :12] = False; tinta[:, -12:] = False
    filas = tinta.sum(1) > 0
    ys = np.where(filas)[0]
    y0 = ys[0]; y = y0; vacias = 0
    while y < len(filas):
        vacias = 0 if filas[y] else vacias + 1
        if vacias >= 4:
            break
        y += 1
    y1 = y - vacias
    cols = np.where(tinta[y0:y1 + 1].sum(0) > 0)[0]
    return int(cols[0]), int(y0), int(cols[-1]), int(y1)

def pasar(rgb_png, margen=3):
    x0, y0, x1, y1 = caja_dibujo(rgb_png)
    x0 -= margen; y0 -= margen; x1 += margen; y1 += margen
    rec = rgb_png.convert('RGB').crop((x0, y0, x1 + 1, y1 + 1))
    w, h = rec.size
    big = rec.resize((w * E, h * E), Image.LANCZOS).filter(ImageFilter.GaussianBlur(0.9))
    k = clasificar(np.asarray(big).astype(float))
    oro = k == 1; bla = k == 2
    sil = ndimage.binary_fill_holes(oro | bla)
    sil = ndimage.binary_dilation(sil, iterations=2)  # que la pizarra asome un pelo por fuera del oro (sin rendija)
    return {'w': w, 'h': h, 'caja': [x0, y0, x1, y1],
            'silueta': trazar(sil, E), 'oro': trazar(oro, E), 'blanco': trazar(bla, E)}

SERES = ['nuberu', 'trasgu', 'cuelebre', 'xana']
datos = {}
simbolos = []
for s in SERES:
    r = pasar(Image.open(WEB / f'img_apartamentos_{s}.png'))
    datos[s] = {'w': r['w'], 'h': r['h'], 'caja': r['caja']}
    simbolos.append(f'<symbol id="ser-{s}" viewBox="0 0 {r["w"]} {r["h"]}"><path class="ser__fondo" d="{r["silueta"]}"/><path class="ser__oro" d="{r["oro"]}"/><path class="ser__blanco" d="{r["blanco"]}"/></symbol>')
    print(s, r['w'], 'x', r['h'], 'caja', r['caja'], 'bytes', len(r['silueta']) + len(r['oro']) + len(r['blanco']))

(RAIZ / 'partes').mkdir(exist_ok=True)
(RAIZ / 'partes/seres.svg').write_text(
    '<!-- Los cuatro seres de sus dibujos, calcados de img_apartamentos_*.png (scripts/seres.py): no editar a mano. -->\n'
    '<svg class="sprite" width="0" height="0" aria-hidden="true" focusable="false">\n' + '\n'.join(simbolos) + '\n</svg>\n', encoding='utf-8')

# ---------- el logo: tejado a línea y dos espigas (oro) + LA ESCANDA, raya y APARTAMENTOS RURALES (pizarra) ----------
logo = Image.open(WEB / 'img_logo.png').convert('RGBA')
L = np.asarray(logo).astype(float)
alfa = L[:, :, 3] / 255
k = clasificar(L[:, :, :3])
cob_oro = np.where(k == 1, alfa, 0); cob_piz = np.where(k == 0, alfa, 0)
H, W = alfa.shape
def amplia(c):
    im = Image.fromarray((c * 255).astype(np.uint8)).resize((W * E, H * E), Image.LANCZOS).filter(ImageFilter.GaussianBlur(0.9))
    return np.asarray(im) > 127
m_oro = amplia(cob_oro); m_piz = amplia(cob_piz)
ys = np.where(cob_oro.sum(1) > 0)[0]; ys2 = np.where(cob_piz.sum(1) > 0)[0]
xs = np.where((cob_oro + cob_piz).sum(0) > 0)[0]
lx0, ly0, lx1, ly1 = int(xs[0]) - 1, int(min(ys[0], ys2[0])) - 1, int(xs[-1]) + 1, int(max(ys[-1], ys2[-1])) + 1
d_oro = trazar(m_oro, E, lx0, ly0, alphamax=0.9, tol=0.9)
d_piz = trazar(m_piz, E, lx0, ly0, alphamax=0.9, tol=0.9)
LW, LH = lx1 - lx0, ly1 - ly0
# la marca sola (tejado + espigas): de la fila 0 a la última fila de oro
my1 = int(ys[-1]) + 2 - ly0
(RAIZ / 'partes/logo.svg').write_text(
    f'<svg class="logo" viewBox="0 0 {LW} {LH}" role="img" aria-label="La Escanda, apartamentos rurales" focusable="false"><path class="logo__oro" d="{d_oro}"/><path class="logo__letras" d="{d_piz}"/></svg>\n', encoding='utf-8')
datos['logo'] = {'w': LW, 'h': LH, 'marcaAlto': my1}
(RAIZ / 'data').mkdir(exist_ok=True)
(RAIZ / 'data/seres.json').write_text(json.dumps(datos, indent=1), encoding='utf-8')
print('logo', LW, 'x', LH, 'marca', my1, 'bytes', len(d_oro) + len(d_piz))

# ---------- comprobación: el original y el calco pintado, lado a lado (para mirarla, no se publica) ----------
def pintar(d, w, h, esc, color, im, ox):
    dr = ImageDraw.Draw(im)
    # aplanar béziers a polígonos; evenodd aproximado: cada subtrayecto se pinta con XOR sobre una máscara
    import re
    mask = Image.new('1', (int(w * esc), int(h * esc)), 0)
    for sub in re.findall(r'M[^M]+', d):
        toks = re.findall(r'[MLCZ]|-?[\d.]+', sub)
        pts = []; i = 0; cur = None; cmd = None
        while i < len(toks):
            t = toks[i]
            if t in 'MLCZ':
                cmd = t; i += 1
                if t == 'Z': break
                continue
            if cmd in ('M', 'L'):
                cur = (float(toks[i]), float(toks[i + 1])); pts.append(cur); i += 2
            elif cmd == 'C':
                c1 = (float(toks[i]), float(toks[i + 1])); c2 = (float(toks[i + 2]), float(toks[i + 3])); e = (float(toks[i + 4]), float(toks[i + 5]))
                for n in range(1, 9):
                    tt = n / 8
                    pts.append(tuple((1 - tt) ** 3 * cur[j] + 3 * (1 - tt) ** 2 * tt * c1[j] + 3 * (1 - tt) * tt * tt * c2[j] + tt ** 3 * e[j] for j in range(2)))
                cur = e; i += 6
        if len(pts) > 2:
            m2 = Image.new('1', mask.size, 0)
            ImageDraw.Draw(m2).polygon([(x * esc, y * esc) for x, y in pts], fill=1)
            mask = Image.fromarray(np.logical_xor(np.asarray(mask), np.asarray(m2)))
    im.paste(Image.new('RGB', mask.size, color), (ox, 0), mask)

esc = 3
filas = []
for s in SERES:
    org = Image.open(WEB / f'img_apartamentos_{s}.png').convert('RGB').crop(tuple(datos[s]['caja'][:2] + [datos[s]['caja'][2] + 1, datos[s]['caja'][3] + 1]))
    w, h = org.size
    lienzo = Image.new('RGB', (w * esc * 2 + 20, h * esc), (200, 200, 200))
    lienzo.paste(org.resize((w * esc, h * esc), Image.NEAREST), (0, 0))
    lienzo.paste(Image.new('RGB', (w * esc, h * esc), (120, 140, 120)), (w * esc + 20, 0))
    txt = (RAIZ / 'partes/seres.svg').read_text(encoding='utf-8')
    import re
    sym = re.search(rf'<symbol id="ser-{s}"[^>]*>(.*?)</symbol>', txt).group(1)
    for clase, color in (('fondo', (46, 52, 62)), ('oro', (194, 141, 44)), ('blanco', (255, 255, 255))):
        d = re.search(rf'class="ser__{clase}" d="([^"]*)"', sym).group(1)
        pintar(d, w, h, esc, color, lienzo, w * esc + 20)
    filas.append(lienzo)
alto = sum(f.size[1] + 20 for f in filas); ancho = max(f.size[0] for f in filas)
hoja = Image.new('RGB', (ancho, alto), (255, 255, 255)); y = 0
for f in filas:
    hoja.paste(f, (0, y)); y += f.size[1] + 20
(RAIZ / 'ref/raw').mkdir(parents=True, exist_ok=True)
hoja.save(RAIZ / 'ref/raw/seres-comprobacion.png')
lg = Image.new('RGB', (LW * 2 * 2 + 20, LH * 2), (255, 255, 255))
lg.paste(Image.alpha_composite(Image.new('RGBA', logo.size, (255, 255, 255, 255)), logo).convert('RGB').crop((lx0, ly0, lx1, ly1)).resize((LW * 2, LH * 2)), (0, 0))
pintar(d_oro, LW, LH, 2, (194, 141, 44), lg, LW * 2 + 20)
pintar(d_piz, LW, LH, 2, (46, 52, 62), lg, LW * 2 + 20)
lg.save(RAIZ / 'ref/raw/logo-comprobacion.png')
print('→ partes/seres.svg, partes/logo.svg, data/seres.json; comprobación en ref/raw/*-comprobacion.png')
