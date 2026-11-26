# «De casa a casa por la Senda» · la Senda del Oso entre la casa de Villanueva y la de Proaza.
# Salida: data/lugar-senda.json (contrato del ENCARGO; lo usan «Dos casas, una senda», el mapa, las distancias y el 3D).
#
#   casas  centro de cada edificio en el Catastro (ver LUGAR.md, «Las casas»: cómo se identificó cada uno) y su cota
#          en el MDT05 del IGN
#   ruta   el camino más corto por las vías de OpenStreetMap entre las dos puertas, con las vías de la relación
#          «Vía Verde Senda del Oso» (OSM relation 3728481) favorecidas: sale por la calle, coge la Senda y deja la Senda
#          por la calle de la otra casa. Adelgazada a 300-600 puntos, cota del MDT05 suavizada ±25 m y km acumulado
#          sobre la geometría completa
#   hitos  puentes, túneles, mojones de km, áreas recreativas y pueblos de OSM con nombre (o con su río de OSM), en orden
#
# Uso: python -I -X utf8 scripts/lugar-senda.py
import heapq, json, math, runpy, time, pathlib, xml.etree.ElementTree as ET
import numpy as np

C = runpy.run_path(str(pathlib.Path(__file__).with_name('lugar-comun.py')))
CACHE, DATA, bajar, altura_geo, haversine = C['CACHE'], C['DATA'], C['bajar'], C['altura_geo'], C['haversine']
REL_SENDA = '3728481'                # «Vía Verde Senda del Oso» (route=bicycle, red de Vías Verdes)
VEL_PIE, VEL_BICI = 4.5, 15.0        # km/h declaradas (el contrato las admite y se dice)

# ------------------------------------------------------------------ las casas (Catastro)
# Punto de partida para pedir datos: los marcadores de SU web (p_contacto.php, mapa de Google hecho a mano por ellos).
# Solo sirven para buscar alrededor: la casa es el edificio del Catastro que se reconoce en la ortofoto y en sus fotos.
CASAS = {
    'villanueva': dict(marcador=(43.27214, -6.001194), rc='D00108700TN59F', cache='bp-villanueva.xml',
                       nombre='Villanueva', calle='Plaza de Ángel Fernández, 33115 Villanueva (Santo Adriano)'),
    'proaza': dict(marcador=(43.249567, -6.018300), rc='2231802QH4923S', cache='bp-proaza.xml',
                   nombre='Proaza', calle='C/ El Puente s/n, 33114 Proaza',
                   # el portal del Catastro (dirección INSPIRE «BO PUENTE,EL 14», specification=Entrance)
                   puerta=(43.249906, -6.018111)),
}
FUENTE_CASA = {
    'villanueva': ('Catastro D00108700TN59F («LG Villanueva 87», uso Ocio y Hostelería, 3 plantas de 108-111 m²). '
                   'Se reconoce en la ortofoto PNOA (tejado a cuatro aguas al sur de la plaza, con la terraza de mesas de '
                   'piedra y los plátanos al suroeste) y en sus fotos (laescanda02, villanueva, trasgu03): la caja de madera '
                   'sobre el soportal de piedra mira al suroeste. Punto = centro del edificio; cota del MDT05 del IGN.'),
    'proaza': ('Catastro 2231802QH4923S («BO El Puente 14», bajo de Ocio y Hostelería y planta primera de vivienda). '
               'Se reconoce en la ortofoto PNOA (el jardín de las sombrillas al noreste, el de sus fotos proaza y pison01) '
               'y en su foto laescanda03 (casa amarilla de dos plantas con galerías oscuras a la calle, que mira al sureste). '
               'Punto = centro del edificio; cota del MDT05 del IGN.'),
}
KZ = 110950


def kx(lat): return 111320 * math.cos(math.radians(lat))


for k, c in CASAS.items():
    la0, lo0 = c['marcador']; d = 0.0011
    xml = C['wfs_bu']('BU:BuildingPart', la0 - d, lo0 - d * 1.4, la0 + d, lo0 + d * 1.4, c['cache'])
    partes = [p for p in C['poligonos'](xml) if p['id'].startswith(c['rc'])]
    assert partes, 'no está la parcela ' + c['rc']
    A = sx = sy = 0.0
    for p in partes:
        an = p['anillos'][0][:-1]
        cy, cx_, a = C['centroide']([(q[0], q[1] * math.cos(math.radians(la0))) for q in an])
        A += a; sy += cy * a; sx += cx_ / math.cos(math.radians(la0)) * a
    c['lat'], c['lon'] = sy / A, sx / A
    c['partes'] = partes
    c['cota'] = float(altura_geo([c['lat']], [c['lon']])[0])
    c['aMarcador'] = float(haversine(la0, lo0, c['lat'], c['lon']))
    print(f"{k}: {c['lat']:.6f}, {c['lon']:.6f} · cota {c['cota']:.1f} m · {len(partes)} partes · {A * KZ * KZ:.0f} m² en planta · a {c['aMarcador']:.0f} m del marcador de su web")

# Villanueva: la puerta está bajo el soportal, en el centro de la cara suroeste (la que mira a la terraza)
v = CASAS['villanueva']
an = max(v['partes'], key=lambda p: len(p['anillos'][0]))['anillos'][0][:-1]
K = kx(v['lat'])
P = [((q[1] - v['lon']) * K, (v['lat'] - q[0]) * KZ) for q in an]          # x este, z sur
mejor = None
for i in range(len(P)):
    a, b = P[i], P[(i + 1) % len(P)]
    mx, mz = (a[0] + b[0]) / 2, (a[1] + b[1]) / 2
    nx, nz = b[1] - a[1], -(b[0] - a[0]); L = math.hypot(nx, nz)
    if L < 3: continue
    # cara cuya normal hacia fuera apunta más al suroeste (x−, z+)
    if nx * mx + nz * mz < 0: nx, nz = -nx, -nz
    s = (-nx + nz) / (L * math.sqrt(2))
    if mejor is None or s > mejor[0]: mejor = (s, mx + nx / L * 1.5, mz + nz / L * 1.5)
v['puerta'] = (v['lat'] - mejor[2] / KZ, v['lon'] + mejor[1] / K)
print('puerta de Villanueva (bajo el soportal, cara suroeste):', [round(t, 6) for t in v['puerta']])

# ------------------------------------------------------------------ OSM (API 0.6: Overpass daba 502/504 en todos los espejos)
cor = C['CORREDOR']
osm = CACHE / 'osm-corredor.osm'
bajar(f"https://api.openstreetmap.org/api/0.6/map?bbox={cor['O']},{cor['S']},{cor['E']},{cor['N']}", osm, minimo=100000)
rel_f = CACHE / 'osm-senda-rel.osm'
bajar(f'https://api.openstreetmap.org/api/0.6/relation/{REL_SENDA}/full', rel_f, minimo=10000)
root = ET.parse(osm).getroot(); rroot = ET.parse(rel_f).getroot()
tags = lambda e: {t.get('k'): t.get('v') for t in e.findall('tag')}
NOD = {n.get('id'): (float(n.get('lat')), float(n.get('lon'))) for n in root.iter('node')}
NOD.update({n.get('id'): (float(n.get('lat')), float(n.get('lon'))) for n in rroot.iter('node')})
rel = next(x for x in rroot.iter('relation') if x.get('id') == REL_SENDA)
EN_SENDA = {m.get('ref') for m in rel.findall('member') if m.get('type') == 'way'}
WAYS = {}
for w in list(root.iter('way')) + list(rroot.iter('way')):
    WAYS[w.get('id')] = (tags(w), [nd.get('ref') for nd in w.findall('nd')])
print('relación', REL_SENDA, tags(rel).get('name'), '·', len(EN_SENDA), 'vías')

# grafo de vías: las de la Senda pesan su longitud; las demás ×2,5 (para que solo se usen de calle hasta la puerta)
NO = {'motorway', 'motorway_link', 'trunk', 'construction', 'proposed', 'platform', 'raceway'}
G = {}
for wid, (t, nds) in WAYS.items():
    hw = t.get('highway')
    if not hw or hw in NO or t.get('area') == 'yes' or t.get('access') in ('private', 'no'): continue
    f = 1.0 if wid in EN_SENDA else 2.5
    for a, b in zip(nds, nds[1:]):
        if a not in NOD or b not in NOD: continue
        L = float(haversine(*NOD[a], *NOD[b]))
        G.setdefault(a, []).append((b, L * f, wid)); G.setdefault(b, []).append((a, L * f, wid))


def nodo_cerca(lat, lon):
    ids = list(G.keys()); P = np.array([NOD[i] for i in ids])
    d = haversine(lat, lon, P[:, 0], P[:, 1]); j = int(d.argmin())
    return ids[j], float(d[j])


ini, d_ini = nodo_cerca(*CASAS['villanueva']['puerta']); fin, d_fin = nodo_cerca(*CASAS['proaza']['puerta'])
print(f'enganche: Villanueva a {d_ini:.0f} m de la vía, Proaza a {d_fin:.0f} m')
dist = {ini: 0.0}; prev = {}; cola = [(0.0, ini)]
while cola:
    dd, u = heapq.heappop(cola)
    if u == fin: break
    if dd > dist.get(u, 1e18): continue
    for w_, L, wid in G.get(u, []):
        if dd + L < dist.get(w_, 1e18):
            dist[w_] = dd + L; prev[w_] = (u, wid); heapq.heappush(cola, (dd + L, w_))
assert fin in prev, 'no hay camino entre las dos casas'
camino = [fin]; vias = []
while camino[-1] != ini:
    u, wid = prev[camino[-1]]; camino.append(u); vias.append(wid)
camino.reverse(); vias.reverse()
# la puerta de cada casa al principio y al final (el tramo del portal a la calle)
GEO = [CASAS['villanueva']['puerta']] + [NOD[n] for n in camino] + [CASAS['proaza']['puerta']]
Gl = np.array(GEO)
tramo = haversine(Gl[:-1, 0], Gl[:-1, 1], Gl[1:, 0], Gl[1:, 1])
KM = np.concatenate([[0], np.cumsum(tramo)]) / 1000
VIA_TRAMO = [None] + vias + [None]                              # vía de cada tramo i → i+1
en_senda_m = sum(L for L, w in zip(tramo, VIA_TRAMO) if w in EN_SENDA)
print(f'ruta: {KM[-1]:.3f} km · {len(GEO)} puntos · por la Senda {en_senda_m / 1000:.3f} km ({en_senda_m / KM[-1] / 10:.0f} %)')
seq = []
for w, L in zip(VIA_TRAMO, tramo):
    nombre = '(portal)' if w is None else (WAYS[w][0].get('name') or WAYS[w][0].get('highway')) + (' · Senda' if w in EN_SENDA else '')
    if seq and seq[-1][0] == nombre: seq[-1][1] += L
    else: seq.append([nombre, L])
for n, L in seq: print(f'   {L:7.0f} m  {n}')

# cotas (el MDT es el suelo desnudo: en los puentes da el río; la vía del tren es suave, se suaviza ±25 m)
dens_km = np.arange(0, KM[-1], 0.005); dens_km = np.append(dens_km, KM[-1])
dlat = np.interp(dens_km, KM, Gl[:, 0]); dlon = np.interp(dens_km, KM, Gl[:, 1])
dh = altura_geo(dlat, dlon)
kk = np.ones(11) / 11
dhs = np.convolve(np.pad(dh, 5, mode='edge'), kk, mode='valid')
cota_en = lambda km: np.interp(km, dens_km, dhs)


def dp(P, eps):
    keep = np.zeros(len(P), bool); keep[0] = keep[-1] = True; pila = [(0, len(P) - 1)]
    while pila:
        a, b = pila.pop()
        if b <= a + 1: continue
        ab = P[b] - P[a]; L = np.hypot(*ab)
        d = np.abs(ab[0] * (P[a + 1:b, 1] - P[a, 1]) - ab[1] * (P[a + 1:b, 0] - P[a, 0])) / L if L > 0 else np.hypot(*(P[a + 1:b] - P[a]).T)
        i = int(d.argmax())
        if d[i] > eps:
            keep[a + 1 + i] = True; pila += [(a, a + 1 + i), (a + 1 + i, b)]
    return keep


V0 = CASAS['villanueva']; KXV = kx(V0['lat'])
XY = np.stack([(Gl[:, 1] - V0['lon']) * KXV, (V0['lat'] - Gl[:, 0]) * KZ], 1)
keep = dp(XY, 0.5)
kms = [float(KM[i]) for i in np.flatnonzero(keep)]
# ningún tramo de más de 10 m sin punto (el 3D apoya la cinta y la cámara en la ruta)
todos = [kms[0]]
for k0, k1 in zip(kms[:-1], kms[1:]):
    n = int(math.ceil((k1 - k0) / 0.010))
    todos += [k0 + (k1 - k0) * (i + 1) / n for i in range(n)]
lon_en = lambda km: float(np.interp(km, KM, Gl[:, 1])); lat_en = lambda km: float(np.interp(km, KM, Gl[:, 0]))
RUTA = [[round(lon_en(k), 6), round(lat_en(k), 6), round(float(cota_en(k)), 1), round(k, 3)] for k in todos]
print(f'ruta adelgazada: {len(RUTA)} puntos (Douglas-Peucker 0,5 m: {int(keep.sum())}) · su suma '
      f'{sum(float(haversine(a_[1], a_[0], b_[1], b_[0])) for a_, b_ in zip(RUTA[:-1], RUTA[1:])) / 1000:.3f} km')
assert 300 <= len(RUTA) <= 600, len(RUTA)


def proyecta(lat, lon):
    """(distancia en m a la ruta, km en ese punto)."""
    x, z = (lon - V0['lon']) * KXV, (V0['lat'] - lat) * KZ
    a, b = XY[:-1], XY[1:]; ab = b - a
    t = np.clip(((x - a[:, 0]) * ab[:, 0] + (z - a[:, 1]) * ab[:, 1]) / np.maximum((ab ** 2).sum(1), 1e-9), 0, 1)
    d = np.hypot(a[:, 0] + ab[:, 0] * t - x, a[:, 1] + ab[:, 1] * t - z); i = int(d.argmin())
    return float(d[i]), float(KM[i] + (KM[i + 1] - KM[i]) * t[i])


def hito(nombre, km, tipo, **mas):
    return dict(nombre=nombre, km=round(km, 2), lat=round(lat_en(km), 6), lon=round(lon_en(km), 6), cota=round(float(cota_en(km))), tipo=tipo, **mas)


# --- ríos que cruza la ruta (para dar nombre a los puentes sin nombre)
def corta(p, p2, q, q2):
    r = p2 - p; s = q2 - q; den = r[0] * s[1] - r[1] * s[0]
    if abs(den) < 1e-12: return None
    t = ((q[0] - p[0]) * s[1] - (q[1] - p[1]) * s[0]) / den; u = ((q[0] - p[0]) * r[1] - (q[1] - p[1]) * r[0]) / den
    return t if 0 <= t <= 1 and 0 <= u <= 1 else None


rios = []
for wid, (t, nds) in WAYS.items():
    if t.get('waterway') not in ('river', 'stream') or 'name' not in t: continue
    W = np.array([((NOD[n][1] - V0['lon']) * KXV, (V0['lat'] - NOD[n][0]) * KZ) for n in nds if n in NOD])
    for i in range(len(XY) - 1):
        for j in range(len(W) - 1):
            tt = corta(XY[i], XY[i + 1], W[j], W[j + 1])
            if tt is not None:
                rios.append((float(KM[i] + (KM[i + 1] - KM[i]) * tt), t['name'], 'way/' + wid, t.get('tunnel')))
rios.sort()
print('cruces de río:', [(round(k, 3), n, tu) for k, n, w, tu in rios])

hitos = []
# --- puentes y túneles: tramos de vía con bridge/tunnel por los que pasa la ruta
vistos = set()
for i, w in enumerate(VIA_TRAMO):
    if w is None or w in vistos: continue
    t = WAYS[w][0]
    if t.get('bridge') in (None, 'no') and t.get('tunnel') in (None, 'no'): continue
    vistos.add(w)
    idx = [j for j, ww in enumerate(VIA_TRAMO) if ww == w]
    k0, k1 = float(KM[idx[0]]), float(KM[idx[-1] + 1]); kc = (k0 + k1) / 2
    largo = round((k1 - k0) * 1000)
    rio = min(rios, key=lambda r: abs(r[0] - kc)) if rios else None
    rio = rio if rio and k0 - 0.01 <= rio[0] <= k1 + 0.01 else None
    if t.get('bridge') not in (None, 'no'):
        if t.get('name') and t['name'] not in ('Senda del Oso', 'Barrio El Puente'):
            nombre = t['name']
        elif rio:
            nombre = 'Puente sobre el ' + rio[1][0].lower() + rio[1][1:]
        else:
            print('   puente sin nombre ni río, fuera:', w, largo, 'm'); continue
        mas = dict(osm='way/' + w, largo=largo)
        if rio: mas.update(rio=rio[1], rioOsm=rio[2])
        if t.get('name'): mas['nombreOsm'] = t['name']
        hitos.append(hito(nombre, kc, 'puente', **mas))
    else:
        hitos.append(hito('Túnel', kc, 'tunel', osm='way/' + w, largo=largo, **({'nombreOsm': t['name']} if t.get('name') else {})))
# --- mojones de km de la propia Senda (highway=milestone; cuentan desde Tuñón)
for n in root.iter('node'):
    t = tags(n)
    if t.get('highway') != 'milestone' or 'distance' not in t: continue
    d, km = proyecta(float(n.get('lat')), float(n.get('lon')))
    if d <= 30:
        hitos.append(hito(f"Mojón del km {t['distance']} de la Senda", km, 'mojon', osm='node/' + n.get('id'), kmSenda=float(t['distance']), aMetros=round(d)))
# --- áreas recreativas, pueblos y la Casa del Oso (con nombre en OSM, cerca de la ruta)
#     «enfrente»: lo que se ve al otro lado del río desde la Senda (la Casa del Oso, la torre y el palacio de Proaza):
#     el km es el del punto de la Senda más cercano y `aMetros` dice a cuánto queda
WAYS_E = {w.get('id'): w for w in root.iter('way')}
def centro_de(e):
    if e.tag == 'node': return NOD[e.get('id')]
    if e.tag == 'way': nds = [x.get('ref') for x in e.findall('nd')]
    else: nds = [x.get('ref') for m in e.findall('member') if m.get('type') == 'way' and m.get('ref') in WAYS_E for x in WAYS_E[m.get('ref')].findall('nd')]
    pts = [NOD[n] for n in nds if n in NOD]
    return (sum(p[0] for p in pts) / len(pts), sum(p[1] for p in pts) / len(pts)) if pts else None


cand = []
for e in list(root.iter('node')) + list(root.iter('way')) + list(root.iter('relation')):
    t = tags(e)
    if 'name' not in t: continue
    if t.get('place') in ('village', 'town'): tipo, lim = 'pueblo', 250
    elif t.get('place') == 'hamlet': tipo, lim = 'pueblo', 150
    elif t.get('tourism') == 'picnic_site': tipo, lim = 'area', 120
    elif t.get('name') == 'Cercado Osero': tipo, lim = 'lugar', 120
    elif t.get('tourism') == 'information' and t.get('information') == 'office': tipo, lim = 'enfrente', 700
    elif t.get('historic') in ('monument', 'castle', 'tower', 'manor'): tipo, lim = 'enfrente', 700
    else: continue
    c_ = centro_de(e)
    if not c_: continue
    d, km = proyecta(*c_)
    if d <= lim and 0.15 < km < KM[-1] - 0.15:          # los pueblos de las dos casas ya van como «Casa de …»
        mas = dict(osm=f"{e.tag}/{e.get('id')}", aMetros=round(d))
        if t.get('name:es') and t['name:es'] != t['name']: mas['nombreOsm'] = t['name']
        if tipo == 'enfrente': mas['detalle'] = 'Al otro lado del río Trubia, a %d m de la Senda' % (round(d / 10) * 10)
        cand.append(hito(t.get('name:es') or t['name'], km, tipo, **mas))
# --- arroyos que pasan por debajo (alcantarilla) con nombre en OSM
for km, nombre, wid, tu in rios:
    if tu == 'culvert':
        cand.append(hito(nombre, km, 'arroyo', osm=wid, detalle='Pasa por debajo de la Senda'))
hitos += cand
hitos.sort(key=lambda h: h['km'])
# las dos casas
for k, km in (('villanueva', 0.0), ('proaza', float(KM[-1]))):
    c = CASAS[k]
    hitos.insert(0 if km == 0 else len(hitos), dict(nombre=f"Casa de {c['nombre']}", km=round(km, 2), lat=round(c['lat'], 6), lon=round(c['lon'], 6),
                                                    cota=round(c['cota']), tipo='casa', casa=k, catastro=c['rc']))

senda = {
    'casas': {k: {'lat': round(c['lat'], 6), 'lon': round(c['lon'], 6), 'cota': round(c['cota']), 'fuente': FUENTE_CASA[k],
                  'catastro': c['rc'], 'puerta': [round(c['puerta'][0], 6), round(c['puerta'][1], 6)], 'direccion': c['calle'],
                  'aMarcadorSuWeb': round(c['aMarcador'])} for k, c in CASAS.items()},
    'kmTotal': round(float(KM[-1]), 2),
    'minutosAPie': int(round(KM[-1] / VEL_PIE * 60)),
    'minutosEnBici': int(round(KM[-1] / VEL_BICI * 60)),
    'ruta': RUTA,
    'hitos': hitos,
    'kmPorLaSenda': round(en_senda_m / 1000, 2),
    'cotaMin': round(float(dhs.min())), 'cotaMax': round(float(dhs.max())),
    'subida': round(float(np.clip(np.diff(dhs[::4]), 0, None).sum())), 'bajada': round(float(-np.clip(np.diff(dhs[::4]), None, 0).sum())),
    'ferrocarril': {
        'nombre': 'Ferrocarril minero de Trubia a Quirós',
        'texto': 'La Senda va sobre la caja de un ferrocarril minero de 1874 que unía las minas de hierro y carbón del valle de Quirós con la estación de Trubia (30 km, vía de 0,75 m); cerró en octubre de 1963.',
        'fuente': 'Fundación de los Ferrocarriles Españoles, viasverdes.com: «Senda del Oso · Historia del ferrocarril» (https://viasverdes.com/itinerarios/senda-del-oso/historia-del-ferrocarril.asp)',
    },
    'fuente': {
        'ruta': f'OpenStreetMap (© colaboradores, ODbL): relación {REL_SENDA} «{tags(rel).get("name")}» y las calles hasta cada puerta; camino más corto calculado en scripts/lugar-senda.py',
        'minutos': f'a velocidad declarada: {VEL_PIE} km/h a pie y {VEL_BICI} km/h en bici (no son de OSRM)',
        'cotas': 'MDT05 del IGN (CC BY 4.0), suavizado ±25 m a lo largo de la ruta',
        'casas': 'Dirección General del Catastro (INSPIRE BU y AD) + ortofoto PNOA del IGN + sus fotos de fachada',
        'script': 'scripts/lugar-senda.py', 'fecha': time.strftime('%Y-%m-%d'),
    },
}
(DATA / 'lugar-senda.json').write_text(json.dumps(senda, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
print('escrito data/lugar-senda.json', (DATA / 'lugar-senda.json').stat().st_size // 1024, 'KB ·', len(RUTA), 'puntos ·', len(hitos), 'hitos')
print(f"km {senda['kmTotal']} · a pie {senda['minutosAPie']} min · en bici {senda['minutosEnBici']} min · cotas {senda['cotaMin']}-{senda['cotaMax']} · +{senda['subida']} / -{senda['bajada']} m")
for h in hitos:
    print(f"  km {h['km']:5.2f} · {h['cota']:4d} m · {h['tipo']:7s} · {h['nombre']}" + (f"  (a {h['aMetros']} m)" if 'aMetros' in h else '') + (f"  [{h.get('osm')}]" if h.get('osm') else '') + (f" {h['largo']} m" if 'largo' in h else ''))
