/* Comprobación del módulo lugar de La Escanda (agente Lugar 3D). NO pinta el 3D.
   1. Node: las funciones puras de js/lugar.js (sol, interpolación, hitos, sombra del relieve).
   2. Datos: data/lugar-senda.json (el contrato del ENCARGO), data/lugar-escena.json, img/lugar/ y pesos.
   3. Plan B en Chromium SIN WebGL (--disable-3d-apis + navigator.webdriver): monta, el mapa con la Senda y sus
      hitos, cifras, la regla, el cielo de ?fecha&hora, sin scroll horizontal, destruir(); y las cotas de las casas
      leídas de los PNG de alturas que usa el 3D.
   4. La escena 3D con Three.js de verdad y un WebGLRenderer FALSO que no pinta: monta, sin NaN, el contador de km y
      el hito por tramos, la cinta de la Senda, las casas, la sombra del relieve (de día, al atardecer, de noche),
      los shaders parcheados (texto, sin compilar), pausa fuera de pantalla, «Ver el mapa», destruir(), el móvil.
   5. Three.js de verdad contra un contexto WebGL DE PEGA (un objeto que imita la API y no hace nada): que el
      WebGLRenderer auténtico recorra la escena sin errores, y el texto final de cada shader en
      ref/raw/lugar-cache/shaders/. Sigue sin GPU y sin pintar.
   Uso: node scripts/lugar-prueba.mjs                 (puerto 8986; un solo Chromium, 1280×800 y 390×844, escala 1)
        node scripts/lugar-prueba.mjs --sin-navegador (solo 1 y 2)
   Antes de lanzarlo, mirar que no haya otra prueba en marcha (CLAUDE.md de WEBS NEGOCIOS); si la hay, el script se
   niega (salvo --aunque-haya-otra). */
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PUERTO = 8986;
let fallos = 0, bien = 0;
const ok = (c, txt) => { if (c) { bien++; console.log('  ok  ', txt); } else { fallos++; console.log('  MAL ', txt); } };
const lee = (f) => fs.readFileSync(path.join(RAIZ, f), 'utf8');
const json = (f) => JSON.parse(lee(f));
const coma = (v, d = 1) => v.toFixed(d).replace('.', ',');

/* ---------- 1. funciones puras ---------- */
console.log('1. funciones puras de js/lugar.js');
const ctxVm = { URL, URLSearchParams, Intl, Math, Date, console, document: { currentScript: null }, location: { href: 'http://localhost/', search: '' } };
ctxVm.window = ctxVm; vm.createContext(ctxVm);
vm.runInContext(lee('js/lugar.js'), ctxVm, { filename: 'lugar.js' });
const L = ctxVm.Escanda.lugar;
const SEN = json('data/lugar-senda.json'), ESC = json('data/lugar-escena.json');
const V = SEN.casas.villanueva, P = SEN.casas.proaza;
ok(typeof L.montar === 'function' && typeof L.sol === 'function', 'Escanda.lugar expone montar() y sol()');
const pj = L.sol(new Date('2026-06-21T12:25:00Z'), V.lat, V.lon);
ok(pj.altura > 69.9 && pj.altura < 70.7 && pj.azimut > 170 && pj.azimut < 190, `sol el 21-jun a mediodía solar: ${pj.altura.toFixed(2)}° al ${pj.azimut.toFixed(0)}° (90 − 43,27 + 23,44 = 70,17, más la refracción)`);
const pn = L.sol(new Date('2026-12-21T00:30:00Z'), V.lat, V.lon);
ok(pn.altura < -60, `de madrugada en diciembre el sol está a ${pn.altura.toFixed(0)}°`);
ok(/suroeste|sur|oeste/.test(L.fraseCielo(new Date('2026-11-26T14:30:00Z'), V.lat, V.lon, true)) && /de noche/.test(L.fraseCielo(new Date('2026-11-26T22:00:00Z'), V.lat, V.lon, true)),
  'frase del cielo: «' + L.fraseCielo(new Date('2026-11-26T14:30:00Z'), V.lat, V.lon, true) + '» / «' + L.fraseCielo(new Date('2026-11-26T22:00:00Z'), V.lat, V.lon, false) + '»');
const mono = L.monotona([0, 1, 2, 3], [0, 10, 10, 30]);
ok(mono(0.5) > 0 && mono(0.5) < 10 && Math.abs(mono(1.5) - 10) < 1e-9 && mono(2.5) > 10 && mono(2.5) < 30, 'la interpolación del raíl no se pasa de sus claves');
const H_ = SEN.hitos;
const he = L.hitoEn(H_, 1.7), h0 = L.hitoEn(H_, 0), hf = L.hitoEn(H_, 99);
ok(he.actual.nombre === 'Cercado Osero' && he.siguiente.nombre === 'Arroyo Serandi' && h0.actual.nombre === 'Casa de Villanueva' && hf.actual.nombre === 'Casa de Proaza' && hf.siguiente === null,
  'hitoEn(1,7) = Cercado Osero → Arroyo Serandi; en 0, la casa de Villanueva; al final, la de Proaza');
{
  const muro = (x) => (x > 400 && x < 500 ? 300 : 0), caja = { x0: -1000, z0: -1000, x1: 1000, z1: 1000 }, o = new Uint8Array(20 * 20 * 4);
  L.sombraRelieve(muro, caja, 20, 20, 90, 20, o, 0, 20, 330);
  const en = (x, z) => o[(Math.floor((z + 1000) / 100) * 20 + Math.floor((x + 1000) / 100)) * 4];
  const a = en(-200, 0), b = en(250, 0), c = en(700, 0);
  L.sombraRelieve(muro, caja, 20, 20, 90, 80, o, 0, 20, 330); const d = en(250, 0);
  L.sombraRelieve(muro, caja, 20, 20, 270, 20, o, 0, 20, 330); const e = en(250, 0), f = en(700, 0);
  L.sombraRelieve(muro, caja, 20, 20, 90, -5, o, 0, 20, 330); const g = en(-200, 0);
  ok(a === 0 && b === 0 && c === 255 && d === 255 && e === 255 && f === 0 && g === 0, `sombra del relieve (muro de 300 m): sol bajo al este → sombra al oeste (${a}, ${b}) y luz al este (${c}); sol alto → luz (${d}); al oeste → al revés (${e}, ${f}); bajo el horizonte → oscuro (${g})`);
}

/* ---------- 2. datos ---------- */
console.log('2. datos');
const hav = (a, b) => { const R = Math.PI / 180, p1 = a[1] * R, p2 = b[1] * R, x = Math.sin((p2 - p1) / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin((b[0] - a[0]) * R / 2) ** 2; return 2 * 6371008.8 * Math.asin(Math.sqrt(x)); };
const R_ = SEN.ruta;
ok(['casas', 'kmTotal', 'minutosAPie', 'minutosEnBici', 'ruta', 'hitos'].every((k) => k in SEN) && [V, P].every((c) => ['lat', 'lon', 'cota'].every((k) => typeof c[k] === 'number') && typeof c.fuente === 'string' && c.fuente.length > 40),
  'lugar-senda.json cumple el contrato: casas.{villanueva, proaza}.{lat, lon, cota, fuente}, kmTotal, minutosAPie, minutosEnBici, ruta, hitos');
ok(V.catastro === 'D00108700TN59F' && P.catastro === '2231802QH4923S' && Math.abs(V.lat - 43.2719) < 0.0005 && Math.abs(V.lon + 6.0009) < 0.0005 && Math.abs(P.lat - 43.2499) < 0.0005 && Math.abs(P.lon + 6.0183) < 0.0005,
  `las casas: Villanueva ${V.lat}, ${V.lon} (${V.cota} m, Catastro ${V.catastro}) · Proaza ${P.lat}, ${P.lon} (${P.cota} m, Catastro ${P.catastro})`);
ok(!/43\.166|5\.737/.test(JSON.stringify(SEN.casas)), 'ninguna casa usa las coordenadas falsas de miscasasrurales (43,1662, −5,7372)');
ok(R_.length >= 300 && R_.length <= 600 && R_.every((p) => p.length === 4 && p.every(Number.isFinite)), `ruta: ${R_.length} puntos [lon, lat, cota, km]`);
let suma = 0, crece = true, saltoMax = 0;
for (let i = 1; i < R_.length; i++) { const d = hav(R_[i - 1], R_[i]); suma += d; saltoMax = Math.max(saltoMax, d); if (R_[i][3] <= R_[i - 1][3]) crece = false; }
ok(crece && R_[0][3] === 0 && Math.abs(R_[R_.length - 1][3] - SEN.kmTotal) < 0.006, `km crecientes de 0 a ${R_[R_.length - 1][3]} (kmTotal ${SEN.kmTotal})`);
ok(Math.abs(suma / 1000 - SEN.kmTotal) < 0.01 && saltoMax < 10.5, `la suma de la ruta adelgazada da ${(suma / 1000).toFixed(3)} km; tramo más largo ${saltoMax.toFixed(1)} m`);
ok(hav(R_[0], [V.puerta[1], V.puerta[0]]) < 1 && hav(R_[R_.length - 1], [P.puerta[1], P.puerta[0]]) < 1 && hav(R_[0], [V.lon, V.lat]) < 15 && hav(R_[R_.length - 1], [P.lon, P.lat]) < 15,
  `la ruta va de puerta a puerta: empieza a ${hav(R_[0], [V.lon, V.lat]).toFixed(0)} m del centro de la casa de Villanueva y acaba a ${hav(R_[R_.length - 1], [P.lon, P.lat]).toFixed(0)} m del de la de Proaza`);
ok(SEN.minutosAPie === Math.round(SEN.kmTotal / 4.5 * 60) && SEN.minutosEnBici === Math.round(SEN.kmTotal / 15 * 60) && /4\.5 km\/h/.test(SEN.fuente.minutos), `minutos a velocidad declarada (y lo dice): ${SEN.minutosAPie} a pie (4,5 km/h), ${SEN.minutosEnBici} en bici (15 km/h)`);
ok(SEN.kmPorLaSenda > 2.5 && SEN.kmPorLaSenda < SEN.kmTotal, `${SEN.kmPorLaSenda} km son de la propia Senda (relación 3728481 de OSM); el resto, las calles hasta cada puerta`);
const TIPOS = ['casa', 'puente', 'tunel', 'mojon', 'area', 'lugar', 'enfrente', 'arroyo', 'pueblo'];
ok(H_.length >= 6 && H_[0].tipo === 'casa' && H_[0].km === 0 && H_[H_.length - 1].tipo === 'casa' && H_.every((h, i) => !i || h.km >= H_[i - 1].km) && H_.every((h) => h.nombre && TIPOS.includes(h.tipo) && [h.km, h.lat, h.lon, h.cota].every(Number.isFinite)),
  `${H_.length} hitos en orden: ` + H_.map((h) => `${h.nombre} ${coma(h.km, 2)}`).join(' · '));
ok(H_.slice(1, -1).every((h) => /^(node|way|relation)\/\d+$/.test(h.osm || '')), 'cada hito del camino lleva su elemento de OpenStreetMap');
ok(H_.some((h) => h.tipo === 'mojon' && h.kmSenda === 5) && H_.some((h) => h.tipo === 'puente' && h.rio === 'Río Trubia'), 'hay un mojón de km real de la Senda (km 5) y el puente sobre el río Trubia (río de OSM)');
ok(SEN.ferrocarril && /Trubia/.test(SEN.ferrocarril.nombre) && /Quirós/.test(SEN.ferrocarril.nombre) && /viasverdes\.com/.test(SEN.ferrocarril.fuente), `ferrocarril con fuente: ${SEN.ferrocarril.nombre} (${SEN.ferrocarril.fuente.slice(0, 60)}…)`);
const cotaR = L.lineal(R_.map((p) => p[3]), R_.map((p) => p[2]));
ok(H_.every((h) => h.tipo === 'casa' || Math.abs(cotaR(h.km) - h.cota) < 1.5), 'la cota de cada hito es la de la ruta en su km');
ok(V.cota > 160 && V.cota < 185 && P.cota > 195 && P.cota < 215 && SEN.cotaMax - SEN.cotaMin < 45, `cotas: Villanueva ${V.cota} m, Proaza ${P.cota} m; la ruta va de ${SEN.cotaMin} a ${SEN.cotaMax} m (casi llana: es una vía de tren)`);
const VU = ESC.vuelo;
ok(VU[0].p === 0 && VU[VU.length - 1].p === 1 && VU.every((v, i) => !i || (v.p > VU[i - 1].p && v.km >= VU[i - 1].km)) && VU.every((v) => v.pos.concat(v.mira).every(Number.isFinite)), `raíl de la cámara: ${VU.length} claves de p = 0 a 1, km sin retroceder`);
ok(Math.abs(ESC.kmFinal - R_[R_.length - 1][3]) < 1e-6 && ESC.cinta.length > 700 && ESC.hitos.length === H_.length && ESC.hitos.every((h, i) => h.km === H_[i].km && h.nombre === H_[i].nombre), 'la escena lleva los mismos hitos y km que lugar-senda.json');
ok(ESC.casas.villanueva.catastro === V.catastro && ESC.casas.proaza.catastro === P.catastro && Math.abs(ESC.casas.villanueva.rumboCara - 225) < 25 && Math.abs(ESC.casas.proaza.rumboCara - 135) < 25,
  `las casas en la escena: la caja de madera de Villanueva mira al ${ESC.casas.villanueva.rumboCara}° (suroeste) y las galerías de Proaza al ${ESC.casas.proaza.rumboCara}° (sureste)`);
const dir = path.join(RAIZ, 'img/lugar'), hay = new Set(fs.readdirSync(dir)), pide = new Set();
Object.values(ESC.rasters).forEach((r) => pide.add(r.archivo));
[ESC.orto.base.archivo, ESC.orto.lejos.archivo, ESC.mapa.archivo].forEach((a) => pide.add(a));
[ESC.orto.villanueva, ESC.orto.proaza, ...ESC.orto.bloques.filter((b) => b.archivos)].forEach((o) => Object.values(o.archivos).forEach((a) => pide.add(a)));
ok([...pide].every((a) => hay.has(a)) && [...hay].every((a) => pide.has(a)), `img/lugar: ${hay.size} ficheros, todos usados y ninguno de más` + ([...hay].filter((a) => !pide.has(a)).length ? ' · SOBRAN ' + [...hay].filter((a) => !pide.has(a)).join(', ') : ''));
const dimPng = (f) => { const b = fs.readFileSync(path.join(dir, f)); return [b.readUInt32BE(16), b.readUInt32BE(20)]; };
ok(Object.values(ESC.rasters).every((r) => { const d = dimPng(r.archivo); return d[0] === r.w && d[1] === r.h; }), 'tamaño de los PNG de alturas = el del JSON');
const mb = (fs_) => fs_.reduce((s, f) => s + fs.statSync(path.join(RAIZ, f)).size, 0) / 1048576;
const R3 = ESC.rasters, img = (a) => 'img/lugar/' + a;
const comun = ['data/lugar-senda.json', 'data/lugar-escena.json', 'vendor/three-0.160.0.module.min.js', 'js/lugar/escena.js', img(R3.lejos.archivo), img(ESC.orto.base.archivo), img(ESC.orto.lejos.archivo)];
const todo = (cal, rasters) => comun.concat(rasters.map(img), [img(ESC.orto.villanueva.archivos[cal]), img(ESC.orto.proaza.archivos[cal])], ESC.orto.bloques.filter((b) => b.archivos).map((b) => img(b.archivos[cal])));
const pAlta = mb(todo('alta', [R3.valle.archivo, R3.senda.archivo])), pBaja = mb(todo('baja', [R3.valle20.archivo]));
const pIni = mb(comun.concat([img(R3.valle.archivo), img(R3.senda.archivo), img(ESC.orto.villanueva.archivos.alta)]));
const pB = mb(['data/lugar-senda.json', 'data/lugar-escena.json', img(ESC.mapa.archivo), 'js/lugar.js', 'css/lugar.css']);
ok(pAlta < 6.5 && pBaja < 3 && pB < 0.6, `pesos: 3D escritorio ${pAlta.toFixed(2)} MB en total (${pIni.toFixed(2)} MB antes de enseñarse; el resto, según avanza), 3D móvil ${pBaja.toFixed(2)} MB, plan B ${(pB * 1024).toFixed(0)} KB (con js y css) · img/lugar ${mb([...hay].map(img)).toFixed(2)} MB`);

if (process.argv.includes('--sin-navegador')) { console.log(`\n${bien} bien, ${fallos} mal (sin navegador)`); process.exit(fallos ? 1 : 0); }

/* ---------- 3. plan B en el navegador, sin WebGL ---------- */
console.log('3. plan B en Chromium sin WebGL');
if (process.platform === 'win32' && !process.argv.includes('--aunque-haya-otra')) {
  const t = execSync('tasklist /FI "IMAGENAME eq chrome-headless-shell.exe" /NH', { encoding: 'utf8' });
  if (/chrome-headless-shell/i.test(t)) { console.log('  Hay otra prueba de Playwright en marcha (chrome-headless-shell.exe). Espera a que acabe y vuelve a lanzar.'); process.exit(2); }
}
const require = createRequire('C:/Users/alvar/Desktop/WEBS NEGOCIOS/alvarotaiagu.github.io/');
const { chromium } = require('playwright');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.woff2': 'font/woff2' };
const srv = http.createServer((req, res) => {
  const f = path.join(RAIZ, decodeURIComponent(new URL(req.url, 'http://x').pathname));
  if (!f.startsWith(RAIZ) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res);
});
await new Promise((z) => srv.listen(PUERTO, z));
const URLP = `http://localhost:${PUERTO}/scripts/lugar-prueba.html`;
const browser = await chromium.launch({ args: ['--disable-3d-apis', '--disable-webgl', '--disable-gpu'] });
const errDe = (page, lista) => {
  page.on('pageerror', (e) => lista.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error' || (m.type() === 'warning' && /Lugar/.test(m.text()))) lista.push(m.text()); });
  page.on('requestfailed', (q) => lista.push('falla ' + q.url()));
};
try {
  for (const [w, h] of [[1280, 800], [390, 844]]) {
    const ctxB = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, reducedMotion: 'reduce' });
    const page = await ctxB.newPage();
    const errores = []; errDe(page, errores);
    let pidioThree = false; page.on('request', (q) => { if (/three-0\.160|lugar\/escena\.js/.test(q.url())) pidioThree = true; });
    await page.goto(URLP + '?hora=10:30&fecha=2026-11-26');
    await page.waitForFunction(() => document.querySelector('[data-modulo="lugar"]').dataset.montado === '1');
    await page.locator('#lugar').scrollIntoViewIfNeeded();
    await page.waitForFunction(() => document.querySelectorAll('.lugar__mapa-hito').length > 3 && document.querySelector('[data-l="lectura"]').textContent.length > 5 && document.querySelector('.lugar__mapa-marco img').complete, null, { timeout: 8000 });
    const r = await page.evaluate(() => {
      const el = document.querySelector('[data-modulo="lugar"]'), marco = el.querySelector('.lugar__mapa-marco'), im = marco.querySelector('img');
      return {
        modo: el.dataset.modo, pista: getComputedStyle(el.querySelector('.lugar__pista')).display !== 'none', lienzo: !!el.querySelector('canvas.lugar__lienzo'),
        hitosMapa: el.querySelectorAll('.lugar__mapa-hito').length, casasMapa: [...el.querySelectorAll('.lugar__mapa-casa text')].map((t) => t.textContent), via: el.querySelector('.lugar__mapa-via').getTotalLength(),
        img: im.naturalWidth, marcoW: marco.clientWidth, marcoH: marco.clientHeight,
        cifras: [...el.querySelectorAll('.lugar__cifras p')].map((p) => p.textContent), lista: [...el.querySelectorAll('.lugar__lista li b')].map((x) => x.textContent),
        lectura: el.querySelector('[data-l="lectura"]').textContent, pie: el.querySelector('[data-l="perfilPie"]').textContent, cielo: el.querySelector('[data-l="cielo2d"]').textContent,
        boton: !el.querySelector('[data-l="a3d"]').hidden, anchoDoc: document.documentElement.scrollWidth, anchoVista: innerWidth,
        fuente: el.querySelector('.lugar__fuente').textContent,
      };
    });
    console.log(`   ${w}×${h}`);
    ok(r.modo === 'plano' && !r.pista && !r.lienzo && !pidioThree, 'plan B, sin pista, sin lienzo y sin pedir Three.js ni la escena (no se pinta WebGL)');
    ok(r.hitosMapa === H_.length - 2 && r.casasMapa.join('|') === 'Casa de Villanueva|Casa de Proaza' && r.via > 1000 && r.img === ESC.mapa.w && Math.abs(r.marcoW / r.marcoH - ESC.mapa.w / ESC.mapa.h) < 0.02,
      `el mapa (foto aérea con relieve, ${r.marcoW}×${r.marcoH} px) lleva la Senda, las dos casas y ${r.hitosMapa} hitos numerados`);
    ok(r.cifras[0].startsWith(coma(SEN.kmTotal)) && r.cifras[1].startsWith(String(SEN.minutosAPie)) && r.cifras[2].startsWith(String(SEN.minutosEnBici)) && r.cifras[3].includes(V.cota + ' → ' + P.cota), 'cifras: ' + r.cifras.join(' | '));
    ok(r.lista.length === H_.length && r.lista.every((n, i) => n === H_[i].nombre), 'la lista de hitos en su orden');
    ok(r.lectura.startsWith('km 0,00 · ') && r.lectura.endsWith('en la casa de Villanueva') && /exageradas ×\d+/.test(r.pie), `lectura inicial: «${r.lectura}»; pie del perfil: «${r.pie}»`);
    ok(/^A las 10:30: el sol está al sureste/.test(r.cielo), 'el cielo de ?fecha=2026-11-26&hora=10:30: ' + r.cielo.slice(0, 70));
    ok(/Instituto Geográfico Nacional \(CC BY 4\.0\)/.test(r.fuente) && /OpenStreetMap/.test(r.fuente) && /Catastro/.test(r.fuente), 'créditos a la vista: IGN (CC BY 4.0), OpenStreetMap y Catastro');
    ok(!r.boton, 'sin botón 3D (navegador automatizado y movimiento reducido)');
    ok(r.anchoDoc <= r.anchoVista, `sin scroll horizontal de página (${r.anchoDoc} ≤ ${r.anchoVista})`);
    const r2 = await page.evaluate(() => {
      const rg = document.querySelector('[data-l="regla"]'), lee = () => document.querySelector('[data-l="lectura"]').textContent;
      rg.value = '1.65'; rg.dispatchEvent(new Event('input', { bubbles: true })); const a = lee();
      rg.value = '2.8'; rg.dispatchEvent(new Event('input', { bubbles: true })); const b = lee();
      const act = document.querySelector('.lugar__lista li.es-actual b').textContent, cur = document.querySelector('[data-l="mcur"]').getAttribute('cx');
      rg.value = rg.max; rg.dispatchEvent(new Event('input', { bubbles: true })); const fin = lee();
      document.querySelector('.lugar__lista li:nth-child(3) button').click();
      return { a, b, act, cur, fin, c: lee(), max: rg.max, valor: rg.value };
    });
    ok(/^km 1,65 · 19\d m · en el Cercado Osero$/.test(r2.a) && /^km 2,80 · 19\d m · pasado el Palacio de los González Tuñón, a 5\d0 m del Puente sobre el río Trubia$/.test(r2.b) && r2.act === 'Palacio de los González Tuñón' && +r2.cur > 0 && /en la casa de Proaza$/.test(r2.fin),
      `la regla: «${r2.a}» · «${r2.b}» · «${r2.fin}»`);
    ok(r2.c.includes('en ' + L.conArticulo(H_[2])) && Math.abs(+r2.valor - H_[2].km) < 0.03 && Math.abs(+r2.max - SEN.kmTotal) < 0.01, `pulsar un hito de la lista lleva la regla a su km: «${r2.c}»`);
    if (w === 1280) {
      const co = await page.evaluate(async () => {
        const m = await (await fetch('../data/lugar-escena.json')).json();
        const dec = async (r) => {
          const b = await (await fetch('../img/lugar/' + r.archivo)).blob();
          const bmp = await createImageBitmap(b, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
          const c = document.createElement('canvas'); c.width = bmp.width; c.height = bmp.height;
          const g = c.getContext('2d'); g.drawImage(bmp, 0, 0); const d = g.getImageData(0, 0, c.width, c.height).data;
          return window.Escanda.lugar.muestreador(Object.assign({}, r, { w: c.width, h: c.height, data: Float32Array.from({ length: c.width * c.height }, (_, i) => (d[i * 4] * 256 + d[i * 4 + 1]) / 10 - 100) }));
        };
        const v = await dec(m.rasters.valle), s = await dec(m.rasters.senda), l = await dec(m.rasters.lejos);
        let peor = 0; m.hitos.forEach((h) => { if (h.tipo !== 'casa') peor = Math.max(peor, Math.abs(s(h.x, h.z) - h.y)); });
        const cv = m.casas.villanueva, cp = m.casas.proaza;
        return { v5: s(cv.x, cv.z), v10: v(cv.x, cv.z), p5: s(cp.x, cp.z), p10: v(cp.x, cp.z), peor, borde: Math.abs(v(m.caja.x0 + 1, 0) - l(m.caja.x0 + 1, 0)) };
      });
      ok(Math.abs(co.v5 - V.cota) < 1.5 && Math.abs(co.v10 - V.cota) < 3 && Math.abs(co.p5 - P.cota) < 1.5 && Math.abs(co.p10 - P.cota) < 3,
        `las casas en los PNG del 3D: Villanueva ${co.v5.toFixed(1)} m (5 m) / ${co.v10.toFixed(1)} (10 m), JSON ${V.cota}; Proaza ${co.p5.toFixed(1)} / ${co.p10.toFixed(1)}, JSON ${P.cota}`);
      ok(co.peor < 1.5 && co.borde < 60, `los hitos caen sobre el relieve (peor diferencia ${co.peor.toFixed(2)} m); escalón valle/lejos en el borde: ${co.borde.toFixed(0)} m`);
      const rep = await page.evaluate(() => { window.__lugar.destruir(); const el = document.querySelector('[data-modulo="lugar"]'); return { resp: !!el.querySelector('.respaldo'), clase: el.classList.contains('lugar-mod'), modo: el.dataset.modo }; });
      ok(rep.resp && !rep.clase && rep.modo === undefined, 'destruir() repone el HTML de respaldo');
    }
    ok(errores.length === 0, 'sin errores en consola' + (errores.length ? ': ' + errores.join(' | ') : ''));
    await ctxB.close();
  }
  // sin datos (el JSON no llega): el respaldo de Web no se rompe
  {
    const ctxN = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1, reducedMotion: 'reduce' });
    await ctxN.route('**/data/lugar-senda.json*', (q) => q.abort());
    const pg = await ctxN.newPage();
    await pg.goto(URLP); await pg.waitForFunction(() => document.querySelector('[data-modulo="lugar"]').dataset.montado === '1');
    await pg.waitForFunction(() => document.querySelector('.lugar--sin-datos'), null, { timeout: 5000 }).catch(() => {});
    const sn = await pg.evaluate(() => ({ cls: !!document.querySelector('.lugar--sin-datos'), plano: getComputedStyle(document.querySelector('.lugar__planob')).display }));
    ok(sn.cls && sn.plano === 'none', 'si no llegan los datos, el módulo no enseña un mapa vacío');
    await pg.evaluate(() => window.__lugar.destruir());
    await ctxN.close();
  }

  /* ---------- 4. la escena 3D se construye y se recorre, SIN WebGL ----------
     Three.js real, con un WebGLRenderer falso que no pinta (solo cuenta triángulos y mira que no haya NaN).
     Los shaders (GLSL) NO se compilan aquí: eso solo se ve en el Chrome de Álvaro. */
  console.log('4. escena 3D con renderizador falso (no pinta)');
  const ENVOLTORIO = `import * as T from '/vendor/three-0.160.0.module.min.js?real';
export * from '/vendor/three-0.160.0.module.min.js?real';
export class WebGLRenderer {
  constructor(o) { this.domElement = o.canvas; this.shadowMap = { enabled: false, type: 0, autoUpdate: true, needsUpdate: false };
    this.capabilities = { getMaxAnisotropy: () => 8 }; this.info = { render: { triangles: 0, calls: 0 } }; this._pr = 1; window.__pintadas = 0; }
  setPixelRatio(v) { this._pr = v; } getPixelRatio() { return this._pr; } setSize() {} compile() {}
  render(esc, cam) {
    window.__pintadas++; let tri = 0, calls = 0;
    esc.updateMatrixWorld();
    esc.traverse((o) => { if ((o.isMesh || o.isPoints || o.isSprite) && o.visible && o.geometry) { calls++; const g = o.geometry; let n = g.index ? g.index.count : g.attributes.position.count;
      if (g.drawRange && Number.isFinite(g.drawRange.count)) n = Math.min(n, g.drawRange.count); tri += n / 3 * (o.isInstancedMesh ? o.count : 1);
      for (const k of ['position', 'normal', 'uv']) { const pa = g.attributes[k] && g.attributes[k].array; if (pa && !window.__nan) { for (let i = 0; i < pa.length; i += 53) if (!Number.isFinite(pa[i])) { window.__nan = (o.name || o.type) + ' ' + k + ' ' + i; break; } } }
      if (g.index && !window.__nan) { const ia = g.index.array, np = g.attributes.position.count; for (let i = 0; i < ia.length; i += 31) if (!(ia[i] < np)) { window.__nan = (o.name || o.type) + ' índice fuera ' + i; break; } } } });
    this.info.render.triangles = tri; this.info.render.calls = calls;
    if (![cam.position.x, cam.position.y, cam.position.z, cam.quaternion.x, cam.quaternion.w].every(Number.isFinite)) throw new Error('cámara con NaN');
  }
  dispose() {} forceContextLoss() {}
}`;
  const fuerza3d = async (ctxB) => {
    await ctxB.route((u) => u.pathname.endsWith('/vendor/three-0.160.0.module.min.js') && !u.search.includes('real'),
      (q) => q.fulfill({ status: 200, contentType: 'text/javascript', body: ENVOLTORIO }));
  };
  const ctx3 = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1, reducedMotion: 'no-preference' });
  await fuerza3d(ctx3);
  const page = await ctx3.newPage();
  const errores = []; errDe(page, errores);
  await page.goto(URLP + '?lugar=3d&hora=13:30&fecha=2026-06-21');
  await page.locator('#lugar').scrollIntoViewIfNeeded();
  await page.waitForFunction(() => window.__lugar && window.__lugar.estado().t3 && window.__pintadas > 0 && window.__lugar.estado().cargado, null, { timeout: 60000 });
  const irP = async (pp) => {
    await page.evaluate((pp) => { const pista = document.querySelector('.lugar__pista'), e = document.querySelector('.lugar__escenario'); const y0 = pista.getBoundingClientRect().top + scrollY; scrollTo(0, y0 + pp * (pista.offsetHeight - e.offsetHeight)); }, pp);
    await page.waitForFunction((pp) => { const t = window.__lugar.estado().t3; return t && Math.abs(t.pVis - pp) < 0.0015; }, pp, { timeout: 20000 });
    await page.waitForFunction(() => { const a = window.__pintadas; return new Promise((z) => requestAnimationFrame(() => requestAnimationFrame(() => z(true)))); });
  };
  await irP(0);
  const e0 = await page.evaluate(() => ({ est: window.__lugar.estado(), modo: document.querySelector('[data-modulo="lugar"]').dataset.modo, nan: window.__nan || null,
    listo: document.querySelector('.lugar__escenario').classList.contains('lugar--listo'), km: document.querySelector('[data-l="km"]').textContent, hito: document.querySelector('[data-l="hito"]').textContent,
    cielo: document.querySelector('[data-l="cielo3d"]').textContent, sticky: getComputedStyle(document.querySelector('.lugar__escenario')).position,
    pista: document.querySelector('.lugar__pista').offsetHeight / innerHeight, tira: document.querySelectorAll('.lugar__tira-hitos button').length }));
  ok(e0.modo === '3d' && e0.listo && e0.sticky === 'sticky' && e0.pista > 4, `modo 3D montado; el escenario se queda pegado en una pista de ${e0.pista.toFixed(1)} pantallas y se enseña al llegar las texturas y la sombra`);
  ok(!e0.nan, 'ninguna geometría ni índice con NaN o fuera de rango' + (e0.nan ? ': ' + e0.nan : ''));
  const t0 = e0.est.t3;
  console.log('       triángulos', Math.round(t0.triangulos), '· llamadas', t0.llamadas, '· piezas de las casas', t0.piezasCasas, '· vecinos', t0.vecinos, '· bloques con ortofoto', t0.bloques);
  ok(t0.triangulos > 120000 && t0.triangulos < 700000 && t0.llamadas < 140, 'triángulos y llamadas de dibujo en un rango razonable');
  ok(t0.piezasCasas > 250 && t0.vecinos > 200, `las casas llevan sus piezas (${t0.piezasCasas}) y los vecinos del Catastro (${t0.vecinos})`);
  ok(e0.km === '0,0' && e0.hito === 'Casa de Villanueva' && e0.tira === H_.length, `p = 0: km ${e0.km}, «${e0.hito}»; la tira lleva ${e0.tira} hitos`);
  ok(t0.hCam > 1 && t0.hCam < 5 && t0.near < 0.5 && t0.casaSombra === 'villanueva', `al empezar la cámara está en la terraza de Villanueva, a ${t0.hCam.toFixed(1)} m del suelo (near ${t0.near.toFixed(2)}); el mapa de sombras va en esa casa`);
  ok(/^A las 13:30: el sol está al (sureste|sur), a 6\d°/.test(e0.cielo) && t0.sombras >= 1 && t0.sombraMedia > 0.75, `21-jun 13:30: ${e0.cielo} Relieve al sol: ${(t0.sombraMedia * 100).toFixed(0)} %`);
  const sh = await page.evaluate(() => window.__lugar._t3().shaders().map((s) => {
    const cuenta = (t, a, b) => t.split(a).length - t.split(b).length;
    return { clave: s.clave, uniformes: s.uniformes, inc: /#include/.test(s.v + s.f), llaves: cuenta(s.v, '{', '}') + cuenta(s.f, '{', '}'), parentesis: cuenta(s.v, '(', ')') + cuenta(s.f, '(', ')'),
      vMundoV: /varying vec3 vMundo;/.test(s.v) && /vMundo = \( modelMatrix \* mw_ \)\.xyz;/.test(s.v), relieve: /float factorRelieve = texture2D\( sRelieve, uvRelieve \)\.r;/.test(s.f) && /directLight\.color \*= factorRelieve;/.test(s.f),
      veces: s.f.split('directLight.color *= factorRelieve;').length - 1, cerca: /texelSuelo = mix\( texelSuelo, texelCerca, wCerca \);/.test(s.f), dup: (s.f.match(/uniform sampler2D sRelieve;/g) || []).length };
  }));
  ok(sh.every((s) => !s.inc && s.llaves === 0 && s.parentesis === 0 && s.vMundoV && s.relieve && s.veces === 1 && s.dup === 1) && sh[0].cerca && !sh[1].cerca && sh[0].uniformes.includes('mapCerca') && sh.every((s) => s.uniformes.includes('sRelieve')),
    `shaders parcheados (${sh.map((s) => s.clave).join(', ')}): la sombra del relieve entra una vez en la luz direccional, el suelo funde la ortofoto de detalle, llaves y paréntesis cuadran (SIN compilar)`);
  const cin = await page.evaluate(async () => {
    const t = window.__lugar._t3(), m = await (await fetch('../data/lugar-escena.json')).json(); let peor = 0, mal = 0;
    for (let i = 0; i < m.cinta.length; i += 3) { const c = m.cinta[i], d = t.alturaMalla(c[0], c[1]) - t.altura(c[0], c[1]); peor = Math.max(peor, Math.abs(d)); if (!Number.isFinite(d)) mal++; }
    return { peor, mal };
  });
  ok(cin.mal === 0 && cin.peor < 3, `la malla sigue al MDT bajo la Senda (peor diferencia ${cin.peor.toFixed(2)} m; la cinta va 0,6 m por encima de la malla)`);
  const tr = ESC.tramos, pDe = (km) => tr.sale + (tr.llega - tr.sale) * km / ESC.kmFinal;
  let hMin = 1e9, hMaxV = 0, andadoAnt = -1, creceAndado = true;
  for (const [km, hito, rot] of [[0.5, 'Casa de Villanueva', 'Area Recreativa Buyera'], [1.1, 'Area Recreativa Buyera', 'Mojón del km 5 de la Senda'], [1.7, 'Cercado Osero', 'Arroyo Serandi'], [2.2, 'Casa del Oso', null], [3.0, 'Palacio de los González Tuñón', 'Puente sobre el río Trubia']]) {
    await irP(pDe(km));
    const q = await page.evaluate(() => ({ km: document.querySelector('[data-l="km"]').textContent, hito: document.querySelector('[data-l="hito"]').textContent, sig: document.querySelector('[data-l="sig"]').textContent,
      rot: [...document.querySelectorAll('.lugar__rotulo.es-visible b')].map((b) => b.textContent), t: window.__lugar.estado().t3, cursor: document.querySelector('[data-l="cursor"]').style.left }));
    hMin = Math.min(hMin, q.t.hCam); hMaxV = Math.max(hMaxV, q.t.hCam); if (q.t.andado <= andadoAnt) creceAndado = false; andadoAnt = q.t.andado;
    const dMarca = Math.min(...ESC.cinta.filter((c) => Math.abs(c[2] - km) < 0.01).map((c) => Math.hypot(c[0] - q.t.marca[0], c[1] - q.t.marca[2])));
    ok(q.km === coma(km) && q.hito === hito && (!rot || q.rot.includes(rot)) && dMarca < 6 && Math.abs(parseFloat(q.cursor) - km / ESC.kmFinal * 100) < 0.4,
      `km ${q.km}: «${q.hito}» · ${q.sig} · rótulos: ${q.rot.join(' · ') || '(ninguno)'} · cámara a ${q.t.hCam.toFixed(0)} m del suelo`);
  }
  await irP(1);
  const fin = await page.evaluate(() => ({ km: document.querySelector('[data-l="km"]').textContent, hito: document.querySelector('[data-l="hito"]').textContent, sig: document.querySelector('[data-l="sig"]').textContent,
    rot: [...document.querySelectorAll('.lugar__rotulo.es-visible b')].map((b) => b.textContent), t: window.__lugar.estado().t3 }));
  ok(fin.km === coma(SEN.kmTotal) && fin.hito === 'Casa de Proaza' && /Has llegado/.test(fin.sig) && fin.t.hCam > 1 && fin.t.hCam < 5 && fin.t.casaSombra === 'proaza',
    `p = 1: km ${fin.km}, «${fin.hito}»; cámara en la calle de Proaza a ${fin.t.hCam.toFixed(1)} m del suelo, mapa de sombras en esa casa; ${fin.t.bloques} bloques de ortofoto cargados por el camino`);
  await irP(tr.llega - 0.02);
  const casiP = await page.evaluate(() => [...document.querySelectorAll('.lugar__rotulo.es-visible b')].map((b) => b.textContent));
  ok(casiP.includes('La Escanda · Proaza'), 'al llegar, el rótulo de la casa de Proaza: ' + casiP.join(' · '));
  ok(creceAndado && hMin > 20 && hMaxV < 120 && fin.t.bloques >= 8, `lo andado crece con el km; sobre la Senda la cámara va entre ${hMin.toFixed(0)} y ${hMaxV.toFixed(0)} m del suelo`);
  const luz = async (iso) => page.evaluate(async (iso) => {
    const t = window.__lugar._t3(), antes = window.__lugar.estado().t3.sombras; t.luces(new Date(iso));
    await new Promise((z) => { const f = () => (window.__lugar.estado().t3.sombras > antes ? z() : setTimeout(f, 50)); f(); });
    const e = window.__lugar.estado().t3; return { media: e.sombraMedia, sol: e.sol, noche: e.noche };
  }, iso);
  const tarde = await luz('2026-12-21T15:20:00Z'), nocheL = await luz('2026-12-21T23:00:00Z');
  ok(tarde.media < 0.6 && tarde.media > 0.02 && tarde.sol.altura > 2 && tarde.sol.altura < 12, `21-dic 16:20: sol a ${tarde.sol.altura.toFixed(1)}° al ${tarde.sol.azimut.toFixed(0)}°; el relieve deja al sol el ${(tarde.media * 100).toFixed(0)} % de la escena (el 21-jun a mediodía, ${(t0.sombraMedia * 100).toFixed(0)} %)`);
  ok(nocheL.noche === 1 && nocheL.sol.altura < -40, `21-dic 00:00: noche (${nocheL.noche}); la sombra del relieve pasa a ser la de la luna (${(nocheL.media * 100).toFixed(0)} % alumbrado)`);
  await irP(0.3);
  const salto = await page.evaluate(() => { const b = document.querySelector('[data-l="saltar"]'); b.focus(); const enfocable = document.activeElement === b; b.click(); const r = document.querySelector('.lugar__pista').getBoundingClientRect(); return { enfocable, abajo: r.bottom, vh: innerHeight, foco: document.activeElement.className }; });
  ok(salto.enfocable && salto.abajo < salto.vh * 0.3 && /lugar__fuente/.test(salto.foco), `«Saltar el paseo» (con teclado) deja el final de la pista a ${Math.round(salto.abajo)} px del borde de arriba y lleva el foco a lo que sigue`);
  await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
  await page.waitForFunction(() => new Promise((z) => setTimeout(() => z(true), 400)));
  const fuera = await page.evaluate(() => { const a = window.__pintadas; return new Promise((z) => setTimeout(() => z(window.__pintadas - a), 700)); });
  ok(fuera === 0, `fuera de pantalla no pinta (${fuera} fotogramas en 0,7 s)`);
  await page.evaluate(() => document.querySelector('[data-l="aplano"]').click());
  const pl = await page.evaluate(() => ({ modo: document.querySelector('[data-modulo="lugar"]').dataset.modo, boton: !document.querySelector('[data-l="a3d"]').hidden, hitos: document.querySelectorAll('.lugar__mapa-hito').length }));
  ok(pl.modo === 'plano' && pl.boton && pl.hitos === H_.length - 2, '«Ver el mapa» vuelve al plan B y ofrece volver al 3D');
  const rep = await page.evaluate(() => { window.__lugar.destruir(); return !!document.querySelector('[data-modulo="lugar"] .respaldo') && !document.querySelector('canvas.lugar__lienzo'); });
  ok(rep, 'destruir() con el 3D montado repone el respaldo y quita el lienzo');
  ok(errores.length === 0, 'sin errores en consola' + (errores.length ? ': ' + errores.join(' | ') : ''));
  await ctx3.close();

  // el móvil: plan B con botón y sin Three.js; al pulsar, monta el 3D
  const ctxM = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true, reducedMotion: 'no-preference' });
  await fuerza3d(ctxM);
  let pidioThree = false; const pedidas = [];
  const pm = await ctxM.newPage();
  pm.on('request', (q) => { if (/three-0\.160|lugar\/escena\.js/.test(q.url())) pidioThree = true; if (/img\/lugar\//.test(q.url())) pedidas.push(q.url().split('/').pop().split('?')[0]); });
  const erroresM = []; errDe(pm, erroresM);
  await pm.goto(URLP + '?lugar=3d');
  await pm.locator('#lugar').scrollIntoViewIfNeeded();
  await pm.waitForFunction(() => window.__lugar && document.querySelector('[data-modulo="lugar"]').dataset.montado === '1' && document.querySelectorAll('.lugar__lista li').length > 5);
  const m0 = await pm.evaluate(() => ({ modo: document.querySelector('[data-modulo="lugar"]').dataset.modo, boton: !document.querySelector('[data-l="a3d"]').hidden, t3: !!window.__lugar.estado().t3, ancho: document.documentElement.scrollWidth }));
  ok(m0.modo === 'plano' && m0.boton && !m0.t3 && !pidioThree && pedidas.every((a) => a === 'mapa-senda.webp') && m0.ancho <= 390, 'móvil: plan B con el botón «Ver el paseo en 3D», sin pedir Three.js ni el relieve (solo el mapa), sin scroll horizontal');
  await pm.evaluate(() => document.querySelector('[data-l="a3d"]').click());
  await pm.waitForFunction(() => window.__lugar.estado().t3 && window.__pintadas > 0 && window.__lugar.estado().cargado, null, { timeout: 60000 });
  const m1 = await pm.evaluate(() => ({ modo: document.querySelector('[data-modulo="lugar"]').dataset.modo, est: window.__lugar.estado(), ancho: document.documentElement.scrollWidth, nan: window.__nan || null }));
  ok(m1.modo === '3d' && m1.ancho <= 390 && !m1.nan && m1.est.t3.triangulos < t0.triangulos * 0.6, `al pulsar monta el 3D (móvil: ${Math.round(m1.est.t3.triangulos)} triángulos), sin scroll horizontal`);
  ok(pedidas.includes('alturas-valle20.png') && !pedidas.includes('alturas-valle.png') && !pedidas.includes('alturas-senda.png') && !pedidas.some((a) => /-1024\.webp/.test(a)), 'el móvil pide el relieve a 20 m y las ortofotos pequeñas: ' + [...new Set(pedidas)].length + ' ficheros');
  ok(erroresM.length === 0, 'móvil sin errores' + (erroresM.length ? ': ' + erroresM.join(' | ') : ''));
  await ctxM.close();

  /* ---------- 5. Three.js de verdad contra un contexto WebGL DE PEGA (sin GPU, no pinta) ---------- */
  console.log('5. Three.js real contra un contexto WebGL de pega (sin GPU, no pinta)');
  const ENVOLTORIO2 = `import * as T from '/vendor/three-0.160.0.module.min.js?real';
export * from '/vendor/three-0.160.0.module.min.js?real';
function pega(canvas) {
  if (typeof window.WebGL2RenderingContext === 'undefined') window.WebGL2RenderingContext = class WebGL2RenderingContext {};
  const C = window.WebGL2RenderingContext.prototype;
  window.__fuentes = []; window.__gl = { dibujos: 0, programas: 0, texturas: 0 };
  const num = { 34930: 16, 35660: 16, 35661: 32, 3379: 8192, 34076: 8192, 34921: 16, 36347: 4096, 36348: 30, 36349: 1024, 36183: 4, 34024: 8192, 32883: 2048, 35071: 2048, 34852: 8, 36063: 8 };
  const f = {
    getContextAttributes: () => ({ alpha: false, depth: true, stencil: false, antialias: true, premultipliedAlpha: true, preserveDrawingBuffer: false, powerPreference: 'default', failIfMajorPerformanceCaveat: false }),
    getParameter: (p) => p === 7938 ? 'WebGL 2.0 (de pega)' : p === 35724 ? 'WebGL GLSL ES 3.00 (de pega)' : (p === 3088 || p === 2978) ? new Int32Array([0, 0, 300, 150]) : p === 3386 ? new Int32Array([8192, 8192]) : (num[p] || 0),
    getExtension: () => null, getSupportedExtensions: () => [], getShaderPrecisionFormat: () => ({ precision: 23, rangeMin: 127, rangeMax: 127 }),
    createShader: (t) => ({ tipo: t }), shaderSource: (sh, src) => { sh.src = src; window.__fuentes.push({ tipo: sh.tipo === 35633 ? 'vert' : 'frag', src }); },
    createProgram: () => { window.__gl.programas++; return {}; }, createTexture: () => { window.__gl.texturas++; return {}; },
    getShaderParameter: () => true, getProgramParameter: (pr, p) => (p === 35714 || p === 35715 ? true : 0), getShaderInfoLog: () => '', getProgramInfoLog: () => '',
    getUniformLocation: () => null, getAttribLocation: () => -1, getActiveUniform: () => null, getActiveAttrib: () => null,
    checkFramebufferStatus: () => 36053, getError: () => 0, isContextLost: () => false,
    drawArrays: () => { window.__gl.dibujos++; }, drawElements: () => { window.__gl.dibujos++; }, drawArraysInstanced: () => { window.__gl.dibujos++; }, drawElementsInstanced: () => { window.__gl.dibujos++; },
  };
  const propios = { constructor: { name: 'WebGL2RenderingContext' }, canvas, drawingBufferWidth: 300, drawingBufferHeight: 150, drawingBufferColorSpace: 'srgb', unpackColorSpace: 'srgb' };
  return new Proxy(propios, {
    get(t, k) { if (Object.hasOwn(t, k)) return t[k]; if (Object.hasOwn(f, k)) return f[k]; if (typeof k === 'string' && typeof C[k] === 'number') return C[k];
      if (typeof k !== 'string') return undefined; return /^create/.test(k) ? () => ({}) : () => undefined; },
    set(t, k, v) { t[k] = v; return true; },
  });
}
export class WebGLRenderer extends T.WebGLRenderer {
  constructor(o) { super(Object.assign({}, o, { context: pega(o.canvas) })); window.__pintadas = 0; const r = this.render.bind(this); this.render = (e, c) => { window.__pintadas++; return r(e, c); }; }
  forceContextLoss() {}
}`;
  const ctx5 = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1, reducedMotion: 'no-preference' });
  await ctx5.route((u) => u.pathname.endsWith('/vendor/three-0.160.0.module.min.js') && !u.search.includes('real'), (q) => q.fulfill({ status: 200, contentType: 'text/javascript', body: ENVOLTORIO2 }));
  const p5 = await ctx5.newPage();
  const err5 = []; errDe(p5, err5);
  const avisos5 = []; p5.on('console', (m) => { if (/THREE\./.test(m.text())) avisos5.push(m.text().slice(0, 300)); });
  await p5.goto(URLP + '?lugar=3d&hora=19:00&fecha=2026-11-26');
  await p5.locator('#lugar').scrollIntoViewIfNeeded();
  await p5.waitForFunction(() => window.__lugar && window.__lugar.estado().t3 && window.__pintadas > 2 && window.__lugar.estado().cargado, null, { timeout: 60000 });
  await p5.evaluate(() => { const pista = document.querySelector('.lugar__pista'), e = document.querySelector('.lugar__escenario'); scrollTo(0, pista.getBoundingClientRect().top + scrollY + 0.5 * (pista.offsetHeight - e.offsetHeight)); });
  await p5.waitForFunction(() => Math.abs(window.__lugar.estado().t3.pVis - 0.5) < 0.002, null, { timeout: 20000 });
  const g5 = await p5.evaluate(() => ({ gl: window.__gl, fuentes: window.__fuentes, tri: window.__lugar.estado().t3.triangulos }));
  const dirSh = path.join(RAIZ, 'ref/raw/lugar-cache/shaders'); fs.rmSync(dirSh, { recursive: true, force: true }); fs.mkdirSync(dirSh, { recursive: true });
  const unicos = [...new Map(g5.fuentes.map((x) => [x.tipo + x.src, x])).values()];
  unicos.forEach((x, i) => fs.writeFileSync(path.join(dirSh, String(i).padStart(2, '0') + '-' + ((/#define SHADER_NAME (\w+)/.exec(x.src) || [])[1] || 'x') + '.' + x.tipo), x.src));
  ok(g5.gl.programas >= 5 && g5.gl.dibujos > 50 && unicos.length >= 8, `el WebGLRenderer de verdad recorre la escena (de noche) sin errores: ${g5.gl.programas} programas, ${unicos.length} shaders distintos, ${g5.gl.dibujos} llamadas de dibujo (a la nada), ${Math.round(g5.tri)} triángulos a mitad de camino`);
  const mios = unicos.filter((x) => /sRelieve/.test(x.src));
  const lint = (src) => {
    const sinCom = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
    const c = (a, b) => sinCom.split(a).length - sinCom.split(b).length, mal = [];
    if (c('{', '}')) mal.push('llaves'); if (c('(', ')')) mal.push('paréntesis'); if (c('[', ']')) mal.push('corchetes');
    if (/#include/.test(sinCom)) mal.push('#include sin resolver');
    if (!/^#version 300 es/.test(src)) mal.push('sin #version 300 es');
    const ifs = (sinCom.match(/^\s*#\s*if(def|ndef)?\b/gm) || []).length, endifs = (sinCom.match(/^\s*#\s*endif\b/gm) || []).length; if (ifs !== endifs) mal.push('#if/#endif');
    return mal;
  };
  const malos = unicos.map((x) => lint(x.src)).filter((m) => m.length);
  const fragSuelo = mios.find((x) => x.tipo === 'frag' && /mapCerca/.test(x.src) && /#define USE_MAP/.test(x.src));
  const dosLuces = fragSuelo && fragSuelo.src.split('directLight.color *= factorRelieve;').length - 1;
  ok(malos.length === 0 && mios.length >= 3 && !!fragSuelo && dosLuces === 2,
    `texto final de los shaders: ${mios.length} de fragmentos llevan la sombra del relieve (en las ${dosLuces} luces direccionales: sol y luna); el del suelo funde la ortofoto de detalle; cabecera #version 300 es, sin #include, llaves, paréntesis y #if cuadran (en ref/raw/lugar-cache/shaders/)` + (malos.length ? ' · MAL: ' + JSON.stringify(malos) : ''));
  ok(avisos5.length === 0 && err5.length === 0, 'Three.js no avisa de nada (texturas, materiales, uniformes)' + (avisos5.length + err5.length ? ': ' + avisos5.concat(err5).slice(0, 4).join(' | ') : ''));
  await p5.evaluate(() => window.__lugar.destruir());
  await ctx5.close();
} finally {
  await browser.close();
  srv.close();
}
console.log(`\n${bien} bien, ${fallos} mal`);
process.exit(fallos ? 1 : 0);
