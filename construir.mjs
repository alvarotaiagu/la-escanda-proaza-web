/* Genera las páginas a partir de sus fuentes *.src.html (arquitectura de ../camin-de-muniellos-web/construir.mjs):
   1. <!--parte:partes/archivo--> → el contenido de ese archivo.
   2. Una sola fuente de datos del negocio: data/escanda.json (de ref/DATOS-ESCANDA.md).
   3. La senda: data/lugar-senda.json (Lugar 3D, definitivo). De ahí salen los km entre casas, el dibujo de «Dos casas, una senda»,
      el respaldo de #lugar y las casas de «Qué hay alrededor» (no puede haber dos cifras para la misma senda).
   4. «Qué hay alrededor»: data/distancias.json (OSRM desde las dos casas, scripts/distancias-rutas.mjs).
   5. Reservar: data/ocupacion.json (lectura real de su web, scripts/ocupacion.mjs).
   6. Los seres y el logo: partes/seres.svg y partes/logo.svg (calcados por scripts/seres.py).
   7. <img data-foto="nombre" ...> → <picture> WebP + JPG en los anchos de img/fotos/fotos.json (nunca se amplía).
   8. Los <link>/<script> propios que no existen se quitan con un aviso, SALVO los de Lugar 3D (css/lugar.css,
      js/lugar.js): se dejan siempre.
   9. Ejecuta versionar.mjs (?v=<huella> en CSS y JS).
   Se edita SIEMPRE el *.src.html (o la parte); el .html generado se sobrescribe. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const RAIZ = path.dirname(fileURLToPath(import.meta.url));
const existe = (f) => fs.existsSync(path.join(RAIZ, f));
const leer = (f) => fs.readFileSync(path.join(RAIZ, f), 'utf8');
const leerJson = (f) => JSON.parse(leer(f));
const leerSi = (f) => (existe(f) ? leerJson(f) : null);
const D = leerJson('data/escanda.json');
const FOTOS = new Map(leerJson('img/fotos/fotos.json').map((f) => [f.nombre, f]));
const GALERIAS = leerJson('data/fotos.json').apartamentos;
const SERES = leerJson('data/seres.json');
const SENDA = leerJson('data/lugar-senda.json');   // de Lugar 3D, definitivo (el provisional ya no existe)
const DIST = leerSi('data/distancias.json');
const OCUP = leerSi('data/ocupacion.json');
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const num = (n) => String(n).replace('.', ',');
const kmTxt = (v) => num((Math.round(v * 10) / 10).toFixed(1)).replace(/,0$/, '');
const minTxt = (m) => (m >= 60 ? `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')} min` : `${m} min`);
const ico = (n, t = 24) => `<svg class="ico" width="${t}" height="${t}" aria-hidden="true" focusable="false"><use href="#i-${n}" width="${t}" height="${t}"/></svg>`;
const C = D.contacto;
const TEL = `<a class="cifra" href="tel:${C.telefono.tel}">${C.telefono.texto}</a>`;
const CORREO = `<a href="mailto:${C.correo}">${C.correo}</a>`;
const WA = `https://wa.me/${C.whatsapp}`;
const A = D.apartamentos;
const VILLA = A.filter((a) => a.casa === 'villanueva'), PROA = A.filter((a) => a.casa === 'proaza');
const KM = kmTxt(SENDA.kmTotal);
const desdeMin = (lista) => Math.min(...lista.map((a) => a.baja));

/* ---------- el logo: el tejado y las espigas (oro) y las letras (pizarra), calcados de su PNG ---------- */
const LOGO = (() => {
  const s = leer('partes/logo.svg');
  const oro = /class="logo__oro" d="([^"]+)"/.exec(s)[1], letras = /class="logo__letras" d="([^"]+)"/.exec(s)[1];
  // el tejado es el subtrayecto más ancho del oro; el resto, las dos espigas (cada una con sus granos)
  const subs = oro.match(/M[^M]+/g);
  const caja = (d) => { const n = d.match(/-?[\d.]+/g).map(Number), xs = n.filter((_, i) => i % 2 === 0), ys = n.filter((_, i) => i % 2 === 1); return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) }; };
  const anchos = subs.map((d) => caja(d)), iTejado = anchos.reduce((m, c, i) => (c.x1 - c.x0 > anchos[m].x1 - anchos[m].x0 ? i : m), 0);
  const tejado = subs.filter((_, i) => i === iTejado).join(''), espigas = subs.filter((_, i) => i !== iTejado);
  const cx = (anchos[iTejado].x0 + anchos[iTejado].x1) / 2;
  const izq = espigas.filter((d) => (caja(d).x0 + caja(d).x1) / 2 < cx).join(''), der = espigas.filter((d) => (caja(d).x0 + caja(d).x1) / 2 >= cx).join('');
  const ce = caja(izq + der), cl = caja(letras), ct = anchos[iTejado];
  // las letras: «LA ESCANDA» es el bloque de arriba (la raya y «APARTAMENTOS RURALES» van debajo)
  return { tejado, izq, der, letras, ct, ce, cl, w: SERES.logo.w, h: SERES.logo.h };
})();
const sprite = (seres = ['nuberu', 'trasgu', 'cuelebre', 'xana']) => `<svg class="sprite" width="0" height="0" aria-hidden="true" focusable="false"><defs>
<g id="logo-tejado"><path style="fill:var(--logo-oro,#C28D2C)" d="${LOGO.tejado}"/></g>
<g id="logo-espiga-i"><path style="fill:var(--logo-oro,#C28D2C)" d="${LOGO.izq}"/></g>
<g id="logo-espiga-d"><path style="fill:var(--logo-oro,#C28D2C)" d="${LOGO.der}"/></g>
<g id="logo-letras"><path style="fill:var(--logo-letras,currentColor)" d="${LOGO.letras}"/></g>
</defs></svg>
${leer('partes/seres.svg').replace(/<symbol id="ser-([a-z]+)"[^>]*>[\s\S]*?<\/symbol>\n?/g, (m, id) => (seres.includes(id) ? m : '')).replace(/class="ser__fondo"/g, 'class="ser__fondo" style="fill:var(--ser-fondo,#2E343E)"').replace(/class="ser__oro"/g, 'class="ser__oro" style="fill:var(--ser-oro,#C28D2C)"').replace(/class="ser__blanco"/g, 'class="ser__blanco" style="fill:var(--ser-blanco,#FFFFFF)"').trim()}`;
// la marca de la cabecera: el tejado con las espigas y «LA ESCANDA» (recorte del logo)
const LET_Y1 = 392;  // fila donde acaba «LA ESCANDA» en el logo (debajo van la raya y «APARTAMENTOS RURALES»)
const marcaCab = () => `<svg class="marca__dibujo" viewBox="0 0 ${LOGO.w} ${Math.ceil(LOGO.ce.y1) + 2}" aria-hidden="true" focusable="false"><use href="#logo-tejado"/><use href="#logo-espiga-i"/><use href="#logo-espiga-d"/></svg><svg class="marca__letras" viewBox="0 ${Math.floor(LOGO.cl.y0) - 1} ${LOGO.w} ${LET_Y1 - Math.floor(LOGO.cl.y0) + 2}" aria-hidden="true" focusable="false"><use href="#logo-letras"/></svg>`;
const logoEntero = (clase) => `<svg class="${clase}" viewBox="0 0 ${LOGO.w} ${LOGO.h}" role="img" aria-label="La Escanda, apartamentos rurales" focusable="false"><use href="#logo-tejado"/><use href="#logo-espiga-i"/><use href="#logo-espiga-d"/><use href="#logo-letras"/></svg>`;

/* ---------- un ser: <use> del símbolo calcado, a la altura pedida ---------- */
const ser = (id, alto, extra = '') => { const s = SERES[id], w = +(s.w * alto / s.h).toFixed(1); return `<svg class="ser-dib ser-dib--${id}" viewBox="0 0 ${s.w} ${s.h}" width="${w}" height="${alto}"${extra || ' aria-hidden="true"'} focusable="false"><use href="#ser-${id}" width="${s.w}" height="${s.h}"/></svg>`; };
// una espiga del logo (Mesoria la de la izquierda, Pisón la de la derecha), recortada a su caja
const espiga = (lado, alto) => {
  const d = lado === 'i' ? LOGO.izq : LOGO.der, n = d.match(/-?[\d.]+/g).map(Number), xs = n.filter((_, i) => i % 2 === 0), ys = n.filter((_, i) => i % 2 === 1);
  const x0 = Math.floor(Math.min(...xs)) - 1, y0 = Math.floor(Math.min(...ys)) - 1, w = Math.ceil(Math.max(...xs)) + 1 - x0, h = Math.ceil(Math.max(...ys)) + 1 - y0;
  return `<svg class="espiga-dib" viewBox="${x0} ${y0} ${w} ${h}" width="${+(w * alto / h).toFixed(1)}" height="${alto}" aria-hidden="true" focusable="false"><use href="#logo-espiga-${lado}"/></svg>`;
};

/* ---------- fotos ---------- */
function picture(atrs) {
  const nombre = /data-foto="([^"]+)"/.exec(atrs)[1];
  const f = FOTOS.get(nombre);
  if (!f) throw new Error('Foto desconocida: ' + nombre);
  const hasta = +((/\bdata-hasta="(\d+)"/.exec(atrs) || [, 0])[1]) || Infinity;
  const anchos = f.anchos.filter((w) => w <= hasta);
  const set = (ext) => anchos.map((w) => `img/fotos/${nombre}-${w}.${ext} ${w}w`).join(', ');
  const sizes = (/\bsizes="([^"]+)"/.exec(atrs) || [, '100vw'])[1];
  let resto = atrs.replace(/\s*data-foto="[^"]+"/, '').replace(/\s*\bsizes="[^"]+"/, '').replace(/\s*data-hasta="\d+"/, '');
  if (!/\bloading=/.test(resto)) resto += ' loading="lazy"';
  if (!/\bdecoding=/.test(resto)) resto += ' decoding="async"';
  const mx = Math.max(...anchos);
  return `<picture data-foto="${nombre}"><source type="image/webp" srcset="${set('webp')}" sizes="${sizes}"><img src="img/fotos/${nombre}-${anchos[anchos.length > 1 ? 1 : 0]}.jpg" srcset="${set('jpg')}" sizes="${sizes}" width="${mx}" height="${Math.round(f.alto * mx / f.ancho)}"${resto}></picture>`;
}

/* ---------- 1. portada: el valle en penumbra y los cuatro seres escondidos ----------
   Coordenadas en píxeles de la foto (1920×1048, laescanda01). Cada ser está sobre algo real de la foto: el Nuberu en
   el cielo entre las cumbres, el Cuélebre en la roca (las peñas calizas), el Trasgu en el prado junto a la casa y la
   Xana abajo, en la ribera arbolada del fondo del valle (el río no se ve en ninguna foto nítida: ver README).
   x, y = centro; h = alto. xm/ym/hm: en el móvil (recorte más estrecho, ver --fx en estilos.css). */
const PORTADA = [
  { id: 'nuberu', x: 1110, y: 98, h: 150, xm: 1080, ym: 104, hm: 190, donde: 'en las nubes de la cumbre' },
  { id: 'cuelebre', x: 1440, y: 232, h: 140, xm: 650, ym: 176, hm: 170, donde: 'en la roca' },
  { id: 'trasgu', x: 1052, y: 762, h: 116, xm: 625, ym: 724, hm: 140, donde: 'junto a la casa' },
  { id: 'xana', x: 1262, y: 930, h: 150, xm: 1180, ym: 846, hm: 160, donde: 'en la ribera del río' },
];
function escena() {
  const g = PORTADA.map((p) => {
    const a = A.find((x) => x.id === p.id), s = SERES[p.id], w = +(s.w * p.h / s.h).toFixed(1), wm = +(s.w * p.hm / s.h).toFixed(1);
    return `        <a class="ser" id="hallar-${p.id}" href="#ap-${p.id}" data-ser="${p.id}" style="--x:${p.x};--y:${p.y};--xm:${p.xm};--ym:${p.ym};--k:${(p.hm / p.h).toFixed(3)}" aria-label="${esc(a.nombre)}, ${esc(p.donde)}: «${esc(a.frase)}». Ver su apartamento">
          <use href="#ser-${p.id}" x="${-w / 2}" y="${-p.h / 2}" width="${w}" height="${p.h}"/>
        </a>`;
  }).join('\n');
  const rotulos = PORTADA.map((p) => { const a = A.find((x) => x.id === p.id); return `      <p class="rotulo" id="rotulo-${p.id}" data-ser="${p.id}"><b>${esc(a.nombre)}</b><span>«${esc(a.frase)}»</span><a href="#ap-${p.id}">Ver el apartamento<span class="vh"> ${esc(a.nombre)}</span> ${ico('flecha', 16)}</a></p>`; }).join('\n');
  const cuaderno = PORTADA.map((p) => { const a = A.find((x) => x.id === p.id); return `          <li data-ser="${p.id}"><a href="#ap-${p.id}">${ser(p.id, 30)}<span>${esc(a.nombre)}</span></a></li>`; }).join('\n');
  return { g, rotulos, cuaderno };
}

/* ---------- 2. dos casas, una senda: el trazado real de lugar-senda.json, a escala ---------- */
function sendaDibujo() {
  const R = SENDA.ruta, lat0 = R[0][1], r = Math.PI / 180;
  const P = R.map(([lo, la]) => ({ x: lo * 111320 * Math.cos(lat0 * r), y: -la * 110574 }));
  const xs = P.map((p) => p.x), ys = P.map((p) => p.y), x0 = Math.min(...xs), y0 = Math.min(...ys), x1 = Math.max(...xs), y1 = Math.max(...ys);
  const M = 30, W = 400, k = (W - 2 * M) / Math.max(x1 - x0, 1), H = Math.round((y1 - y0) * k + 2 * M);
  const T = (p) => [M + (p.x - x0) * k, M + (p.y - y0) * k];
  const paso = Math.max(1, Math.floor(R.length / 160));
  const d = 'M' + P.filter((_, i) => i % paso === 0 || i === P.length - 1).map((p) => T(p).map((v) => v.toFixed(1)).join(' ')).join('L');
  const [vx, vy] = T(P[0]), [px, py] = T(P[P.length - 1]);
  return `<svg class="senda-dib" viewBox="0 0 ${W} ${H}" role="img" aria-label="El trazado real de la Senda del Oso entre las dos casas: ${KM} kilómetros, de Villanueva, al norte, a Proaza, al sur" focusable="false">
            <path class="senda-dib__linea" d="${d}" pathLength="1"/>
            <circle class="senda-dib__casa" cx="${vx.toFixed(1)}" cy="${vy.toFixed(1)}" r="7"/><circle class="senda-dib__casa" cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="7"/>
            <text x="${(vx + 14).toFixed(1)}" y="${(vy + 5).toFixed(1)}">Villanueva</text><text x="${(px + 14).toFixed(1)}" y="${(py + 5).toFixed(1)}">Proaza</text>
          </svg>`;
}

/* ---------- 3 y 4. las fichas de los apartamentos ---------- */
function galeria(a) {
  const G = GALERIAS[a.id] || [];
  if (!G.length) return '';
  const estancias = [...new Set(G.map((g) => g.estancia))];
  return `            <div class="galeria" data-galeria="${a.id}">
              <p class="galeria__indice" role="group" aria-label="Estancias del ${esc(a.nombre)}">${estancias.map((e, i) => `<button type="button" data-estancia="${esc(e)}"${i === 0 ? ' aria-current="true"' : ''}>${esc(e)}</button>`).join('')}</p>
              <ul class="galeria__fotos" role="group" aria-label="Fotos del ${esc(a.nombre)} por estancias">
${G.map((g) => { const f = FOTOS.get(g.foto), mx = Math.max(...f.anchos); return `                <li data-estancia="${esc(g.estancia)}"><a class="galeria__ampliar" href="img/fotos/${g.foto}-${mx}.jpg" aria-label="Ver más grande: ${esc(g.alt)}">${picture(`data-foto="${g.foto}" alt="${esc(g.alt)}" sizes="260px"`)}<span class="galeria__lupa" aria-hidden="true">${ico('ampliar', 18)}</span></a></li>`; }).join('\n')}
              </ul>
              <p class="galeria__nota">Pulsa una foto para verla más grande. Son las fotos de su web, en el tamaño en que las publican.</p>
            </div>`;
}
function ficha(a, i) {
  const casa = D.casas[a.casa];
  const dib = a.casa === 'villanueva' ? ser(a.id, 150) : espiga(a.id === 'mesoria' ? 'i' : 'd', 150);
  const personas = a.personasMax > a.personas ? `${a.personas}<small>a ${a.personasMax}</small>` : `${a.personas}`;
  const sig = a.id === 'pison' && D.pisonSignificado ? `<p class="ficha__nombre-de">${esc(D.pisonSignificado.texto)} <a href="${esc(D.pisonSignificado.url)}" target="_blank" rel="noopener">Fuente: ${esc(D.pisonSignificado.fuente)}<span class="vh"> (se abre en otra pestaña)</span></a></p>` : '';
  return `        <article class="ficha ficha--${a.id}" id="ap-${a.id}" data-apto="${a.id}" aria-labelledby="t-${a.id}">
          <div class="ficha__cab">
            <div class="ficha__dib">${dib}</div>
            <div>
              <h3 class="ficha__nombre" id="t-${a.id}">${esc(a.nombre)}</h3>
              ${a.frase ? `<p class="ficha__frase">«${esc(a.frase)}»</p>` : ''}
              ${sig}
            </div>
          </div>
          <dl class="ficha__cifras">
            <div><dt>Personas</dt><dd class="cifra">${personas}</dd></div>
            <div><dt>Dormitorios</dt><dd class="cifra">${a.dormitorios}</dd></div>
            <div><dt>Baños</dt><dd class="cifra">${a.banos}</dd></div>
            <div><dt>Desde</dt><dd class="cifra">${a.baja}<small>€ la noche</small></dd></div>
          </dl>
          <ul class="ficha__destacados">
${a.destacados.map((d) => `            <li>${ico(d.icono, 30)}<span><b>${esc(d.nombre)}</b> ${esc(d.detalle)}</span></li>`).join('\n')}
          </ul>
          <details class="ficha__mas">
            <summary>Qué tiene dentro</summary>
            <ul>${a.estancias.concat(D.todos).concat(a.telefono ? ['Teléfono'] : []).map((e) => `<li>${esc(e)}</li>`).join('')}</ul>
            <p>Temporada alta <span class="cifra">${a.alta} €</span> · baja <span class="cifra">${a.baja} €</span> la noche.${a.mascotas ? '' : ' Sin mascotas.'}</p>
          </details>
          <figure class="ficha__foto">${picture(`data-foto="${a.id}" alt="${esc(fotoAlt[a.id])}" sizes="(max-width: 899px) 92vw, 44vw"`)}</figure>
${galeria(a)}
          <p class="ficha__acc"><a class="btn btn--principal" href="#reservar" data-reservar="${a.id}">Ver fechas<span class="vh"> del ${esc(a.nombre)}</span></a><span class="ficha__casa">${ico('casa', 18)}${esc(casa.calle)}, ${esc(casa.pueblo)}</span></p>
        </article>`;
}
const fotoAlt = {
  nuberu: 'Relieve en la pared del Nuberu: el rostro barbado de un hombre, un hórreo y las cosechas, en tonos de barro',
  trasgu: 'Rincón del Trasgu: pared roja, ventana con contraventanas de madera, mesa y sillas',
  cuelebre: 'Juego de té de cerámica sobre una bandeja de madera, junto a un sillón verde del Cuélebre',
  xana: 'Dormitorio de la Xana: paredes azules, muro de piedra y dos camas',
  mesoria: 'Dormitorio de la Mesoria: cabecero de madera tallada y pared de piedra',
  pison: 'Plancha de hierro antigua y una caja de madera sobre una mesa del Pisón',
};
const pestanas = () => `        <div class="seres-tabs" role="tablist" aria-label="Los cuatro apartamentos de Villanueva">
${VILLA.map((a, i) => `          <button type="button" role="tab" id="tab-${a.id}" aria-controls="ap-${a.id}" aria-selected="${i === 0}" tabindex="${i === 0 ? 0 : -1}" data-apto="${a.id}">${ser(a.id, 64)}<span>${esc(a.nombre)}</span><small class="cifra">${a.personas} pers. · ${a.baja} €</small></button>`).join('\n')}
        </div>`;
function vistazo() {
  const filas = [['Casa', (a) => D.casas[a.casa].nombre], ['Personas', (a) => (a.personasMax > a.personas ? `${a.personas} a ${a.personasMax}` : a.personas)], ['Dormitorios', (a) => a.dormitorios], ['Baños', (a) => a.banos], ['Temporada baja', (a) => `${a.baja} €`], ['Temporada alta', (a) => `${a.alta} €`], ['Mascotas', (a) => (a.mascotas ? 'Sí, 5 €' : 'No')]];
  return `      <div class="vistazo" id="vistazo">
        <h3 class="sub-tit">Los seis, de un vistazo</h3>
        <div class="tabla-caja" role="group" aria-label="Tabla: los seis apartamentos comparados">
          <table class="tabla">
            <caption class="vh">Los seis apartamentos comparados</caption>
            <thead><tr><th scope="col"><span class="vh">Dato</span></th>${A.map((a) => `<th scope="col">${esc(a.nombre)}</th>`).join('')}</tr></thead>
            <tbody>
${filas.map(([h, f]) => `              <tr><th scope="row">${h}</th>${A.map((a) => `<td class="cifra">${esc(f(a))}</td>`).join('')}</tr>`).join('\n')}
            </tbody>
          </table>
        </div>
      </div>`;
}

/* ---------- 5. #lugar: el respaldo de la Web (sin JS, sin WebGL o con movimiento reducido): perfil de la senda ---------- */
function lugarRespaldo() {
  const R = SENDA.ruta, W = 1200, H = 300, mi = 60, md = 40, ar = 90, ab = 230;
  const cotas = R.map((p) => p[2]), cmin = Math.floor(Math.min(...cotas) / 10) * 10 - 10, cmax = Math.ceil(Math.max(...cotas) / 10) * 10 + 10;
  const X = (km) => mi + (km / SENDA.kmTotal) * (W - mi - md), Y = (c) => ab - ((c - cmin) / (cmax - cmin)) * (ab - ar);
  const linea = 'M' + R.map((p) => `${X(p[3]).toFixed(1)} ${Y(p[2]).toFixed(1)}`).join('L');
  let ultimo = -1e9;
  const marcas = SENDA.hitos.map((h, i) => {
    const x = X(h.km), y = Y(h.cota), fin = i === 0 || i === SENDA.hitos.length - 1;
    const rot = fin || x - ultimo > 150; if (rot) ultimo = x;
    const ancla = i === 0 ? 'start' : i === SENDA.hitos.length - 1 ? 'end' : 'middle';
    return `<g class="perfil__hito${rot ? '' : ' perfil__hito--mudo'}"><path d="M${x.toFixed(1)} ${(y - 6).toFixed(1)}V${(rot ? y - 34 : y - 16).toFixed(1)}"/><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${fin ? 6 : 4}"/>${rot ? `<text x="${x.toFixed(1)}" y="${(y - 58).toFixed(1)}" text-anchor="${ancla}" class="perfil__km">km ${kmTxt(h.km)}</text><text x="${x.toFixed(1)}" y="${(y - 41).toFixed(1)}" text-anchor="${ancla}">${esc(h.nombre)}</text>` : ''}</g>`;
  }).join('');
  const lista = SENDA.hitos.map((h) => `            <li><span class="cifra">km ${kmTxt(h.km)}</span><b>${esc(h.nombre)}</b>${h.detalle ? `<small>${esc(h.detalle)}</small>` : ''}</li>`).join('\n');
  return `      <div class="lugar__respaldo env">
        <figure class="perfil">
          <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Perfil de la Senda del Oso de casa a casa: ${KM} km, de ${SENDA.cotaMin} a ${SENDA.cotaMax} metros de altura" focusable="false">
            <path class="perfil__area" d="${linea}L${X(SENDA.kmTotal).toFixed(1)} ${ab + 30}L${mi} ${ab + 30}Z"/>
            <path class="perfil__linea" d="${linea}"/>
            ${marcas}
          </svg>
          <figcaption>Casi llano: de ${SENDA.cotaMin} a ${SENDA.cotaMax} metros. Sube ${SENDA.subida} y baja ${SENDA.bajada} en total, como corresponde a una antigua vía de tren.</figcaption>
        </figure>
        <ol class="lugar__hitos">
${lista}
        </ol>
      </div>`;
}

/* ---------- 6. qué hay alrededor ---------- */
const GRUPOS = { valle: 'En el valle', montana: 'Teverga, Quirós y Somiedo', fuera: 'Para llegar y salir' };
function alrededor() {
  if (!DIST) { console.warn('  (sin data/distancias.json: «Qué hay alrededor» va sin cifras)'); return '      <p class="fino">Las distancias están por confirmar.</p>'; }
  const ok = DIST.orden.filter((id) => !DIST.sitios[id].error);
  const fecha = new Date(DIST.fecha).toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' });
  const filas = ok.map((id) => {
    const s = DIST.sitios[id], v = s.desde.villanueva, p = s.desde.proaza;
    return `              <tr data-sitio="${id}"${s.destacado ? ' class="es-destacado"' : ''}><th scope="row">${esc(s.nombre)}<small>${esc(s.tipo)}</small></th><td class="cifra">${kmTxt(v.km)} km · ${minTxt(v.min)}</td><td class="cifra">${kmTxt(p.km)} km · ${minTxt(p.min)}</td></tr>`;
  }).join('\n');
  return `      <div class="rosa-app" data-modulo="rosa">
        <div class="tabla-caja" role="group" aria-label="Tabla: a cuánto queda cada sitio desde cada casa">
          <table class="tabla rosa__tabla">
            <caption class="vh">Kilómetros y minutos en coche desde cada casa</caption>
            <thead><tr><th scope="col">Sitio</th><th scope="col">Desde Villanueva</th><th scope="col">Desde Proaza</th></tr></thead>
            <tbody>
${filas}
            </tbody>
          </table>
        </div>
      </div>
      <p class="fino">En coche: rutas de OSRM sobre OpenStreetMap, calculadas el ${fecha} desde la puerta de cada casa. Son tiempos sin tráfico ni paradas, orientativos. A pie y en bici por la Senda: a 4,5 y 15 km/h.</p>`;
}

/* ---------- 7. reservar ---------- */
function reservaRespaldo() {
  const K = D.condiciones;
  return `      <div class="reservar__in">
        <div class="cal" data-modulo="reserva">
          <div class="cal__respaldo">
            <p>${esc(C.reservas)} Llama o escribe por WhatsApp con el apartamento, las fechas y cuántos sois.</p>
            <p class="cal__botones"><a class="btn btn--principal" href="${WA}" target="_blank" rel="noopener">${ico('whatsapp', 22)}Pedir por WhatsApp<span class="vh"> (se abre en otra pestaña)</span></a><a class="btn btn--linea" href="tel:${C.telefono.tel}">${ico('tel', 22)}${C.telefono.texto}</a></p>
          </div>
        </div>
        <aside class="condiciones" aria-labelledby="t-cond">
          <h3 class="sub-tit" id="t-cond">Antes de pedirlo</h3>
          <dl class="condiciones__clave">
            <div><dt>Anticipo</dt><dd><b class="cifra">${K.anticipo} %</b> del total al reservar</dd></div>
            <div><dt>Más de 7 noches</dt><dd><b class="cifra">−${D.tarifas.descuento.porcentaje} %</b> sobre el total</dd></div>
            <div><dt>Cama supletoria</dt><dd><b class="cifra">${D.tarifas.camaExtra} €</b></dd></div>
            <div><dt>Mascotas</dt><dd>Solo en Proaza, <b class="cifra">${D.tarifas.mascota} €</b></dd></div>
          </dl>
          <p class="condiciones__temp"><b>Temporada alta</b>: del 1 de julio al 31 de agosto y de Domingo de Ramos a Lunes de Pascua, incluidos. El resto del año, baja.</p>
          <h4 class="condiciones__h">Si cancelas</h4>
          <table class="tabla condiciones__tabla">
            <caption class="vh">Qué se pierde del anticipo si se cancela la reserva</caption>
            <tbody>
${K.cancelacion.map((c) => `              <tr><th scope="row">${esc(c.cuando)}</th><td>${esc(c.pierdes)}</td></tr>`).join('\n')}
            </tbody>
          </table>
          <p class="condiciones__h">Por confirmar con la casa</p>
          <ul class="condiciones__pc">
${K.porConfirmar.map((p) => `            <li>${esc(p)}</li>`).join('\n')}
          </ul>
        </aside>
      </div>`;
}

/* ---------- 8. contacto ---------- */
function contacto() {
  const V = SENDA.casas.villanueva, P = SENDA.casas.proaza;
  const casa = (k) => { const c = D.casas[k]; return `<div class="contacto__casa"><h3 class="sub-tit">${esc(c.nombre)}</h3><p>${esc(c.calle)}<br><span class="cifra">${c.cp}</span> ${esc(c.pueblo)}${c.concejo !== c.pueblo ? ` (${esc(c.concejo)})` : ''}, Asturias</p><p class="fino">${A.filter((a) => a.casa === k).map((a) => esc(a.nombre)).join(', ')} · registro <span class="cifra">${c.registro}</span></p></div>`; };
  return `    <div class="env contacto__in">
      <div class="contacto__texto">
        <h2 class="sec-tit" id="t-contacto">Cómo llegar</h2>
        <p class="sec-sub">Desde Oviedo, la autopista hacia Grado y La Espina y, después, dirección Trubia y el valle (sus indicaciones). Oviedo queda a <span class="cifra">${DIST ? minTxt(DIST.sitios.oviedo.desde.villanueva.min) : '?'}</span> de Villanueva.</p>
        <div class="contacto__casas">${casa('villanueva')}${casa('proaza')}</div>
        <ul class="contacto__medios">
          <li>${ico('tel', 24)}${TEL}<small>Teléfono, también para reservar</small></li>
          <li>${ico('whatsapp', 24)}<a href="${WA}" target="_blank" rel="noopener">WhatsApp<span class="vh"> (se abre en otra pestaña)</span></a><small>El mismo número</small></li>
          <li>${ico('correo', 24)}${CORREO}<small>Correo</small></li>
        </ul>
      </div>
      <div class="mapa" id="mapa" data-ruta="${V.lat},${V.lon}|${P.lat},${P.lon}">
        <button class="mapa__btn" type="button" id="mapa-btn">${ico('mapa', 34)}<b>Ver el mapa con las dos casas</b><small>Se carga Google Maps, que puede poner sus cookies.</small></button>
        <p class="mapa__enlaces"><a href="https://www.google.com/maps/search/?api=1&amp;query=${V.lat},${V.lon}" target="_blank" rel="noopener">Villanueva en Google Maps<span class="vh"> (se abre en otra pestaña)</span></a><a href="https://www.google.com/maps/search/?api=1&amp;query=${P.lat},${P.lon}" target="_blank" rel="noopener">Proaza en Google Maps<span class="vh"> (se abre en otra pestaña)</span></a></p>
      </div>
    </div>`;
}

/* ---------- el pie: el tejado del logo cobija a los cuatro seres y a las dos espigas ---------- */
function tejado() {
  // tejado escalado ×2,2 (de 0 a ~992 de ancho, alero en y≈495); debajo, en fila sobre el suelo: Nuberu, Trasgu, las dos
  // espigas (Mesoria y Pisón), Cuélebre y Xana. Los seis apartamentos, bajo el mismo tejado.
  const k = 2.2, ct = LOGO.ct, suelo = Math.round((ct.y1) * k) + 4, alto = 118;
  const fila = [['nuberu', 148], ['trasgu', 280], ['espigas', 500], ['cuelebre', 720], ['xana', 852]];
  const piezas = fila.map(([id, cx], i) => {
    if (id === 'espigas') {
      const ce = LOGO.ce, s = 0.95, w = (ce.x1 - ce.x0) * s, h = (ce.y1 - ce.y0) * s;
      return `      <g class="tejado__pieza" style="--i:${i}" transform="translate(${(cx - w / 2 - ce.x0 * s).toFixed(1)} ${(suelo - h - ce.y0 * s).toFixed(1)}) scale(${s})"><use href="#logo-espiga-i"/><use href="#logo-espiga-d"/></g>`;
    }
    const s = SERES[id], w = s.w * alto / s.h;
    return `      <g class="tejado__pieza" style="--i:${i}"><use href="#ser-${id}" x="${(cx - w / 2).toFixed(1)}" y="${suelo - alto}" width="${w.toFixed(1)}" height="${alto}"/></g>`;
  }).join('\n');
  return `    <svg class="tejado" viewBox="0 0 1000 ${suelo + 6}" role="img" aria-label="El tejado del logo de La Escanda cobija a los cuatro seres de Villanueva y a las dos espigas de Proaza: los seis apartamentos" focusable="false">
      <g class="tejado__techo" transform="scale(${k})"><use href="#logo-tejado"/></g>
${piezas}
      <path class="tejado__suelo" d="M0 ${suelo + 2}H1000"/>
    </svg>`;
}
function creditos() {
  return `    <div class="pie__creditos">
      <h2 class="pie__h">Fotos y datos</h2>
      <p>Fotos, dibujos de los seres y logotipo: los de la propia casa en su web (los seres y el logo, calcados en vector de sus dibujos). Ocupación: leída de su propia web. La Senda, los sitios y las rutas: © colaboradores de OpenStreetMap (ODbL). Las casas, situadas con la Dirección General del Catastro. Relieve, alturas y foto aérea del 3D: © Instituto Geográfico Nacional (CC BY 4.0). Rutas en coche con OSRM. La historia del ferrocarril, de la Fundación de los Ferrocarriles Españoles (viasverdes.com). Iconos: Phosphor (MIT). Letras: Dosis y Lexend (SIL OFL).</p>
    </div>`;
}

/* ---------- datos que leen los módulos ---------- */
function datos() {
  const json = (id, o) => `<script type="application/json" id="${id}">${JSON.stringify(o).replace(/</g, '\\u003c')}</script>`;
  const res = { contacto: { tel: C.telefono.tel, telTxt: C.telefono.texto, correo: C.correo, wa: C.whatsapp }, tarifas: D.tarifas, casas: Object.fromEntries(Object.entries(D.casas).map(([k, c]) => [k, c.nombre])), apartamentos: A.map((a) => ({ id: a.id, nombre: a.nombre, casa: a.casa, personas: a.personas, personasMax: a.personasMax, baja: a.baja, alta: a.alta, mascotas: a.mascotas })), ocup: OCUP };
  const rosa = DIST ? { fecha: DIST.fecha, casas: DIST.casas, senda: DIST.senda, grupos: GRUPOS, orden: DIST.orden.filter((id) => !DIST.sitios[id].error), sitios: Object.fromEntries(Object.entries(DIST.sitios).filter(([, s]) => !s.error).map(([id, s]) => [id, { n: s.nombre, t: s.tipo, g: s.grupo, d: s.destacado, lat: s.lat, lon: s.lon, desde: s.desde, senda: s.senda || null }])) } : null;
  const portada = PORTADA.map((p) => ({ id: p.id, nombre: A.find((a) => a.id === p.id).nombre }));
  return [json('datos-reserva', res), rosa ? json('datos-rosa', rosa) : '', json('datos-portada', portada)].join('\n');
}

/* ---------- partes y ausentes ---------- */
const partes = (html, prof = 0) => html.replace(/<!--parte:([^\s>]+)\s*-->/g, (m, ruta) => {
  const f = path.join(RAIZ, ruta);
  if (!fs.existsSync(f)) { console.warn('  (falta ' + ruta + ')'); return `<!-- sin ${ruta} -->`; }
  if (prof > 3) throw new Error('Partes anidadas de más: ' + ruta);
  return partes(fs.readFileSync(f, 'utf8').trim(), prof + 1);
});
const DE_LUGAR = new Set(['css/lugar.css', 'js/lugar.js']);
const quitarAusentes = (html) => html
  .replace(/[ \t]*<link rel="stylesheet" href="(css\/[^"?]+)"[^>]*>\r?\n?/g, (m, r) => (DE_LUGAR.has(r) || existe(r) ? m : (console.warn('  (sin ' + r + ': se quita su <link>)'), '')))
  .replace(/[ \t]*<script src="(js\/[^"?]+)"[^>]*><\/script>\r?\n?/g, (m, r) => (DE_LUGAR.has(r) || existe(r) ? m : (console.warn('  (sin ' + r + ': se quita su <script>)'), '')));
for (const r of DE_LUGAR) if (!existe(r)) console.warn(`  (aún no está ${r}, de Lugar 3D: la etiqueta se queda y la página usa el respaldo)`);

const E = escena();
const fuentes = fs.readdirSync(RAIZ).filter((f) => f.endsWith('.src.html'));
for (const src of fuentes) {
  let html = quitarAusentes(partes(leer(src)));
  const rep = (marca, fn) => { if (html.includes(marca)) html = html.split(marca).join(fn()); };
  html = html.replace(/\{\{KM\}\}/g, KM).replace(/\{\{MIN_PIE\}\}/g, String(SENDA.minutosAPie)).replace(/\{\{MIN_BICI\}\}/g, String(SENDA.minutosEnBici))
    .replace(/\{\{DESDE_V\}\}/g, String(desdeMin(VILLA))).replace(/\{\{DESDE_P\}\}/g, String(desdeMin(PROA)));
  rep('<!--sprite-->', () => sprite(src === 'index.src.html' ? undefined : src === '404.src.html' ? ['trasgu'] : []));
  rep('<!--marca-->', marcaCab);
  rep('<!--logo-pie-->', () => logoEntero('pie__logo'));
  rep('<!--escena-seres-->', () => E.g);
  rep('<!--rotulos-->', () => E.rotulos);
  rep('<!--cuaderno-->', () => E.cuaderno);
  rep('<!--senda-dibujo-->', sendaDibujo);
  rep('<!--frase-puertas-->', () => esc(D.frases.puertas));
  rep('<!--frase-villanueva-->', () => esc(D.frases.villanueva));
  rep('<!--frase-villanueva2-->', () => esc(D.frases.villanueva2));
  rep('<!--frase-proaza-->', () => esc(D.frases.proaza));
  rep('<!--frase-escanda-->', () => esc(D.frases.escanda));
  rep('<!--ferrocarril-->', () => (SENDA.ferrocarril ? `${esc(SENDA.ferrocarril.texto)} <span class="fino-fuente">(${esc(SENDA.ferrocarril.fuente.replace(/\s*\(https?:[^)]+\)/, ''))})</span>` : ''));
  rep('<!--pestanas-->', pestanas);
  rep('<!--fichas-villanueva-->', () => VILLA.map(ficha).join('\n'));
  rep('<!--fichas-proaza-->', () => PROA.map(ficha).join('\n'));
  rep('<!--vistazo-->', vistazo);
  rep('<!--lugar-respaldo-->', lugarRespaldo);
  rep('<!--alrededor-->', alrededor);
  rep('<!--reserva-->', reservaRespaldo);
  rep('<!--leido-->', () => (OCUP ? new Date(OCUP.leido).toLocaleString('es-ES', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Madrid' }) : 'sin lectura'));
  rep('<!--contacto-->', contacto);
  rep('<!--tejado-->', tejado);
  rep('<!--creditos-->', creditos);
  rep('<!--menu-contacto-->', () => `${TEL}<a href="${WA}" target="_blank" rel="noopener">WhatsApp</a>`);
  rep('<!--pie-donde-->', () => `${esc(D.casas.villanueva.calle)}, <span class="cifra">${D.casas.villanueva.cp}</span> Villanueva (Santo Adriano)<br>${esc(D.casas.proaza.calle)}, <span class="cifra">${D.casas.proaza.cp}</span> Proaza`);
  rep('<!--pie-contacto-->', () => `${TEL}<br><a href="${WA}" target="_blank" rel="noopener">WhatsApp</a><br>${CORREO}`);
  rep('<!--pie-redes-->', () => `<a href="${C.facebook}" target="_blank" rel="noopener">Facebook</a><br><a href="${C.youtube}" target="_blank" rel="noopener">YouTube</a><br><a href="${D.web}" target="_blank" rel="noopener">Su web actual</a>`);
  rep('<!--pie-titular-->', () => `© <span id="anno">${new Date().getFullYear()}</span> ${esc(D.nombre)} · Registros de turismo <span class="cifra">${D.casas.proaza.registro}</span> (Proaza) y <span class="cifra">${D.casas.villanueva.registro}</span> (Villanueva)`);
  rep('<!--video-->', () => `<div class="video" id="video" data-id="${esc(C.video.id)}"><button class="btn btn--linea" type="button" id="video-btn">${ico('video', 22)}Ver su vídeo<span class="vh">: «${esc(C.video.titulo)}»</span></button><p class="video__aviso">«${esc(C.video.titulo)}», en YouTube (sin cookies hasta que le das al play). <a href="cookies.html">Más información</a></p></div>`);
  rep('<!--datos-->', datos);
  html = html.replace(/<img\b([^>]*\bdata-foto="[^"]+"[^>]*)>/g, (m, a) => picture(a.replace(/\s*\/$/, '')));
  const destino = src.replace('.src.html', '.html');
  fs.writeFileSync(path.join(RAIZ, destino), html);
  console.log(`${src} → ${destino} (${(html.length / 1024).toFixed(0)} KB)`);
}
execFileSync(process.execPath, [path.join(RAIZ, 'versionar.mjs')], { stdio: 'inherit' });
