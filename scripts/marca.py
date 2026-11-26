# Favicons y manifest: el tejado con las dos espigas de su logo, en oro sobre pizarra (como sus dibujos).
#   python -I -X utf8 scripts/marca.py   → marca/favicon.svg (trazado calcado de partes/logo.svg), marca/*.png, manifest.json
# Los PNG salen de su propio img_logo.png (recorte del tejado y las espigas), reducido con LANCZOS: es su dibujo.
import json, re
from pathlib import Path
from PIL import Image

RAIZ = Path(__file__).resolve().parent.parent
(RAIZ / 'marca').mkdir(exist_ok=True)
PIZ = (46, 52, 62); ORO = '#C28D2C'
svg = (RAIZ / 'partes/logo.svg').read_text(encoding='utf-8')
oro = re.search(r'class="logo__oro" d="([^"]+)"', svg).group(1)
W, H = 451, 278
# cuadrado de 451 con el tejado centrado en vertical
lado = 520; dx = (lado - W) / 2; dy = (lado - H) / 2 + 10
(RAIZ / 'marca/favicon.svg').write_text(
    f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {lado} {lado}"><rect width="{lado}" height="{lado}" rx="96" fill="#2E343E"/>'
    f'<path transform="translate({dx:.1f} {dy:.1f})" fill="{ORO}" d="{oro}"/></svg>\n', encoding='utf-8')

logo = Image.open(RAIZ / 'ref/origen/web/img_logo.png').convert('RGBA')
tejado = logo.crop((0, 0, 451, 280))
def png(n, nombre, margen):
    base = Image.new('RGBA', (n * 4, n * 4), PIZ + (255,))
    ancho = int(n * 4 * (1 - 2 * margen))
    t = tejado.resize((ancho, round(ancho * 280 / 451)), Image.LANCZOS)
    base.alpha_composite(t, ((n * 4 - t.width) // 2, (n * 4 - t.height) // 2 + n // 8))
    base.convert('RGB').resize((n, n), Image.LANCZOS).save(RAIZ / 'marca' / nombre)
png(32, 'favicon-32.png', 0.06); png(180, 'apple-touch-icon.png', 0.14); png(512, 'icono-512.png', 0.16)
(RAIZ / 'manifest.json').write_text(json.dumps({'name': 'La Escanda · Apartamentos rurales', 'short_name': 'La Escanda', 'lang': 'es', 'start_url': './', 'display': 'browser', 'background_color': '#2E343E', 'theme_color': '#2E343E',
    'icons': [{'src': 'marca/icono-512.png', 'sizes': '512x512', 'type': 'image/png'}, {'src': 'marca/apple-touch-icon.png', 'sizes': '180x180', 'type': 'image/png'}]}, ensure_ascii=False, indent=1), encoding='utf-8')
print('→ marca/favicon.svg, marca/*.png, manifest.json')
