# Nitidez real de las fotos candidatas (memoria «portada nítida»): detalle fino a escala completa frente al de la
# mitad. Cociente ≲ 0,5 = foto ampliada (no aguanta a pantalla completa). Escribe ref/raw/nitidez.json.
#   python -I -X utf8 scripts/nitidez.py
import json
from pathlib import Path
import numpy as np, cv2

RAIZ = Path(__file__).resolve().parent.parent
WEB = RAIZ / 'ref/origen/web'
def energia(g):
    return float(np.mean(np.abs(cv2.Laplacian(g, cv2.CV_32F, ksize=1))))
filas = []
for f in sorted(WEB.glob('img_backgrounds_*.jpg')):
    g = cv2.imread(str(f), cv2.IMREAD_GRAYSCALE).astype(np.float32)
    h, w = g.shape
    e1 = energia(g)
    e2 = energia(cv2.resize(g, (w // 2, h // 2), interpolation=cv2.INTER_AREA))
    # por zonas (3×3): la peor y la mejor, para ver si el detalle está solo en una parte
    zonas = [energia(g[i*h//3:(i+1)*h//3, j*w//3:(j+1)*w//3]) / max(1e-6, energia(cv2.resize(g[i*h//3:(i+1)*h//3, j*w//3:(j+1)*w//3], (w//6, h//6), interpolation=cv2.INTER_AREA))) for i in range(3) for j in range(3)]
    filas.append({'foto': f.name.replace('img_backgrounds_', ''), 'ancho': w, 'alto': h, 'cociente': round(e1 / e2, 3), 'zona_min': round(min(zonas), 3), 'zona_max': round(max(zonas), 3)})
filas.sort(key=lambda x: -x['cociente'])
for r in filas: print(f"{r['foto']:28} {r['ancho']}x{r['alto']}  cociente {r['cociente']:.3f}  zonas {r['zona_min']:.2f}-{r['zona_max']:.2f}")
(RAIZ / 'ref/raw/nitidez.json').write_text(json.dumps(filas, indent=1), encoding='utf-8')
