# «De casa a casa por la Senda» · datos del 3D de La Escanda (Villanueva → Proaza por la Senda del Oso).
# Antes: python -I -X utf8 scripts/lugar-senda.py (hace data/lugar-senda.json y baja el MDT).
# Salida: img/lugar/ (alturas en PNG, ortofotos y el mapa del plan B en WebP) y data/lugar-escena.json (la escena).
#
# Coordenadas locales en metros desde el centro de la Senda (el centro de la caja de la ruta): x al este, z al sur,
# y = altura del MDT sobre el nivel del mar, A ESCALA REAL (sin exagerar).
# Alturas en PNG RGB: (R*256 + G) / 10 − 100 = metros.
#
# Uso: python -I -X utf8 scripts/lugar-datos.py [carpeta-de-comprobación]
import json, math, runpy, sys, time, pathlib
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage

C = runpy.run_path(str(pathlib.Path(__file__).with_name('lugar-comun.py')))
R, CACHE, DATA, bajar, altura_geo = C['R'], C['CACHE'], C['DATA'], C['bajar'], C['altura_geo']
OUT = R / 'img' / 'lugar'; OUT.mkdir(parents=True, exist_ok=True)
for f in OUT.iterdir():
    f.unlink()                                             # se rehace entero: nada de ficheros viejos
SEN = json.loads((DATA / 'lugar-senda.json').read_text(encoding='utf-8'))
RUTA = np.array(SEN['ruta'])                               # lon, lat, cota, km
LAT0 = round(float((RUTA[:, 1].min() + RUTA[:, 1].max()) / 2), 5); LON0 = round(float((RUTA[:, 0].min() + RUTA[:, 0].max()) / 2), 5)
KX = 111320 * math.cos(math.radians(LAT0)); KZ = 110950
def loc(lat, lon): return ((np.asarray(lon) - LON0) * KX, (LAT0 - np.asarray(lat)) * KZ)
def geo(x, z): return (LAT0 - np.asarray(z) / KZ, LON0 + np.asarray(x) / KX)

rx, rz = loc(RUTA[:, 1], RUTA[:, 0]); rkm = RUTA[:, 3]; S_TOT = float(rkm[-1])
print(f'origen {LAT0}, {LON0} · ruta de {S_TOT:.3f} km · x {rx.min():.0f}..{rx.max():.0f} · z {rz.min():.0f}..{rz.max():.0f}')
TES = 250.0
r_ = lambda v, f: f(v / TES) * TES
BL = 750.0                                                   # bloques de ortofoto: la caja es múltiplo de 750 m
r7 = lambda v, f: f(v / BL) * BL
X0, X1 = r7(rx.min() - 1500, math.floor), r7(rx.max() + 1500, math.ceil)
Z0, Z1 = r7(rz.min() - 1500, math.floor), r7(rz.max() + 1500, math.ceil)
SX0, SX1 = r_(rx.min() - 350, math.floor), r_(rx.max() + 350, math.ceil)       # caja fina (5 m) de la Senda
SZ0, SZ1 = r_(rz.min() - 350, math.floor), r_(rz.max() + 350, math.ceil)
LEJOS = (X0 - 16000, X1 + 16000, Z0 - 16000, Z1 + 16000)
print(f'caja {X1 - X0:.0f} × {Z1 - Z0:.0f} m · caja fina {SX1 - SX0:.0f} × {SZ1 - SZ0:.0f} m · lejos {LEJOS[1] - LEJOS[0]:.0f} m')


def alt_xz(x, z):
    x = np.asarray(x, np.float64); z = np.asarray(z, np.float64)
    la, lo = geo(x, z)
    return altura_geo(la, lo).reshape(x.shape)


def H(x, z): return float(alt_xz(np.array([x]), np.array([z]))[0])


def png_alturas(h, nombre, paso=0.1):
    h = np.round(h / paso) * paso
    v = np.clip(np.round((h + 100.0) * 10), 0, 65535).astype(np.uint16)
    rgb = np.stack([(v >> 8).astype(np.uint8), (v & 255).astype(np.uint8), np.zeros_like(v, np.uint8)], -1)
    Image.fromarray(rgb, 'RGB').save(OUT / nombre, optimize=True)


rasters = {}
def raster(nombre, x0, x1, z0, z1, paso, prec=0.1, suav=0):
    xs = np.linspace(x0, x1, int(round((x1 - x0) / paso)) + 1); zs = np.linspace(z0, z1, int(round((z1 - z0) / paso)) + 1)
    Xg, Zg = np.meshgrid(xs, zs)
    h = alt_xz(Xg, Zg)
    if suav: h = ndimage.gaussian_filter(h, suav)
    assert not np.isnan(h).any(), 'huecos en el MDT de ' + nombre
    archivo = f'alturas-{nombre}.png'
    png_alturas(h, archivo, prec)
    rasters[nombre] = {'x0': x0, 'z0': z0, 'x1': x1, 'z1': z1, 'w': Xg.shape[1], 'h': Xg.shape[0], 'archivo': archivo}
    print('alturas', nombre, Xg.shape[1], 'x', Xg.shape[0], f'{h.min():.0f}-{h.max():.0f} m', (OUT / archivo).stat().st_size // 1024, 'KB')
    return h


HV = raster('valle', X0, X1, Z0, Z1, 10.0)
raster('valle20', X0, X1, Z0, Z1, 20.0, suav=0.4)
raster('senda', SX0, SX1, SZ0, SZ1, 5.0)
hl = raster('lejos', *LEJOS, 250.0, 0.5, suav=0.5)
a = int(math.floor((X0 - LEJOS[0]) / 250)) + 1; b = int(math.ceil((X1 - LEJOS[0]) / 250)) - 1
c = int(math.floor((Z0 - LEJOS[2]) / 250)) + 1; d = int(math.ceil((Z1 - LEJOS[2]) / 250)) - 1
rasters['lejos']['hueco'] = [a, c, b, d]

# ------------------------------------------------------------------ ortofotos (WMTS del PNOA)
def wmts_caja(x0, x1, z0, z1, zoom, W, Hh, nombre):
    (N, O), (S, E) = geo(x0, z0), geo(x1, z1)
    return C['wmts_geo'](float(N), float(S), float(O), float(E), zoom, W, Hh, nombre)


def webp(im, nombre, q):
    im.save(OUT / nombre, quality=q, method=6)


orto = {}
base = wmts_caja(X0, X1, Z0, Z1, 15, 1024, int(round(1024 * (Z1 - Z0) / (X1 - X0))), 'pnoa-base')
webp(base, 'orto-base.webp', 66)
orto['base'] = {'x0': X0, 'z0': Z0, 'x1': X1, 'z1': Z1, 'archivo': 'orto-base.webp'}
# bloques de 750 m × 750 m a ~0,73 m/px (1,46 en el móvil) los que quedan a menos de 600 m de la Senda
NBX, NBZ = int(round((X1 - X0) / BL)), int(round((Z1 - Z0) / BL))
dens = np.arange(0, S_TOT, 0.01); dx_ = np.interp(dens, rkm, rx); dz_ = np.interp(dens, rkm, rz)
bloques = []
for j in range(NBZ):
    for i in range(NBX):
        bx0, bz0 = X0 + i * BL, Z0 + j * BL
        dd = np.hypot(np.clip(dx_, bx0, bx0 + BL) - dx_, np.clip(dz_, bz0, bz0 + BL) - dz_)
        k = int(dd.argmin())
        bb = {'i': i, 'j': j, 'x0': bx0, 'z0': bz0, 'x1': bx0 + BL, 'z1': bz0 + BL, 'dist': round(float(dd[k])), 'km': round(float(dens[k]), 2)}
        if dd[k] < 600:
            im = wmts_caja(bx0, bx0 + BL, bz0, bz0 + BL, 18, 1024, 1024, f'pnoa-b{i}-{j}')
            webp(im, f'orto-b{i}-{j}-1024.webp', 66); webp(im.resize((512, 512), Image.LANCZOS), f'orto-b{i}-{j}-512.webp', 70)
            bb['archivos'] = {'alta': f'orto-b{i}-{j}-1024.webp', 'baja': f'orto-b{i}-{j}-512.webp'}
        bloques.append(bb)
print('bloques con ortofoto propia:', sum(1 for b_ in bloques if 'archivos' in b_), 'de', len(bloques), f'({NBX} × {NBZ})')
orto['bloques'] = bloques; orto['nbx'] = NBX; orto['nbz'] = NBZ
lej = wmts_caja(*LEJOS, 11, 768, int(round(768 * (LEJOS[3] - LEJOS[2]) / (LEJOS[1] - LEJOS[0]))), 'pnoa-lejos')
la_ = np.asarray(lej, np.float32); ba_ = np.asarray(base, np.float32)
la_ = (la_ - la_.reshape(-1, 3).mean(0)) / (la_.reshape(-1, 3).std(0) + 1e-3) * ba_.reshape(-1, 3).std(0) + ba_.reshape(-1, 3).mean(0)
g_ = la_.mean(-1, keepdims=True); la_ = g_ + (la_ - g_) * 0.82
webp(Image.fromarray(np.clip(la_, 0, 255).astype(np.uint8)), 'orto-lejos.webp', 66)
orto['lejos'] = {'x0': LEJOS[0], 'z0': LEJOS[2], 'x1': LEJOS[1], 'z1': LEJOS[3], 'archivo': 'orto-lejos.webp'}

# ------------------------------------------------------------------ las casas y los pueblos (Catastro)
CERCA = 160.0                 # ortofoto de detalle de cada casa: ±160 m a ~0,31 m/px (z19)
casas = {}; edificios = []
for clave in ('villanueva', 'proaza'):
    cs = SEN['casas'][clave]
    cx, cz = (float(v) for v in loc(cs['lat'], cs['lon']))
    (S_, O_), (N_, E_) = geo(cx - 230, cz + 230), geo(cx + 230, cz - 230)
    bp = C['poligonos'](C['wfs_bu']('BU:BuildingPart', float(S_), float(O_), float(N_), float(E_), f'bp-pueblo-{clave}.xml'))
    rc = cs['catastro']
    mias = [b for b in bp if b['id'].startswith(rc)]
    principal = max(mias, key=lambda b: C['area']([tuple(float(t) for t in loc(la, lo)) for la, lo in b['anillos'][0]]))
    pts = [tuple(float(t) for t in loc(la, lo)) for la, lo in principal['anillos'][0]][:-1]
    rc_ = C['rect_orientado'](pts)
    # la cara que da a la foto: Villanueva, la caja de madera al suroeste; Proaza, las galerías a la calle (sureste)
    quiere = np.array([-1.0, 1.0]) if clave == 'villanueva' else np.array([1.0, 1.0])
    quiere /= np.linalg.norm(quiere)
    ca, sa = math.cos(rc_['ang']), math.sin(rc_['ang'])
    caras = [(np.array([-sa, ca]), rc_['lv']), (np.array([sa, -ca]), rc_['lv']), (np.array([ca, sa]), rc_['lu']), (np.array([-ca, -sa]), rc_['lu'])]
    n_, _ = max(caras, key=lambda c_: float(c_[0] @ quiere))
    ancho = rc_['lu'] if abs(n_ @ np.array([ca, sa])) < 0.5 else rc_['lv']        # largo de la cara de la foto
    fondo = rc_['lv'] if ancho == rc_['lu'] else rc_['lu']
    ry = math.atan2(-n_[0], -n_[1])          # rotation.y de three.js: el −z local mira a n_
    suelo = alt_xz(np.array([p[0] for p in pts]), np.array([p[1] for p in pts]))
    ox, oz = rc_['cx'], rc_['cz']
    delante = H(ox + n_[0] * (fondo / 2 + 6), oz + n_[1] * (fondo / 2 + 6))
    casas[clave] = {'x': round(ox, 2), 'z': round(oz, 2), 'ry': round(ry, 4), 'ancho': round(ancho, 2), 'fondo': round(fondo, 2),
                    'suelo': round(float(suelo.min()), 2), 'sueloMax': round(float(suelo.max()), 2), 'sueloDelante': round(delante, 2),
                    'cara': [round(float(n_[0]), 4), round(float(n_[1]), 4)], 'catastro': rc, 'pisos': principal['pisos'],
                    'rumboCara': round((math.degrees(math.atan2(n_[0], -n_[1])) + 360) % 360, 1)}
    print(clave, casas[clave])
    # la ortofoto de detalle, sin los tejados de lo que va en 3D (relleno por convolución normalizada)
    oc_im = wmts_caja(ox - CERCA, ox + CERCA, oz - CERCA, oz + CERCA, 19, 1024, 1024, f'pnoa-casa-{clave}-z19')
    oc = np.asarray(oc_im, np.float32); CW = oc_im.width
    a_px = lambda x, z: ((np.asarray(x) - ox + CERCA) / (2 * CERCA) * CW, (np.asarray(z) - oz + CERCA) / (2 * CERCA) * CW)
    mascara = Image.new('L', (CW, CW), 0); dm = ImageDraw.Draw(mascara)
    for b_ in bp:
        if not b_['anillos']: continue
        pp = [tuple(float(t) for t in loc(la, lo)) for la, lo in b_['anillos'][0]]
        if pp[0] == pp[-1]: pp = pp[:-1]
        if len(pp) < 3: continue
        es_mia = b_['id'].startswith(rc)
        if C['area'](pp) < 6 and not es_mia: continue
        mx, mz = np.mean(pp, 0)
        if abs(mx - ox) > 230 or abs(mz - oz) > 230: continue
        if abs(mx - ox) < CERCA and abs(mz - oz) < CERCA:
            for dz in (0.0, -1.0, -2.0):
                dm.polygon([tuple(map(float, a_px(x, z + dz))) for x, z in pp], fill=255)
        if es_mia: continue
        # color del tejado: la mediana de la ortofoto de detalle (o de la base, fuera)
        col = np.array([140, 98, 80], np.float32)
        if abs(mx - ox) < CERCA - 10 and abs(mz - oz) < CERCA - 10:
            mk = Image.new('L', (CW, CW), 0); ImageDraw.Draw(mk).polygon([tuple(map(float, a_px(x, z - 1.0))) for x, z in pp], fill=255)
            mkA = ndimage.binary_erosion(np.asarray(mk) > 0, iterations=3)
            if mkA.sum() > 30: col = np.median(oc[mkA], 0)
        sl = alt_xz(np.array([p[0] for p in pp]), np.array([p[1] for p in pp]))
        edificios.append({'id': b_['id'], 'pueblo': clave, 'pisos': b_['pisos'] or 1, 'anillo': [[round(x, 2), round(z, 2)] for x, z in pp],
                          'rect': {k: float(v) for k, v in C['rect_orientado'](pp).items()}, 'suelo': round(float(sl.min()), 2), 'sueloMax': round(float(sl.max()), 2),
                          'tejado': '#%02x%02x%02x' % tuple(int(v) for v in np.clip(col, 0, 255)), 'area': round(C['area'](pp), 1)})
    m = ndimage.binary_dilation(np.asarray(mascara) > 0, iterations=3)
    a2 = oc.copy(); peso = (~m).astype(np.float32)
    for sigma in (3, 6, 12, 24):
        num = np.stack([ndimage.gaussian_filter(a2[..., k] * peso, sigma) for k in range(3)], -1)
        den = ndimage.gaussian_filter(peso, sigma)[..., None]
        hueco = m & (den[..., 0] > 0.15)
        a2[hueco] = (num / np.maximum(den, 1e-4))[hueco]; peso = np.maximum(peso, hueco.astype(np.float32)); m = m & ~hueco
    im2 = Image.fromarray(np.clip(a2, 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.35))
    webp(im2, f'orto-{clave}-1024.webp', 72); webp(im2.resize((512, 512), Image.LANCZOS), f'orto-{clave}-512.webp', 74)
    orto[clave] = {'x0': ox - CERCA, 'z0': oz - CERCA, 'x1': ox + CERCA, 'z1': oz + CERCA, 'archivos': {'alta': f'orto-{clave}-1024.webp', 'baja': f'orto-{clave}-512.webp'}}
print('edificios de los dos pueblos en 3D:', len(edificios))

# ------------------------------------------------------------------ la Senda y los hitos en la escena
PASO = 4.0
sk = np.arange(0, S_TOT * 1000 + PASO, PASO) / 1000; sk[-1] = S_TOT
cinta = [[round(float(x), 2), round(float(z), 2), round(float(k), 4)] for x, z, k in zip(np.interp(sk, rkm, rx), np.interp(sk, rkm, rz), sk)]
hitos = []
for h in SEN['hitos']:
    x, z = (float(v) for v in loc(h['lat'], h['lon']))
    hitos.append({'nombre': h['nombre'], 'km': h['km'], 'tipo': h['tipo'], 'cota': h['cota'], 'x': round(x, 1), 'z': round(z, 1), 'y': round(H(x, z), 1),
                  'detalle': h.get('detalle', ''), 'aMetros': h.get('aMetros')})
# los hitos guardan el punto de la Senda; los de «enfrente» (al otro lado del río) llevan además su sitio real
import xml.etree.ElementTree as ET
root = ET.parse(CACHE / 'osm-corredor.osm').getroot()
NOD = {n.get('id'): (float(n.get('lat')), float(n.get('lon'))) for n in root.iter('node')}
WAY = {w.get('id'): [nd.get('ref') for nd in w.findall('nd')] for w in root.iter('way')}
for h, h0 in zip(hitos, SEN['hitos']):
    if h0['tipo'] != 'enfrente': continue
    t, i = h0['osm'].split('/')
    pts = [NOD[i]] if t == 'node' else [NOD[n] for n in WAY[i] if n in NOD]
    la = sum(p[0] for p in pts) / len(pts); lo = sum(p[1] for p in pts) / len(pts)
    x, z = (float(v) for v in loc(la, lo)); h['donde'] = [round(x, 1), round(H(x, z), 1), round(z, 1)]

# ------------------------------------------------------------------ el raíl de la cámara
# p 0 → P_SALE: la casa de Villanueva.  P_SALE → P_LLEGA: sobre la Senda (km 0 → final).  P_LLEGA → 1: la casa de Proaza.
P_SALE, P_LLEGA = 0.12, 0.90
ds = 2.0
s = np.arange(-600, S_TOT * 1000 + 600 + ds, ds)
sx = np.interp(s, rkm * 1000, rx); sz = np.interp(s, rkm * 1000, rz)
def rumbo_medio(a_, b_):
    v = np.array([np.interp(b_, rkm * 1000, rx) - np.interp(a_, rkm * 1000, rx), np.interp(b_, rkm * 1000, rz) - np.interp(a_, rkm * 1000, rz)]); return v / np.hypot(*v)
d_ini = rumbo_medio(0, 250); d_fin = rumbo_medio(S_TOT * 1000 - 200, S_TOT * 1000)
antes = s < 0; desp = s > S_TOT * 1000
sx[antes] = rx[0] + d_ini[0] * s[antes]; sz[antes] = rz[0] + d_ini[1] * s[antes]
sx[desp] = rx[-1] + d_fin[0] * (s[desp] - S_TOT * 1000); sz[desp] = rz[-1] + d_fin[1] * (s[desp] - S_TOT * 1000)
gs = lambda v, sig: ndimage.gaussian_filter1d(v, sig / ds, mode='nearest')
ax_, az_ = gs(sx, 70), gs(sz, 70)                          # la Senda suavizada (las curvas no marean)
ii = np.arange(len(s)); cl = lambda k: np.clip(k, 0, len(s) - 1)
dxv = ax_[cl(ii + 40)] - ax_[cl(ii - 40)]; dzv = az_[cl(ii + 40)] - az_[cl(ii - 40)]
nn = np.hypot(dxv, dzv); dxv /= nn; dzv /= nn
ATRAS, ALTO, DELANTE = 95.0, 34.0, 170.0
camx = gs(ax_ - ATRAS * dxv, 60); camz = gs(az_ - ATRAS * dzv, 60)
k_del = int(DELANTE / ds)
mirx = ax_[cl(ii + k_del)]; mirz = az_[cl(ii + k_del)]
suelo_ruta = np.interp(s, rkm * 1000, RUTA[:, 2])            # la cota de la vía (suavizada, sin el fondo del río en los puentes)
suelo_ruta[antes] = RUTA[0, 2]; suelo_ruta[desp] = RUTA[-1, 2]
miry = gs(suelo_ruta, 60)[cl(ii + k_del)] + 4
tope = np.full(len(s), -1e9)
for ddx, ddz in [(0, 0)] + [(40 * math.cos(t), 40 * math.sin(t)) for t in np.linspace(0, 2 * math.pi, 8, endpoint=False)]:
    tope = np.maximum(tope, alt_xz(camx + ddx, camz + ddz))
camy = np.maximum(gs(suelo_ruta, 80) + ALTO, tope + 22)
for vuelta in range(20):                                   # la marca del punto actual tiene que verse
    malo = np.zeros(len(s), bool)
    for t in np.linspace(0.08, 0.86, 22):                 # hasta 14 m de la marca (la ladera de al lado no cuenta)
        lx = camx + (sx - camx) * t; lz = camz + (sz - camz) * t; ly = camy + (suelo_ruta + 3 - camy) * t
        malo |= alt_xz(lx, lz) > ly - 1
    malo &= (s >= 0) & (s <= S_TOT * 1000)                 # fuera de la Senda (las prolongaciones rectas) no cuenta
    if not malo.any(): break
    camy = camy + 6 * ndimage.maximum_filter1d(malo.astype(float), 31)
print('  raíl: puntos con la Senda tapada tras subir la cámara:', int(malo.sum()), '(vueltas:', vuelta + 1, ')')
camy = gs(ndimage.maximum_filter1d(camy, 31), 60)
i_de = lambda mm: int(np.clip(round((mm - s[0]) / ds), 0, len(s) - 1))

claves = []
# --- Villanueva: delante de la caja de madera, desde la terraza (como su foto «villanueva»), y vuelta por el oeste hasta
#     quedar detrás del arranque de la Senda
V = casas['villanueva']; cv = np.array(V['cara']); yv = V['sueloDelante']
def alrededor(c_, rumbo_desde, dist, alto, mira_alto):
    """cámara a `dist` m de la casa en la dirección `rumbo_desde` (grados desde el norte), mirando a la casa."""
    r = math.radians(rumbo_desde); x = c_['x'] + math.sin(r) * dist; z = c_['z'] - math.cos(r) * dist
    return [round(x, 1), round(c_['sueloDelante'] + alto, 1), round(z, 1)], [round(c_['x'], 1), round(c_['sueloDelante'] + mira_alto, 1), round(c_['z'], 1)]
rv = V['rumboCara']
k0 = i_de(0.0)
pos_0, mira_0 = alrededor(V, rv, 19, 2.2, 5.2)
claves.append((0.0, pos_0, mira_0, 0.0))
pos_1, mira_1 = alrededor(V, rv + 8, 42, 15, 5.0); claves.append((0.04, pos_1, mira_1, 0.0))
# sube por encima del tejado y se da la vuelta: queda detrás del arranque de la Senda, mirando valle abajo
pos_2, _ = alrededor(V, 20, 28, 48, 0.0)
claves.append((0.075, pos_2, [round(float(mirx[k0]) * 0.5 + V['x'] * 0.5, 1), round(float(miry[k0]) - 10, 1), round(float(mirz[k0]) * 0.5 + V['z'] * 0.5, 1)], 0.0))
claves.append((0.10, [round(float(camx[k0]) - 20 * float(dxv[k0]), 1), round(float(camy[k0]) + 8, 1), round(float(camz[k0]) - 20 * float(dzv[k0]), 1)],
               [round(float(mirx[k0]), 1), round(float(miry[k0]), 1), round(float(mirz[k0]), 1)], 0.0))
# --- la Senda: una clave cada 30 m
k1 = i_de(S_TOT * 1000)
for k in [kk for kk in range(k0, k1, 15) if k1 - kk > 7] + [k1]:
    km_k = min(max(float(s[k] / 1000), 0.0), S_TOT)            # el redondeo de la rejilla no puede salirse de la Senda
    f = km_k / S_TOT
    claves.append((round(P_SALE + (P_LLEGA - P_SALE) * f, 5), [round(float(camx[k]), 1), round(float(camy[k]), 1), round(float(camz[k]), 1)],
                   [round(float(mirx[k]), 1), round(float(miry[k]), 1), round(float(mirz[k]), 1)], round(km_k, 4)))
# --- Proaza: baja a la calle delante de la fachada amarilla (como su foto «laescanda03»)
Pz = casas['proaza']; rp = Pz['rumboCara']
pos_a, mira_a = alrededor(Pz, rp + 12, 48, 16, 4.0); claves.append((0.945, pos_a, mira_a, S_TOT))
pos_b, mira_b = alrededor(Pz, rp + 6, 17, 2.6, 3.4); claves.append((1.0, pos_b, mira_b, S_TOT))
claves.sort(key=lambda c_: c_[0])
vuelo = [{'p': c_[0], 'pos': c_[1], 'mira': c_[2], 'km': c_[3]} for c_ in claves]


def monotona(ps, vs):
    k = len(ps); dd = [(vs[i + 1] - vs[i]) / (ps[i + 1] - ps[i]) for i in range(k - 1)]; mm = [0.0] * k
    for i in range(1, k - 1):
        if dd[i - 1] * dd[i] <= 0: continue
        h0, h1 = ps[i] - ps[i - 1], ps[i + 1] - ps[i]
        mm[i] = 3 * (h0 + h1) / ((2 * h1 + h0) / dd[i - 1] + (h1 + 2 * h0) / dd[i])
    ps = np.array(ps); vs = np.array(vs); mm = np.array(mm)
    def f(p):
        j = np.clip(np.searchsorted(ps, p, side='right') - 1, 0, k - 2)
        h = ps[j + 1] - ps[j]; t = np.clip((p - ps[j]) / h, 0, 1)
        return (2 * t**3 - 3 * t**2 + 1) * vs[j] + (t**3 - 2 * t**2 + t) * h * mm[j] + (-2 * t**3 + 3 * t**2) * vs[j + 1] + (t**3 - t**2) * h * mm[j + 1]
    return f


def holgura(vu, n=8000):
    ps = [v['p'] for v in vu]
    fx_, fy_, fz_ = (monotona(ps, [v['pos'][i] for v in vu]) for i in range(3))
    Pp = np.linspace(0, 1, n)
    return fy_(Pp) - alt_xz(fx_(Pp), fz_(Pp)), Pp


minimo = lambda Pp: np.where((Pp < 0.05) | (Pp > 0.97), 1.5, np.where((Pp < 0.11) | (Pp > 0.93), 8.0, 20.0))
for vuelta in range(60):
    hol, Pp = holgura(vuelo)
    falta = hol - minimo(Pp)
    if falta.min() >= 0: break
    k = int(falta.argmin()); j = min(range(len(vuelo)), key=lambda i: abs(vuelo[i]['p'] - Pp[k]))
    vuelo[j]['pos'][1] = round(vuelo[j]['pos'][1] + max(4.0, -float(falta[k]) + 2), 1)
hol, Pp = holgura(vuelo)
print(f'raíl: {len(vuelo)} claves · holgura mínima sobre el relieve: {hol[Pp < 0.05].min():.1f} m (Villanueva) · '
      f'{hol[(Pp >= 0.12) & (Pp <= 0.9)].min():.0f} m (Senda) · {hol[Pp > 0.97].min():.1f} m (Proaza)')
alt_senda = [round(float(camy[i_de(mm * 1000)] - suelo_ruta[i_de(mm * 1000)])) for mm in np.arange(0, S_TOT, 0.5)]
print('  altura de la cámara sobre la Senda, cada 500 m:', alt_senda)


# la cámara de cerca no puede caer dentro de un edificio
def dentro_pol(x, z, an):
    c_ = False
    for i in range(len(an)):
        (x1, z1), (x2, z2) = an[i], an[i - 1]
        if (z1 > z) != (z2 > z) and x < (x2 - x1) * (z - z1) / (z2 - z1) + x1: c_ = not c_
    return c_
for v in vuelo[:3] + vuelo[-2:]:
    assert not any(dentro_pol(v['pos'][0], v['pos'][2], e['anillo']) for e in edificios), ('la cámara cae dentro de un edificio', v)

# ------------------------------------------------------------------ el mapa del plan B: ortofoto + sombreado del relieve
MX0, MX1 = r_(rx.min() - 700, math.floor), r_(rx.max() + 700, math.ceil)
MZ0, MZ1 = r_(rz.min() - 300, math.floor), r_(rz.max() + 300, math.ceil)
MW = 900; MH = int(round(MW * (MZ1 - MZ0) / (MX1 - MX0)))
mapa = np.asarray(wmts_caja(MX0, MX1, MZ0, MZ1, 17, MW, MH, 'pnoa-mapa'), np.float32) / 255
xs = np.linspace(MX0, MX1, MW); zs = np.linspace(MZ0, MZ1, MH); Xg, Zg = np.meshgrid(xs, zs)
hm = ndimage.gaussian_filter(alt_xz(Xg, Zg), 1.0)
pz_, px_ = np.gradient(hm, (MZ1 - MZ0) / MH, (MX1 - MX0) / MW)
az_l, al_l = math.radians(315), math.radians(42)           # luz cartográfica del noroeste
nxm, nym, nzm = -px_, np.ones_like(hm), -pz_; nl = np.sqrt(nxm ** 2 + nym ** 2 + nzm ** 2)
lx, ly, lz = math.sin(az_l) * math.cos(al_l), math.sin(al_l), -math.cos(az_l) * math.cos(al_l)
som = np.clip((nxm * lx + nym * ly + nzm * lz) / nl, 0, 1)[..., None]
gris = mapa.mean(-1, keepdims=True); mapa = gris + (mapa - gris) * 0.55
mapa = np.clip(mapa * (0.38 + 0.85 * som) * 0.86, 0, 1)
webp(Image.fromarray((mapa * 255).astype(np.uint8)), 'mapa-senda.webp', 74)
mapa_meta = {'x0': MX0, 'z0': MZ0, 'x1': MX1, 'z1': MZ1, 'w': MW, 'h': MH, 'archivo': 'mapa-senda.webp'}
print('mapa del plan B:', MW, 'x', MH, (OUT / 'mapa-senda.webp').stat().st_size // 1024, 'KB')

escena = {
    'caja': {'x0': X0, 'z0': Z0, 'x1': X1, 'z1': Z1}, 'cajaSenda': {'x0': SX0, 'z0': SZ0, 'x1': SX1, 'z1': SZ1}, 'tesela': TES,
    'kx': round(KX, 2), 'kz': KZ, 'lat': LAT0, 'lon': LON0,
    'casas': casas, 'kmTotal': SEN['kmTotal'], 'kmFinal': S_TOT,
    'rasters': rasters, 'orto': orto, 'edificios': edificios, 'mapa': mapa_meta,
    'cinta': cinta, 'hitos': hitos, 'vuelo': vuelo, 'tramos': {'sale': P_SALE, 'llega': P_LLEGA},
    'fuente': 'scripts/lugar-datos.py (agente Lugar 3D)', 'fecha': time.strftime('%Y-%m-%d'),
}
(DATA / 'lugar-escena.json').write_text(json.dumps(escena, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
print('escrito data/lugar-escena.json', (DATA / 'lugar-escena.json').stat().st_size // 1024, 'KB')
tot = sum(f.stat().st_size for f in OUT.iterdir())
print('img/lugar/:', len(list(OUT.iterdir())), 'ficheros ·', tot // 1024, 'KB')

# imágenes de comprobación (no van a la web): la ortofoto de cada casa con su rectángulo y la cara de la foto
if len(sys.argv) > 1:
    dst = pathlib.Path(sys.argv[1])
    for clave, cs in casas.items():
        o = orto[clave]; im = Image.open(OUT / o['archivos']['alta']).convert('RGB'); dr = ImageDraw.Draw(im)
        px = lambda x, z: ((x - o['x0']) / (o['x1'] - o['x0']) * im.width, (z - o['z0']) / (o['z1'] - o['z0']) * im.height)
        ry = cs['ry']; ux, uz = math.cos(ry), -math.sin(ry); vx, vz = math.sin(ry), math.cos(ry)       # x local y z local en el mundo
        w2, d2 = cs['ancho'] / 2, cs['fondo'] / 2
        q = [px(cs['x'] + ux * a_ + vx * b_, cs['z'] + uz * a_ + vz * b_) for a_, b_ in ((-w2, -d2), (w2, -d2), (w2, d2), (-w2, d2), (-w2, -d2))]
        dr.line(q, fill=(255, 60, 60), width=3); dr.line(q[:2], fill=(0, 255, 255), width=5)
        for v in (vuelo[:3] if clave == 'villanueva' else vuelo[-2:]):
            x, y = px(v['pos'][0], v['pos'][2]); dr.ellipse((x - 6, y - 6, x + 6, y + 6), outline=(255, 255, 0), width=3)
        im.crop((im.width // 2 - 260, im.height // 2 - 260, im.width // 2 + 260, im.height // 2 + 260)).save(dst / f'comp-escena-{clave}.jpg', quality=88)
    print('comprobación en', dst)
