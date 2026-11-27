/* Verificación de la web de La Escanda (Playwright, UN navegador, ventanas pequeñas, escala 1).
   Uso: node verificar.mjs            (puerto 8985, o el de la variable PUERTO; todo)
        node verificar.mjs 3 7        (solo esos bloques, para depurar)
   Sin capturas: lo que hay que mirar a ojo va en el README. El 3D NO se pinta: el navegador arranca con
   --disable-3d-apis, la página se abre con ?sin-webgl y js/lugar.js, css/lugar.css y vendor/ se sirven VACÍOS (del 3D solo
   se comprueba que existe su contenedor y que el respaldo se ve). Google Maps y YouTube se sirven falsos y cualquier otra
   petición a terceros se corta y se apunta: ninguna petición de verdad fuera, y menos a la web de la casa.
   Todo va con movimiento reducido salvo el bloque 14, una vez y al final. Mide comportamiento, no aspecto. */
import { createRequire } from 'node:module';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const require = createRequire('C:/Users/alvar/Desktop/WEBS NEGOCIOS/alvarotaiagu.github.io/');
const { chromium } = require('playwright');

const RAIZ = path.dirname(fileURLToPath(import.meta.url));
const PUERTO = +process.env.PUERTO || 8985;
const SOLO = process.argv.slice(2).map(Number).filter(Boolean);
const toca = (n) => !SOLO.length || SOLO.includes(n);
const TIPOS = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json',
  '.jpg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const VACIOS = new Set(['/js/lugar.js', '/css/lugar.css']);
const servidor = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]);
  if (p === '/') p = '/index.html';
  if (VACIOS.has(p) || p.startsWith('/vendor/') || p.startsWith('/js/lugar/')) { res.writeHead(200, { 'Content-Type': TIPOS[path.extname(p)] || 'text/plain' }); res.end(''); return; }
  const f = path.join(RAIZ, p);
  if (!f.startsWith(RAIZ) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end('no'); return; }
  res.writeHead(200, { 'Content-Type': TIPOS[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
});
servidor.on('error', (e) => { console.error(`El puerto ${PUERTO} está ocupado (¿otra sesión?): ${e.message}`); process.exit(2); });
await new Promise((r) => servidor.listen(PUERTO, r));
const BASE = `http://localhost:${PUERTO}/`;
const PAG = BASE + 'index.html?sin-webgl';

const fallos = [];
let nOk = 0;
const comprobar = (cond, m, detalle) => { if (cond) { nOk++; console.log('  ok     ' + m); } else { fallos.push(m); console.log('  FALLO  ' + m + (detalle !== undefined ? ' → ' + JSON.stringify(detalle).slice(0, 700) : '')); } };
const nota = (m) => console.log('  ·      ' + m);
const LLAVE = 'escanda-cookies';
const sinCookies = `try { localStorage.setItem('${LLAVE}', 'si'); } catch (e) {}`;
const existe = (f) => fs.existsSync(path.join(RAIZ, f));
const leer = (f) => fs.readFileSync(path.join(RAIZ, f), 'utf8');
const json = (f) => JSON.parse(leer(f));
const textoDe = (h) => h.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<style[\s\S]*?<\/style>/g, '').replace(/<!--[\s\S]*?-->/g, '').replace(/<svg class="sprite[\s\S]*?<\/svg>/g, '').replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ');
const D = json('data/escanda.json');
const SENDA = json('data/lugar-senda.json');
const DIST = json('data/distancias.json');
const OCUP = json('data/ocupacion.json');
const kmTxt = (v) => (Math.round(v * 10) / 10).toFixed(1).replace('.', ',').replace(/,0$/, '');
const minTxt = (m) => (m >= 60 ? Math.floor(m / 60) + ' h ' + String(m % 60).padStart(2, '0') + ' min' : m + ' min');
const KM = kmTxt(SENDA.kmTotal);
const SITIOS_OK = DIST.orden.filter((id) => !DIST.sitios[id].error);

/* ================= 1. archivos (sin navegador) ================= */
if (toca(1)) {
  console.log('\n1. Archivos, textos, fotos, datos y contrato');
  const htmls = fs.readdirSync(RAIZ).filter((f) => f.endsWith('.html') && !f.endsWith('.src.html'));
  comprobar(['index.html', '404.html', 'aviso-legal.html', 'privacidad.html', 'cookies.html', 'accesibilidad.html'].every((f) => htmls.includes(f)), 'están la página, el 404 y las cuatro legales');
  for (const f of htmls) {
    const s = leer(f);
    comprobar(/^<!DOCTYPE html>\s*<html lang="es">\s*<head>\s*<meta charset="utf-8">\s*<meta name="robots" content="noindex, nofollow">/.test(s), `${f}: charset lo primero, noindex, nofollow y lang="es"`);
    const ids = [...s.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
    const rep = ids.filter((x, i) => ids.indexOf(x) !== i);
    comprobar(rep.length === 0 && !/<!--parte:/.test(s) && !/\{\{[A-Z_]+\}\}/.test(s) && !/<!--[a-z-]+-->/.test(s), `${f}: sin ids repetidos y con todas las partes puestas`, [...new Set(rep)]);
  }
  comprobar(['.nojekyll', 'manifest.json', 'img/og.jpg', 'marca/favicon.svg', 'marca/favicon-32.png', 'marca/apple-touch-icon.png', 'marca/icono-512.png', 'css/fuentes.css'].every(existe), 'están .nojekyll, manifest, og, favicons y las letras');
  const html = leer('index.html');
  const rutas = new Set();
  for (const m of html.matchAll(/(src|srcset|href)="([^"]+)"/g)) for (const parte of (/srcset/.test(m[1]) ? m[2].split(',') : [m[2]])) {
    const r = parte.trim().split(/\s+/)[0].split('?')[0];
    if (r && r !== './' && !/^(https?:|mailto:|tel:|#|data:)/.test(r)) rutas.add(r);
  }
  const faltan = [...rutas].filter((r) => !existe(r) && !/^(css\/lugar\.css|js\/lugar\.js)$/.test(r));
  comprobar(faltan.length === 0, `index.html: existen los ${rutas.size} archivos que enlaza`, faltan);
  for (const m of leer('css/fuentes.css').matchAll(/url\(\.\.\/(fuentes\/[^)]+)\)/g)) if (!existe(m[1])) fallos.push('falta ' + m[1]);
  comprobar(!/fonts\.(googleapis|gstatic)\.com/.test(html + leer('css/fuentes.css') + leer('css/base.css')), 'las letras van autoalojadas: ninguna llamada a Google Fonts');
  // FOTOS: la regla dura
  const fotos = json('img/fotos/fotos.json');
  const publicado = htmls.map(leer).join('') + fs.readdirSync(path.join(RAIZ, 'img/fotos')).join(' ') + JSON.stringify(fotos);
  comprobar(!/img_actividades_|actividades_entorno/.test(publicado), 'ninguna foto de actividades (de terceros) ni la del embalse con piraguas (sin comprobar que sea de la zona)');
  comprobar(fotos.every((f) => /^img_(backgrounds|apartamentos)_/.test(f.fuente)) && fotos.every((f) => Math.max(...f.anchos) <= 1920), 'img/fotos: solo suyas y ninguna a más de 1920 px');
  comprobar(fotos.filter((f) => /^img_apartamentos_/.test(f.fuente)).every((f) => Math.max(...f.anchos) <= 513), 'las de galería, a su tamaño (513 px como mucho, nunca ampliadas)');
  comprobar(fotos.filter((f) => Math.max(...f.anchos) >= 1600).every((f) => f.nitidez >= 0.68), 'las que se sirven a 1600 px o más tienen nitidez medida ≥ 0,68 (scripts/nitidez.py)', fotos.filter((f) => Math.max(...f.anchos) >= 1600).map((f) => [f.nombre, f.nitidez]));
  const valle = fotos.find((f) => f.nombre === 'valle');
  comprobar(valle && valle.fuente === 'img_backgrounds_laescanda01.jpg' && valle.ancho === 1920, `portada: laescanda01 a 1920 px (nitidez ${valle && valle.nitidez})`);
  const faltanF = []; for (const f of fotos) for (const w of f.anchos) for (const e of ['webp', 'jpg']) if (!existe(`img/fotos/${f.nombre}-${w}.${e}`)) faltanF.push(`${f.nombre}-${w}.${e}`);
  comprobar(faltanF.length === 0, 'cada foto existe en sus anchos, en WebP y JPG', faltanF.slice(0, 5));
  // TEXTOS
  const texto = textoDe(html);
  const alts = [...html.matchAll(/(?:alt|aria-label|title)="([^"]*)"/g)].map((m) => m[1]).join(' ');
  const cadenas = ['js/candil.js', 'js/rosa.js', 'js/reserva.js', 'js/main.js'].map((f) => leer(f).replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '')).join('');
  comprobar(!/[—–]/.test(texto + alts) && !/[—–]/.test(cadenas), 'ni una raya (— ni –) en el texto, los alt, las etiquetas ni los textos de los módulos');
  comprobar(!/TODO|\[PENDIENTE\]/.test(texto) && !/lorem ipsum/i.test(texto), 'sin TODO ni texto de relleno');
  comprobar(/667 029 814/.test(texto) && /info@laescanda\.com/.test(texto) && /33114/.test(texto) && /33115/.test(texto) && /AT AS 146/.test(texto) && /AT AS 384/.test(texto), 'teléfono, correo, códigos postales y los dos registros (AT AS 146 y AT AS 384)');
  comprobar(/href="https:\/\/wa\.me\/34667029814"/.test(html) && !/wa\.me\/(?!34667029814)/.test(html) && /"wa":"34667029814"/.test(html), 'WhatsApp: el +34 667 029 814 de su web (también el que usa el calendario)');
  comprobar(!/\d+ reseñas|\d+ opiniones|estrellas|[0-9],[0-9] de 5|TripAdvisor/i.test(texto) && !/aggregateRating|"review"/i.test(html), 'sin opiniones, nota ni recuento (no se ha leído ninguna nota real)');
  comprobar(!/<iframe/.test(html), 'ningún iframe en el HTML (mapa y vídeo se crean al pedirlos)');
  comprobar(D.apartamentos.every((a) => new RegExp(`id="ap-${a.id}"[\\s\\S]*?<dt>Desde</dt><dd class="cifra">${a.baja}<small>€ la noche`).test(html) && html.includes(`Temporada alta <span class="cifra">${a.alta} €</span> · baja <span class="cifra">${a.baja} €</span>`)), 'las seis fichas con sus tarifas reales (baja y alta)');
  comprobar(/Más de 7 noches/.test(texto) && /30 %/.test(texto) && /Entre 15 y 7 días antes/.test(texto) && /Domingo de Ramos a Lunes de Pascua/.test(texto) && /Hora de entrada y de salida/.test(texto), 'condiciones reales: anticipo, cancelación, temporadas, descuento y lo que está por confirmar');
  comprobar(!/mesories|la mesoria es|una mesoria es|mesoria:? (se|era|es) /i.test(texto) && /rabil o pisón/.test(leer('data/escanda.json')) && /reunido\.uniovi\.es/.test(html), 'Pisón explicado con su fuente (Universidad de Oviedo); Mesoria sin explicar (no hay fuente buena)');
  comprobar(!/confiter/i.test(texto), 'no se publica la confitería (por confirmar si sigue abierta)');
  comprobar(!/43\.1662|-5\.7372/.test(html), 'no se usan las coordenadas falsas de miscasasrurales');
  // CONTRATO con Lugar 3D
  const scripts = [...html.matchAll(/<script src="(js\/[a-z]+\.js)[^"]*" defer><\/script>/g)].map((m) => m[1]);
  comprobar(scripts[0] === 'js/ahora.js' && scripts.includes('js/lugar.js') && scripts[scripts.length - 1] === 'js/main.js' && /<link rel="stylesheet" href="css\/lugar\.css/.test(html), 'contrato: ahora.js antes que los demás, lugar.js con defer, lugar.css en el head y main.js el último', scripts);
  comprobar(!/three(\.module)?(\.min)?\.js/.test(html), 'la Web no carga Three.js (lo carga Lugar)');
  comprobar(/<section class="lugar noche" id="lugar"[\s\S]*?<div data-modulo="lugar">\s*<div class="lugar__respaldo/.test(html), 'el hueco del 3D: <section id="lugar"> con <div data-modulo="lugar"> y su respaldo dentro');
  const base = leer('css/base.css');
  comprobar(['--fondo', '--superficie', '--texto', '--texto-suave', '--pizarra', '--oro', '--oro-texto', '--linea', '--letra-titular', '--letra-texto', '--letra-cifras'].every((v) => base.includes(v + ':')) && /\.noche, #lugar \{[^}]*--fondo:[^}]*--texto:[^}]*--texto-suave:/.test(base), 'variables comunes en base.css y redefinidas para fondo oscuro dentro de #lugar');
  comprobar(/C\.ahora = function/.test(leer('js/ahora.js')) && /get\('fecha'\)/.test(leer('js/ahora.js')) && /Escanda/.test(leer('js/ahora.js')), 'js/ahora.js: Escanda.ahora() con ?fecha= y ?hora=');
  // LA SENDA: las mismas cifras que el 3D
  comprobar(!existe('data/senda-provisional.json'), 'no hay senda provisional: manda data/lugar-senda.json (Lugar 3D)');
  comprobar(html.includes(`<span class="cifra">${KM}</span> km por la Senda del Oso`) && html.includes(`<span class="cifra">${SENDA.minutosAPie}</span> min a pie`) && html.includes(`<span class="cifra">${SENDA.minutosEnBici}</span> min en bici`), `«Dos casas, una senda»: ${KM} km, ${SENDA.minutosAPie} min a pie y ${SENDA.minutosEnBici} en bici, los de lugar-senda.json`);
  comprobar(['villanueva', 'proaza'].every((k) => DIST.casas[k].lat === SENDA.casas[k].lat && DIST.casas[k].lon === SENDA.casas[k].lon), 'las distancias parten de las mismas casas que el 3D (Catastro)');
  comprobar((html.match(/<li><span class="cifra">km [\d,]+<\/span><b>/g) || []).length === SENDA.hitos.length, `el respaldo de #lugar lista los ${SENDA.hitos.length} hitos de la senda`);
  // QUÉ HAY ALREDEDOR: solo OSRM
  const tabla = html.match(/<table class="tabla rosa__tabla">[\s\S]*?<\/table>/)[0];
  const okD = SITIOS_OK.every((id) => { const s = DIST.sitios[id]; return new RegExp(`data-sitio="${id}"[^\\n]*<td class="cifra">${kmTxt(s.desde.villanueva.km)} km · ${minTxt(s.desde.villanueva.min)}</td><td class="cifra">${kmTxt(s.desde.proaza.km)} km · ${minTxt(s.desde.proaza.min)}</td>`).test(tabla); });
  comprobar(okD && (tabla.match(/data-sitio=/g) || []).length === SITIOS_OK.length && SITIOS_OK.length >= 13, `Qué hay alrededor (sin JS): los ${SITIOS_OK.length} sitios con km y minutos de OSRM desde las dos casas`);
  comprobar(SITIOS_OK.every((id) => /^(node|way|relation)\/\d+$/.test(DIST.sitios[id].osm) && DIST.sitios[id].desde.villanueva.snap[1] < 250 && DIST.sitios[id].desde.proaza.snap[0] < 60), 'cada sitio con su id de OSM y la ruta pegada a la casa y al sitio (snap)');
  // RESERVAR: lectura real
  const ap = OCUP.apartamentos;
  comprobar(OCUP.leido && ['mesoria', 'pison', 'nuberu', 'trasgu', 'cuelebre', 'xana'].every((k) => ap[k] && ap[k].libre.length === OCUP.dias && /^[01]+$/.test(ap[k].libre)) && html.includes(OCUP.leido), `ocupación real leída el ${OCUP.leido} (${OCUP.dias} noches por apartamento, ${OCUP.peticiones} peticiones) y embebida`);
  comprobar(/TODAS las noches/.test(OCUP.comprobacion), '«Ocupado» comprobado con ventanas solapadas: ' + OCUP.comprobacion.slice(0, 80));
  const oc = leer('scripts/ocupacion.mjs');
  comprobar(/PAUSA = (1[5-9]\d\d|[2-9]\d\d\d)/.test(oc) && /comprova_dates\.php/.test(oc) && !/contacte|form_consulta|form_reserva|nom=|email=/i.test(oc.replace(/\/\*[\s\S]*?\*\//, '')), 'scripts/ocupacion.mjs: pausa ≥ 1,5 s, solo la consulta de disponibilidad, sin datos personales');
  comprobar(!/simula/i.test(texto + cadenas), 'nada de «simulación»');
  // letras: ninguna de la cartera
  const otras = fs.readdirSync(path.join(RAIZ, '..')).filter((d) => d.endsWith('-web') && d !== path.basename(RAIZ));
  const elegidas = fs.statSync(path.join(RAIZ, 'css/fuentes.css')).birthtimeMs;
  const conLetra = otras.filter((d) => { const f = path.join(RAIZ, '..', d, 'index.html'); return fs.existsSync(f) && /family=(Dosis|Lexend)\b|font-family:\s*"(Dosis|Lexend)"/.test(fs.readFileSync(f, 'utf8') + (fs.existsSync(path.join(RAIZ, '..', d, 'css/fuentes.css')) ? fs.readFileSync(path.join(RAIZ, '..', d, 'css/fuentes.css'), 'utf8') : '')); });
  const usadas = conLetra.filter((d) => fs.statSync(path.join(RAIZ, '..', d, 'index.html')).birthtimeMs < elegidas);
  comprobar(usadas.length === 0, `Dosis y Lexend no las usa ninguna otra web de la cartera (${otras.length} miradas)`, usadas);
  // la receta de borrado del mando, sobre copias en memoria
  const quitar = (s, a, b) => { const i = s.indexOf(a), j = s.indexOf(b, i); return i < 0 || j < 0 ? null : s.slice(0, i) + s.slice(j + b.length); };
  const cab = quitar(leer('partes/cabeza.html'), '// MANDO DE MAQUETA', '// fin del MANDO DE MAQUETA');
  const pieP = quitar(leer('partes/pie.html'), '<!-- MANDO DE MAQUETA', '<!-- fin del MANDO DE MAQUETA -->');
  const mj = quitar(leer('js/main.js'), '/* ============ 12. MANDO DE MAQUETA', '/* fin del MANDO DE MAQUETA */');
  const css = quitar(leer('css/estilos.css'), '/* MANDO DE MAQUETA', '/* fin del MANDO DE MAQUETA */');
  const restos = Object.entries({ cab, pieP, mj, css }).filter(([, s]) => !s || /revision|data-densidad|\.mando\b|id="mando"/.test(s)).map(([k, s]) => k + ': ' + (s ? s.match(/.{0,50}(revision|data-densidad|\.mando\b|id="mando").{0,30}/)[0] : 'sin sus marcas'));
  comprobar(restos.length === 0, 'receta de borrado del mando (README): tras quitar los cuatro bloques no queda rastro', restos);
  let sint = true; try { new vm.Script(mj); } catch (e) { sint = false; }
  comprobar(sint, 'main.js sigue siendo JS válido sin el bloque del mando');
  for (const f of ['aviso-legal.html', 'privacidad.html']) comprobar(/María Begoña Suárez González/.test(leer(f)) && /52610812Z/.test(leer(f)), `${f}: titular y NIF`);
  comprobar(/escanda-cookies/.test(leer('cookies.html')) && /YouTube/.test(leer('cookies.html')) && /Google Maps/.test(leer('cookies.html')), 'cookies.html: la clave local, YouTube y Google Maps');
  comprobar(/<symbol id="ser-nuberu"/.test(html) && /<symbol id="ser-xana"/.test(html) && /id="logo-tejado"/.test(html) && /id="logo-letras"/.test(html), 'los cuatro seres y el logo, calcados, van en línea');
}

/* ================= navegador ================= */
const necesitaNav = !SOLO.length || SOLO.some((n) => n > 1);
let browser = null;
const externas = [];
async function nueva(op = {}) {
  const ctxN = await browser.newContext({ viewport: op.viewport || { width: 1280, height: 800 }, deviceScaleFactor: 1, reducedMotion: op.movimiento ? 'no-preference' : 'reduce', hasTouch: !!op.touch, isMobile: !!op.movil, locale: 'es-ES', timezoneId: 'Europe/Madrid', javaScriptEnabled: op.sinJs ? false : true });
  if (!op.cookies) await ctxN.addInitScript(sinCookies);
  await ctxN.route('**/*', (route) => {
    const u = new URL(route.request().url());
    if (u.hostname === 'localhost') return route.continue();
    if (u.hostname === 'www.google.com' || u.hostname === 'www.youtube-nocookie.com') return route.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><title>falso</title><p>falso</p>' });
    externas.push(u.href);
    return route.abort();
  });
  const page = await ctxN.newPage();
  const errores = [];
  page.on('pageerror', (e) => errores.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/ERR_FAILED|Failed to load resource/.test(m.text())) errores.push(m.text()); });
  page.errores = errores;
  return { ctx: ctxN, page };
}
const ir = async (page, url) => { await page.goto(url, { waitUntil: 'load' }); await page.waitForFunction(() => window.Escanda && window.Escanda.web); };
const montar = async (page, sec, mod) => { await page.evaluate((s) => document.querySelector(s).scrollIntoView({ block: 'start' }), sec); await page.waitForFunction((m) => document.querySelector(`[data-modulo="${m}"][data-montado]`), mod, { timeout: 8000 }); await page.waitForTimeout(120); };
const sinDesborde = (page) => page.evaluate(() => { const w = document.documentElement.clientWidth; const anchos = [...document.querySelectorAll('main *, footer *, header *')].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && (r.right > w + 1 || r.left < -1) && !e.closest('svg, .portada__escena, .menu-movil, .galeria__fotos, .tabla-caja') && getComputedStyle(e).position !== 'fixed' && !e.classList.contains('vh'); }).slice(0, 4).map((e) => e.tagName + '.' + e.className); return { sw: document.documentElement.scrollWidth, w, anchos }; });
const pisa = (a, b) => a && b && a.l < b.r - 1 && a.r > b.l + 1 && a.t < b.b - 1 && a.b > b.t + 1;

if (necesitaNav) {
  browser = await chromium.launch({ args: ['--disable-3d-apis', '--disable-gpu', '--disable-webgl'] });
  try {

/* ================= 2. portada quieta (movimiento reducido): los cuatro a la vista, a cinco tamaños ================= */
if (toca(2)) {
  console.log('\n2. Portada «Los seres del valle» con movimiento reducido (cinco tamaños)');
  for (const [w, hh] of [[360, 640], [390, 844], [768, 1024], [1280, 800], [1920, 1080]]) {
    const { ctx: c, page } = await nueva({ viewport: { width: w, height: hh }, movil: w < 700, touch: w < 700 });
    await ir(page, PAG);
    await page.waitForFunction(() => { const i = document.querySelector('.escena__lienzo img'); return i.complete && i.naturalWidth > 0; });
    const m = await page.evaluate(() => {
      const r = (e) => { if (!e) return null; const b = e.getBoundingClientRect(); return { t: b.top, b: b.bottom, l: b.left, r: b.right, w: b.width, h: b.height }; };
      const esc = r(document.querySelector('#escena')), txt = r(document.querySelector('.portada__texto')), cab = r(document.querySelector('#cab'));
      const img = document.querySelector('.escena__lienzo img');
      return { esc, txt, cab, tit: r(document.querySelector('.portada__tit')), btn: r(document.querySelector('.portada__acc .btn--principal')), lineas: Math.round(document.querySelector('.portada__tit').getBoundingClientRect().height / parseFloat(getComputedStyle(document.querySelector('.portada__tit')).lineHeight)),
        seres: [...document.querySelectorAll('.ser')].map((s) => ({ id: s.dataset.ser, ...r(s), op: getComputedStyle(s).opacity })), candil: document.documentElement.classList.contains('con-candil'),
        img: { nat: img.naturalWidth, w: img.getBoundingClientRect().width, src: img.currentSrc.split('/').pop() }, sw: document.documentElement.scrollWidth, iw: document.documentElement.clientWidth, ih: innerHeight,
        cuaderno: document.querySelectorAll('.cuaderno__lista li').length, pista: getComputedStyle(document.querySelector('.pista--quieta')).display };
    });
    comprobar(!m.candil && m.seres.length === 4 && m.seres.every((s) => s.op === '1'), `${w}×${hh}: sin candil (movimiento reducido): los cuatro seres a la vista`, m.seres.map((s) => s.op));
    const dentro = m.seres.every((s) => s.l >= m.esc.l - 1 && s.r <= m.esc.r + 1 && s.t >= Math.max(m.esc.t, m.cab.b) - 1 && s.b <= m.esc.b + 1 && s.w > 30);
    comprobar(dentro, `${w}×${hh}: los cuatro caben en la foto, por debajo de la cabecera`, m.seres.map((s) => [s.id, Math.round(s.l), Math.round(s.t), Math.round(s.r), Math.round(s.b)]).concat([[m.esc.l, m.esc.t, m.esc.r, m.esc.b]]));
    comprobar(m.seres.every((s) => !pisa(s, m.txt)) && m.seres.every((s, i) => m.seres.every((o, j) => i === j || !pisa(s, o))), `${w}×${hh}: ningún ser queda bajo el texto ni encima de otro`, m.seres.map((s) => [s.id, Math.round(s.l), Math.round(s.t)]));
    comprobar(m.btn.b <= m.ih + 1 || w < 700, `${w}×${hh}: «Ver fechas» a la vista sin bajar (en el móvil, la foto va arriba y el texto debajo)`, { btn: m.btn, ih: m.ih });
    comprobar(m.tit.t >= m.cab.b - 1 && m.lineas <= (w >= 1000 ? 3 : 5), `${w}×${hh}: el titular no pisa la cabecera y ocupa ${m.lineas} líneas`, m.lineas);
    comprobar(m.img.nat >= Math.min(1920, m.img.w) - 1, `${w}×${hh}: la foto se sirve a ${m.img.nat} px para ${Math.round(m.img.w)} px de ancho (no se amplía)`, m.img);
    comprobar(m.sw <= m.iw && m.cuaderno === 4 && m.pista !== 'none', `${w}×${hh}: sin scroll horizontal; el cuaderno con los cuatro y la pista quieta`, [m.sw, m.iw]);
    comprobar(page.errores.length === 0, `${w}×${hh}: sin errores en la consola`, page.errores);
    await c.close();
  }
}

/* ================= 3. dos casas, una senda, y el vídeo a petición ================= */
if (toca(3)) {
  console.log('\n3. Dos casas, una senda');
  const { ctx: c, page } = await nueva();
  await ir(page, PAG);
  await page.evaluate(() => document.querySelector('#casas').scrollIntoView());
  await page.waitForFunction(() => [...document.querySelectorAll('.casas__foto img')].every((i) => i.complete && i.naturalWidth > 0));
  const m = await page.evaluate(() => ({ fotos: [...document.querySelectorAll('.casas__foto img')].map((i) => ({ nat: i.naturalWidth, w: Math.round(i.getBoundingClientRect().width) })), d: document.querySelector('.senda-dib__linea').getAttribute('d').length, dash: getComputedStyle(document.querySelector('.senda-dib__linea')).strokeDashoffset, frase: document.querySelector('.casas__frase').textContent }));
  comprobar(m.fotos.length === 2 && m.fotos.every((f) => f.nat >= f.w && f.w > 380), 'las dos fachadas, grandes y sin ampliar', m.fotos);
  comprobar(m.d > 400 && /Nosotros solo nos hemos ocupado de puertas adentro/.test(m.frase), 'el trazado real de la senda y su frase «Nosotros solo nos hemos ocupado de puertas adentro…»');
  await page.click('#video-btn');
  const v = await page.evaluate(() => { const f = document.querySelector('#video iframe'); return f && f.src; });
  comprobar(v && /^https:\/\/www\.youtube-nocookie\.com\/embed\/6yyzS7L2-M4/.test(v), 'el vídeo solo existe tras pulsar, desde youtube-nocookie', v);
  comprobar(page.errores.length === 0, 'sin errores en la consola', page.errores);
  await c.close();
}

/* ================= 4. Villanueva: pestañas de los cuatro seres, fichas y galerías ================= */
if (toca(4)) {
  console.log('\n4. El cuento, en Villanueva: pestañas, fichas y galerías por estancia');
  const { ctx: c, page } = await nueva();
  await ir(page, PAG);
  await page.evaluate(() => document.querySelector('#villanueva').scrollIntoView());
  const vis = () => page.evaluate(() => [...document.querySelectorAll('#fichas-villanueva .ficha')].filter((f) => getComputedStyle(f).display !== 'none').map((f) => f.dataset.apto));
  comprobar(JSON.stringify(await vis()) === '["nuberu"]', 'al entrar, solo la ficha del Nuberu (pestaña elegida)', await vis());
  await page.click('#tab-trasgu');
  comprobar(JSON.stringify(await vis()) === '["trasgu"]' && await page.getAttribute('#tab-trasgu', 'aria-selected') === 'true', 'al pulsar el Trasgu, su ficha');
  await page.focus('#tab-trasgu'); await page.keyboard.press('ArrowRight');
  comprobar(JSON.stringify(await vis()) === '["cuelebre"]' && await page.evaluate(() => document.activeElement.id) === 'tab-cuelebre', 'con la flecha derecha, el Cuélebre (y el foco va a su pestaña)');
  await page.keyboard.press('End');
  const x = await page.evaluate(() => { const f = document.querySelector('#ap-xana'); return { vis: getComputedStyle(f).display !== 'none', cifras: [...f.querySelectorAll('.ficha__cifras dd')].map((d) => d.textContent.trim()), dest: f.textContent.includes('Baño propio'), sel: document.querySelector('#tab-xana').getAttribute('aria-selected') }; });
  comprobar(x.vis && x.sel === 'true' && x.cifras[0] === '4' && x.cifras[1] === '2' && x.cifras[2] === '2' && x.cifras[3].startsWith('120') && x.dest, 'Fin: la Xana, con sus cifras grandes (4 personas, 2 dormitorios, 2 baños, desde 120 €) y el baño propio', x);
  const nub = await page.evaluate(() => document.querySelector('#ap-nuberu').textContent);
  comprobar(/Adaptado/.test(nub) && /a personas con discapacidad/.test(nub), 'el Nuberu, adaptado a personas con discapacidad');
  // la galería: el índice marca la estancia y lleva a su foto
  await page.click('#tab-xana');
  const g = await page.evaluate(async () => {
    const gal = document.querySelector('#ap-xana .galeria'), b = [...gal.querySelectorAll('.galeria__indice button')].find((x) => x.dataset.estancia === 'Cocina');
    b.click(); await new Promise((r) => setTimeout(r, 400));
    const tira = gal.querySelector('.galeria__fotos'), li = [...tira.children].find((l) => l.dataset.estancia === 'Cocina');
    return { cur: b.getAttribute('aria-current'), dx: Math.abs(li.getBoundingClientRect().left - tira.getBoundingClientRect().left), n: tira.children.length, imgs: [...tira.querySelectorAll('img')].every((i) => i.naturalWidth === 0 || i.naturalWidth >= i.getBoundingClientRect().width) };
  });
  comprobar(g.cur === 'true' && g.dx < 4 && g.n === 6 && g.imgs, 'galería de la Xana: «Cocina» en el índice lleva a su foto y la marca; seis fotos, ninguna ampliada', g);
  // el visor: una foto de la galería se abre más grande, con flechas y teclado, y al cerrar el foco vuelve a la foto
  await page.click('#tab-xana');
  await page.locator('#ap-xana .galeria__ampliar').nth(2).click();
  await page.waitForSelector('dialog.visor[open]', { timeout: 4000 });
  const vi = await page.evaluate(() => { const i = document.querySelector('.visor__foto img'), r = i.getBoundingClientRect(), t = document.querySelectorAll('#ap-xana .galeria__ampliar img')[2].getBoundingClientRect(); return { w: Math.round(r.width), tira: Math.round(t.width), nat: i.naturalWidth, cuenta: document.querySelector('.visor__cuenta').textContent, texto: document.querySelector('.visor__texto').textContent, dentro: r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight }; });
  comprobar(vi.w > vi.tira * 1.4 && vi.dentro && /^3 de \d+$/.test(vi.cuenta) && vi.texto.length > 3 && vi.w <= (vi.nat || 513) * 1.75, 'visor: la foto se abre mucho más grande que en la tira, entera en pantalla y sin pasar de ~1,7× su tamaño real', vi);
  await page.keyboard.press('ArrowRight');
  const v2 = await page.evaluate(() => document.querySelector('.visor__cuenta').textContent);
  await page.keyboard.press('ArrowLeft'); await page.keyboard.press('ArrowLeft');
  const v3 = await page.evaluate(() => document.querySelector('.visor__cuenta').textContent);
  comprobar(v2.startsWith('4 de') && v3.startsWith('2 de'), 'visor: las flechas del teclado pasan a la siguiente y a la anterior', { v2, v3 });
  await page.keyboard.press('Escape');
  const vc = await page.evaluate(() => ({ abierto: !!document.querySelector('dialog.visor[open]'), foco: document.activeElement.className, bloqueo: getComputedStyle(document.documentElement).overflow }));
  comprobar(!vc.abierto && vc.foco === 'galeria__ampliar' && vc.bloqueo !== 'hidden', 'visor: Esc lo cierra, el foco vuelve a una foto de la galería y la página vuelve a desplazarse', vc);
  // «Ver fechas» del Cuélebre lleva al calendario con el Cuélebre elegido
  await page.click('#tab-cuelebre');
  await page.click('#ap-cuelebre [data-reservar="cuelebre"]');
  await page.waitForFunction(() => document.querySelector('[data-modulo="reserva"][data-montado]'), null, { timeout: 8000 });
  await page.waitForTimeout(400);
  const r = await page.evaluate(() => ({ apto: window.Escanda.reserva && document.querySelector('#cal-aptos [aria-checked="true"]').dataset.apto, y: Math.round(document.querySelector('#reservar').getBoundingClientRect().top) }));
  comprobar(r.apto === 'cuelebre' && Math.abs(r.y) < 120, '«Ver fechas del Cuélebre» lleva a «Elige fechas» con el Cuélebre elegido', r);
  comprobar(page.errores.length === 0, 'sin errores en la consola', page.errores);
  await c.close();
}

/* ================= 5. Proaza, #lugar y la tabla sobria ================= */
if (toca(5)) {
  console.log('\n5. El grano, en Proaza, y el hueco del 3D');
  const { ctx: c, page } = await nueva();
  await ir(page, PAG);
  await page.evaluate(() => document.querySelector('#proaza').scrollIntoView());
  const p = await page.evaluate(() => ({ fichas: [...document.querySelectorAll('.fichas--grano .ficha')].map((f) => ({ id: f.dataset.apto, vis: getComputedStyle(f).display !== 'none', masc: /Mascotas/.test(f.textContent), espiga: !!f.querySelector('.espiga-dib') })), cols: getComputedStyle(document.querySelector('.fichas--grano')).gridTemplateColumns.split(' ').length, vistazo: getComputedStyle(document.querySelector('.vistazo')).display, pison: document.querySelector('#ap-pison').textContent }));
  comprobar(p.fichas.length === 2 && p.fichas.every((f) => f.vis && f.masc && f.espiga) && p.cols === 2, 'Mesoria y Pisón, lado a lado, cada una con su espiga del logo y las mascotas admitidas', p.fichas);
  comprobar(/Bañera/.test(p.pison) && /Mirador y balcón/.test(p.pison) && /rabil o pisón|despega el grano/.test(p.pison), 'el Pisón: bañera de hidromasaje, mirador y balcón, y qué es un pisón (con fuente)');
  comprobar(p.vistazo === 'none', 'la tabla «Los seis, de un vistazo» solo sale en la versión sobria');
  await page.evaluate(() => document.querySelector('#lugar').scrollIntoView());
  await page.waitForTimeout(500);
  const l = await page.evaluate(() => { const sec = document.querySelector('#lugar'), m = sec.querySelector('[data-modulo="lugar"]'), r = sec.querySelector('.lugar__respaldo'); return { fondo: getComputedStyle(sec).backgroundColor, existe: !!m, respaldo: r && r.getBoundingClientRect().height > 100 && getComputedStyle(r).visibility !== 'hidden', hitos: sec.querySelectorAll('.lugar__hitos li').length, sub: sec.querySelector('.sec-sub').textContent }; });
  comprobar(l.existe && l.respaldo && l.hitos === SENDA.hitos.length && /46, 52, 62/.test(l.fondo), '#lugar: oscura, con su contenedor y el respaldo a la vista (sin el 3D, servido vacío)', l);
  comprobar(/1874/.test(l.sub) && /1963/.test(l.sub), 'la Senda sobre el ferrocarril minero (1874-1963), con su fuente');
  comprobar(page.errores.length === 0, 'sin errores en la consola', page.errores);
  await c.close();
}

/* ================= 6. qué hay alrededor: la rosa de minutos ================= */
if (toca(6)) {
  console.log('\n6. Qué hay alrededor: desde las dos casas');
  const { ctx: c, page } = await nueva();
  await ir(page, PAG);
  await montar(page, '#alrededor', 'rosa');
  const est = () => page.evaluate(() => [...window.Escanda.web.montados].find(([el]) => el.dataset.modulo === 'rosa')[1].inst.estado());
  const s0 = await est();
  const esperado = (o, mm) => SITIOS_OK.filter((id) => DIST.sitios[id].desde[o].min <= mm).sort();
  comprobar(s0.origen === 'villanueva' && s0.min === 20 && JSON.stringify(s0.dentro.sort()) === JSON.stringify(esperado('villanueva', 20)), `de entrada: desde Villanueva, 20 min: ${s0.dentro.length} sitios encendidos`, s0);
  const enc = await page.evaluate(() => ({ svg: document.querySelectorAll('.rosa__punto.es-dentro').length, lista: document.querySelectorAll('.rosa__lista button.es-dentro').length }));
  comprobar(enc.svg === s0.dentro.length && enc.lista === s0.dentro.length, 'los mismos encendidos en el dibujo y en la lista', enc);
  await page.click('[data-origen="proaza"]');
  const s1 = await est();
  comprobar(s1.origen === 'proaza' && JSON.stringify(s1.dentro.sort()) === JSON.stringify(esperado('proaza', 20)), 'desde Proaza se recalcula todo', s1.dentro);
  await page.focus('#rosa-min'); for (let i = 0; i < 10; i++) await page.keyboard.press('ArrowRight');
  const s2 = await est();
  comprobar(s2.min === 30 && JSON.stringify(s2.dentro.sort()) === JSON.stringify(esperado('proaza', 30)), 'con el teclado (flechas en el deslizador), 30 min', s2.min);
  await page.click('.rosa__lista button[data-sitio="somiedo"]');
  const f = await page.evaluate(() => document.querySelector('#rosa-ficha').textContent);
  const so = DIST.sitios.somiedo;
  comprobar(new RegExp(minTxt(so.desde.proaza.min)).test(f) && f.includes(kmTxt(so.desde.proaza.km) + ' km') && f.includes(kmTxt(so.desde.villanueva.km) + ' km') && (await est()).min >= so.desde.proaza.min, 'al elegir Somiedo: su ficha con los minutos y km de OSRM desde las dos casas, y la luz llega hasta él', f.slice(0, 160));
  await page.click('.rosa__lista button[data-sitio="casaoso"]');
  const f2 = await page.evaluate(() => document.querySelector('#rosa-ficha').textContent);
  comprobar(/al otro lado del río Trubia/.test(f2) && f2.includes('km ' + kmTxt(DIST.sitios.casaoso.senda.villanueva)), 'la Casa del Oso: enfrente de la Senda, en su km (el mismo hito del 3D)', f2.slice(0, 200));
  const dest = await page.evaluate(() => document.querySelector('.rosa__destacados').textContent);
  comprobar(/Senda del Oso/.test(dest) && /Desfiladero de las Xanas/.test(dest) && dest.includes(KM + ' km'), 'la Senda del Oso y el Desfiladero de las Xanas, destacados', dest.slice(0, 120));
  comprobar(page.errores.length === 0, 'sin errores en la consola', page.errores);
  await c.close();
}

/* ================= 7. reservar: ocupación real, precio y WhatsApp ================= */
if (toca(7)) {
  console.log('\n7. Elige fechas: ocupación real, filtros, precio y WhatsApp');
  const { ctx: c, page } = await nueva();
  await ir(page, PAG + '&fecha=2026-11-26');
  await montar(page, '#reservar', 'reserva');
  const leido = await page.evaluate(() => document.querySelector('.cal__leido').textContent);
  comprobar(/Ocupación real/.test(leido) && /de 2026 a las \d\d:\d\d/.test(leido), 'la fecha y la hora de la lectura, a la vista: ' + leido.slice(0, 90));
  // Semana Santa y verano
  const t = await page.evaluate(() => ['2027-03-20', '2027-03-21', '2027-03-29', '2027-03-30', '2027-06-30', '2027-07-01', '2027-08-31', '2027-09-01'].map((d) => window.Escanda.esAlta(d)));
  comprobar(JSON.stringify(t) === '[false,true,true,false,false,true,true,false]', 'temporada alta: de Domingo de Ramos (21-3-2027) a Lunes de Pascua (29-3-2027) y del 1-7 al 31-8, incluidos', t);
  const R = 'const r=[...window.Escanda.web.montados].find(([el])=>el.dataset.modulo==="reserva")[1].inst;';
  const pr = await page.evaluate(new Function(R + 'return [r.precio("pison","2027-07-10","2027-07-13"), r.precio("nuberu","2027-01-11","2027-01-19"), r.precio("mesoria","2027-01-11","2027-01-14",{cama:true,mascota:true}), r.precio("xana","2027-06-29","2027-07-02")];'));
  comprobar(pr[0].total === 375 && pr[1].n === 8 && pr[1].total === 576 && pr[2].total === 270 && pr[3].total === 2 * 120 + 135, 'precios: Pisón 3 noches en alta = 375 €; Nuberu 8 noches en baja = 640 − 10 % = 576 €; Mesoria 3 noches + cama + mascota = 270 €; Xana a caballo de temporada (29-6 a 2-7: dos noches en baja y una en alta) = 375 €', pr.map((p) => p.total));
  // un día ocupado de verdad, según la lectura
  const iOc = OCUP.apartamentos.mesoria.libre.indexOf('0');
  const dOc = new Date(Date.parse(OCUP.desde) + iOc * 864e5).toISOString().slice(0, 10);
  await page.click('#cal-aptos [data-apto="mesoria"]');
  const mes = dOc.slice(0, 7);
  for (let i = 0; i < 14; i++) { if (await page.evaluate((m) => !!document.querySelector(`.dia[data-f^="${m}"]`), mes)) break; await page.click('#cal-sig'); }
  const cl = await page.evaluate((d) => document.querySelector(`.dia[data-f="${d}"]`).className, dOc);
  comprobar(/es-ocupado/.test(cl), `la noche del ${dOc}, ocupada en la Mesoria según su web, sale ocupada`, cl);
  // filtros
  await page.click('#cal-aptos [data-apto=""]');
  await page.check('#cal-mascota');
  const mas = await page.evaluate(new Function(R + 'return { c: r.estado().candidatos, dis: [...document.querySelectorAll("#cal-aptos [data-apto]")].filter(b=>b.disabled).map(b=>b.dataset.apto) };'));
  comprobar(JSON.stringify(mas.c) === '["mesoria","pison"]' && ['nuberu', 'trasgu', 'cuelebre', 'xana'].every((k) => mas.dis.includes(k)), 'con mascota, solo Mesoria y Pisón (en Villanueva no se admiten)', mas);
  await page.uncheck('#cal-mascota');
  await page.click('#cal-mas'); await page.click('#cal-mas');
  const cuatro = await page.evaluate(new Function(R + 'return r.estado();'));
  comprobar(cuatro.personas === 4 && JSON.stringify(cuatro.candidatos.slice().sort()) === '["mesoria","pison","xana"]', 'cuatro personas: Mesoria (con el sofá cama), Pisón y Xana', cuatro.candidatos);
  await page.click('#cal-menos'); await page.click('#cal-menos');
  // elegir fechas libres en el Pisón: las primeras 3 noches seguidas libres
  const lib = OCUP.apartamentos.pison.libre; let i0 = lib.indexOf('111', 10);
  const f0 = new Date(Date.parse(OCUP.desde) + i0 * 864e5).toISOString().slice(0, 10), f1 = new Date(Date.parse(OCUP.desde) + (i0 + 3) * 864e5).toISOString().slice(0, 10);
  await page.click('#cal-aptos [data-apto="pison"]');
  await page.evaluate(() => { while (!document.querySelector('#cal-ant').disabled) document.querySelector('#cal-ant').click(); });
  for (const f of [f0, f1]) { for (let i = 0; i < 14; i++) { if (await page.evaluate((x) => !!document.querySelector(`.dia[data-f="${x}"]`), f)) break; await page.click('#cal-sig'); } await page.click(`.dia[data-f="${f}"]`); }
  const wa = await page.evaluate(() => { const a = document.querySelector('[data-wa="pison"]'); return a && { href: a.href, txt: decodeURIComponent(a.href.split('text=')[1] || ''), total: document.querySelector('[data-oferta="pison"] .oferta__total').textContent }; });
  const pEsp = (await page.evaluate(new Function(R + `return r.precio("pison","${f0}","${f1}");`))).total;
  comprobar(wa && /^https:\/\/wa\.me\/34667029814\?text=/.test(wa.href) && /apartamento Pisón \(Proaza\)/.test(wa.txt) && /3 noches, 2 personas/.test(wa.txt) && wa.txt.includes(String(pEsp)) && wa.total.includes(String(pEsp)), `«Pedir por WhatsApp» con el mensaje escrito: «${wa && wa.txt.slice(0, 120)}…»`, wa);
  comprobar(page.errores.length === 0, 'sin errores en la consola', page.errores);
  await c.close();
}

/* ================= 8. contacto, mapa y cookies ================= */
if (toca(8)) {
  console.log('\n8. Contacto, mapa a petición y cookies');
  const { ctx: c, page } = await nueva({ cookies: true });
  await ir(page, PAG);
  const ck = await page.evaluate(() => getComputedStyle(document.querySelector('#cookies')).display);
  comprobar(ck === 'flex', 'el aviso de cookies sale la primera vez');
  await page.click('#ck-si');
  const ck2 = await page.evaluate((k) => ({ d: getComputedStyle(document.querySelector('#cookies')).display, v: localStorage.getItem(k) }), LLAVE);
  comprobar(ck2.d === 'none' && ck2.v === 'si', '«Entendido» lo cierra de verdad y lo recuerda', ck2);
  comprobar(await page.evaluate(() => !document.querySelector('#mapa iframe')), 'sin iframe del mapa hasta pulsar');
  await page.evaluate(() => document.querySelector('#contacto').scrollIntoView());
  await page.click('#mapa-btn');
  const mp = await page.evaluate(() => { const f = document.querySelector('#mapa iframe'); return f && f.src; });
  comprobar(mp && /^https:\/\/www\.google\.com\/maps\?saddr=43\.27\d+,-6\.00\d+&daddr=43\.24\d+,-6\.01\d+&dirflg=w&output=embed$/.test(mp), 'el mapa, tras pulsar, con las dos casas (sus coordenadas del Catastro) y sin clave de API', mp);
  await page.reload(); await page.waitForFunction(() => window.Escanda && window.Escanda.web);
  comprobar(await page.evaluate(() => getComputedStyle(document.querySelector('#cookies')).display) === 'none', 'al volver, el aviso ya no sale');
  comprobar(page.errores.length === 0, 'sin errores en la consola', page.errores);
  await c.close();
}

/* ================= 9. móvil: menú, desbordes y la portada apilada ================= */
if (toca(9)) {
  console.log('\n9. Móvil');
  for (const [w, hh] of [[360, 640], [390, 844]]) {
    const { ctx: c, page } = await nueva({ viewport: { width: w, height: hh }, movil: true, touch: true });
    await ir(page, PAG);
    for (const s of ['#casas', '#villanueva', '#proaza', '#alrededor', '#reservar', '#contacto', '#pie']) { await page.evaluate((x) => document.querySelector(x).scrollIntoView(), s); await page.waitForTimeout(120); }
    await page.waitForFunction(() => document.querySelector('[data-modulo="reserva"][data-montado]') && document.querySelector('[data-modulo="rosa"][data-montado]'));
    const d = await sinDesborde(page);
    comprobar(d.sw <= d.w && d.anchos.length === 0, `${w}×${hh}: nada se sale por los lados con todo montado`, d);
    await page.evaluate(() => scrollTo(0, 3000));
    await page.waitForTimeout(150);
    await page.tap('#menu-btn');
    const ab = await page.evaluate(() => ({ exp: document.querySelector('#menu-btn').getAttribute('aria-expanded'), vis: getComputedStyle(document.querySelector('#menu-movil')).visibility, h: document.querySelector('#menu-movil').getBoundingClientRect().height }));
    comprobar(ab.exp === 'true' && ab.vis === 'visible' && ab.h >= hh - 2, `${w}×${hh}: el menú se abre (con la cabecera ya fija) y ocupa la pantalla`, ab);
    await page.tap('#menu-btn');
    comprobar(await page.evaluate(() => document.querySelector('#menu-btn').getAttribute('aria-expanded')) === 'false', `${w}×${hh}: y se cierra con el mismo botón`);
    await page.tap('#menu-btn');
    await page.tap('#menu-movil a[href="#alrededor"]');
    await page.waitForTimeout(500);
    const y = await page.evaluate(() => ({ menu: document.body.classList.contains('menu'), top: Math.round(document.querySelector('#alrededor').getBoundingClientRect().top) }));
    comprobar(!y.menu && Math.abs(y.top) < 90, `${w}×${hh}: un enlace del menú lo cierra y lleva a su sección`, y);
    comprobar(page.errores.length === 0, `${w}×${hh}: sin errores en la consola`, page.errores);
    await c.close();
  }
}

/* ================= 10. sin JS, legales y 404 ================= */
if (toca(10)) {
  console.log('\n10. Sin JS, legales y 404');
  const { ctx: c, page } = await nueva({ sinJs: true });
  await page.goto(PAG, { waitUntil: 'load' });
  const s = await page.evaluate(() => ({ seres: [...document.querySelectorAll('.ser')].map((x) => getComputedStyle(x).opacity), fichas: [...document.querySelectorAll('.ficha')].filter((f) => getComputedStyle(f).display !== 'none').length, tabs: getComputedStyle(document.querySelector('.seres-tabs')).display, tabla: document.querySelectorAll('.rosa__tabla tbody tr').length, respaldo: !!document.querySelector('.cal__respaldo a[href^="https://wa.me/"]'), cookies: getComputedStyle(document.querySelector('#cookies')).display, pie: getComputedStyle(document.querySelector('.tejado__pieza')).opacity, linea: getComputedStyle(document.querySelector('.senda-dib__linea')).strokeDasharray, pen: getComputedStyle(document.querySelector('.penumbra')).backgroundImage.slice(0, 20) }));
  comprobar(s.seres.every((o) => o === '1') && /linear/.test(s.pen), 'sin JS: los cuatro seres a la vista y la foto con un velo ligero (sin penumbra de candil)', s);
  comprobar(s.fichas === 6 && s.tabs === 'none', 'sin JS: las seis fichas seguidas (sin pestañas)');
  comprobar(s.tabla === SITIOS_OK.length && s.respaldo, 'sin JS: la tabla de distancias y, en reservar, WhatsApp y teléfono');
  comprobar(s.pie === '1' && s.linea === 'none', 'sin JS: el tejado del pie completo y la senda dibujada');
  for (const f of ['aviso-legal.html', 'privacidad.html', 'cookies.html', 'accesibilidad.html', '404.html']) {
    const r = await page.goto(BASE + f);
    const ok = await page.evaluate(() => ({ h1: document.querySelector('h1').textContent, dibujo: !!document.querySelector('.marca__dibujo, .no__dibujo svg') }));
    comprobar(r.status() === 200 && ok.h1.length > 5 && ok.dibujo, `${f}: «${ok.h1}»`);
  }
  await c.close();
}

/* ================= 11. foco con forma de tejado y contraste ================= */
if (toca(11)) {
  console.log('\n11. Foco del teclado y contraste');
  const { ctx: c, page } = await nueva();
  await ir(page, PAG);
  const formas = [];
  for (let i = 0; i < 9; i++) {
    await page.keyboard.press('Tab'); await page.waitForTimeout(40);
    formas.push(await page.evaluate(() => { const m = document.querySelector('#foco-tejado'), a = document.activeElement; return { el: a.tagName + (a.className && a.className.baseVal === undefined ? '.' + a.className.split(' ')[0] : ''), vis: m.classList.contains('es-visible'), techo: m.querySelector('.foco-tejado__techo').getAttribute('d'), color: getComputedStyle(m).color, out: getComputedStyle(a).outlineColor }; }));
  }
  const conMarco = formas.filter((f) => f.vis);
  comprobar(conMarco.length >= 6 && conMarco.every((f) => /^M-?[\d.]+ [\d.]+L[\d.]+ 1L/.test(f.techo)), `el foco dibuja el tejado del logo sobre lo enfocado (${conMarco.length} de 9 paradas con marco)`, formas.map((f) => f.el));
  const ser = await page.evaluate(() => { const s = document.querySelector('#hallar-trasgu'); s.focus(); return document.activeElement === s; });
  comprobar(ser, 'cada ser de la portada es un enlace que se puede enfocar');
  const contr = await page.evaluate(() => {
    const rgb = (s) => s.match(/[\d.]+/g).slice(0, 3).map(Number);
    const L = (c) => { const v = c.map((x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
    const K = (a, b) => { const [x, y] = [L(a), L(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
    const fondo = (e) => { for (; e; e = e.parentElement) { const b = getComputedStyle(e).backgroundColor; if (b && !/rgba\(0, 0, 0, 0\)|transparent/.test(b) && (b.match(/[\d.]+/g)[3] === undefined || +b.match(/[\d.]+/g)[3] > 0.95)) return rgb(b); } return [239, 234, 221]; };
    const malos = [];
    for (const sel of ['.sec-sub', '.ficha__frase', '.ficha__cifras dt', '.ficha__destacados span', '.fino', '.casas__foto figcaption', '.pie__cols p', '.condiciones__pc li', '.rosa__lista h4']) for (const e of document.querySelectorAll(sel)) { const k = K(rgb(getComputedStyle(e).color), fondo(e)); if (k < 4.5 && e.getClientRects().length) malos.push([sel, k.toFixed(2)]); }
    return malos.slice(0, 8);
  });
  comprobar(contr.length === 0, 'textos secundarios, frases y pies: 4,5:1 o más contra su fondo (medido en la página)', contr);
  comprobar(page.errores.length === 0, 'sin errores en la consola', page.errores);
  await c.close();
}

/* ================= 12. mando de maqueta: «Candil» y «Sobria» ================= */
if (toca(12)) {
  console.log('\n12. Mando de maqueta (?revision)');
  const { ctx: c, page } = await nueva({ cookies: true, movimiento: true });
  await ir(page, PAG);
  comprobar(await page.evaluate(() => document.querySelector('#mando').hidden), 'sin ?revision, el mando no existe a la vista');
  await ir(page, PAG + '&revision');
  comprobar(await page.evaluate(() => document.querySelector('#mando').hidden && getComputedStyle(document.querySelector('#cookies')).display === 'flex'), 'con ?revision, el mando se aparta mientras está el aviso de cookies');
  await page.click('#ck-si');
  comprobar(await page.evaluate(() => !document.querySelector('#mando').hidden && document.documentElement.classList.contains('con-candil')), 'cerrado el aviso, sale el mando; versión «Candil» con el candil montado');
  await page.click('[data-densidad="sobria"]');
  await page.waitForTimeout(200);
  const s = await page.evaluate(() => ({ cls: document.documentElement.className, candil: document.documentElement.classList.contains('con-candil'), seres: [...document.querySelectorAll('.ser')].map((x) => getComputedStyle(x).opacity), dib: getComputedStyle(document.querySelector('.ficha__dib')).display, vistazo: getComputedStyle(document.querySelector('.vistazo')).display, url: location.search, sw: document.documentElement.scrollWidth, w: document.documentElement.clientWidth }));
  comprobar(!s.candil && s.seres.every((o) => o === '1') && s.dib === 'none' && s.vistazo === 'block' && /densidad=sobria/.test(s.url) && s.sw <= s.w, 'Sobria: sin candil y los cuatro a la vista, fichas con la cifra en lugar del dibujo y AÑADE «Los seis, de un vistazo»', s);
  await page.click('[data-densidad="candil"]');
  comprobar(await page.evaluate(() => document.documentElement.classList.contains('con-candil') && getComputedStyle(document.querySelector('.vistazo')).display === 'none'), 'y se puede volver a «Candil»');
  comprobar(page.errores.length === 0, 'sin errores en la consola', page.errores);
  await c.close();
}

/* ================= 13. rendimiento en móvil de gama media ================= */
if (toca(13)) {
  console.log('\n13. Rendimiento (412×915, CPU ×4, red 4G lenta, movimiento reducido, 3D vacío)');
  const { ctx: c, page } = await nueva({ viewport: { width: 412, height: 915 }, movil: true, touch: true });
  const cdp = await c.newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await cdp.send('Network.enable');
  await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: 1.6 * 1024 * 1024 / 8, uploadThroughput: 750 * 1024 / 8 });
  await page.addInitScript(() => { window.__lcp = []; window.__largas = []; new PerformanceObserver((l) => l.getEntries().forEach((e) => window.__lcp.push({ t: e.startTime, el: e.element ? e.element.tagName + '.' + (e.element.className || '') : '', url: (e.url || '').split('/').pop() }))).observe({ type: 'largest-contentful-paint', buffered: true }); new PerformanceObserver((l) => l.getEntries().forEach((e) => window.__largas.push(Math.round(e.duration)))).observe({ type: 'longtask', buffered: true }); });
  await page.goto(PAG, { waitUntil: 'load' });
  await page.waitForTimeout(1500);
  const r = await page.evaluate(() => ({ lcp: window.__lcp[window.__lcp.length - 1], largas: window.__largas, peso: performance.getEntriesByType('resource').reduce((s, e) => s + (e.transferSize || 0), 0) + (performance.getEntriesByType('navigation')[0].transferSize || 0) }));
  nota(`LCP ${Math.round(r.lcp.t)} ms (${r.lcp.el} ${r.lcp.url}) · tareas largas: ${JSON.stringify(r.largas)} · transferido al cargar: ${Math.round(r.peso / 1024)} KB`);
  comprobar(r.lcp.t < 4000, `LCP móvil estrangulado por debajo de 4 s (${Math.round(r.lcp.t)} ms)`, r.lcp);
  globalThis.__RENDIMIENTO = r;
  await c.close();
}

/* ================= 14. con movimiento (una vez, al final): el candil con ratón, dedo y teclado ================= */
if (toca(14)) {
  console.log('\n14. Con movimiento: el candil (ratón, dedo, teclado) y el pie');
  const { ctx: c, page } = await nueva({ movimiento: true });
  await ir(page, PAG);
  await page.waitForFunction(() => document.querySelector('#escena[data-montado]'));
  const inst = 'const i=[...window.Escanda.web.montados].find(([el])=>el.dataset.modulo==="candil")[1].inst;';
  const e0 = await page.evaluate(new Function(inst + 'return { cls: document.documentElement.className, st: i.estado(), ops: [...document.querySelectorAll(".ser")].map(s=>+getComputedStyle(s).opacity) };'));
  comprobar(/con-candil/.test(e0.cls) && /puntero-fino/.test(e0.cls) && e0.ops.filter((o) => o < 0.5).length >= 3, 'con movimiento: penumbra y candil; los seres casi a oscuras salvo el que alumbra', e0.ops);
  // ratón: a cada ser
  const res = [];
  for (const c0 of e0.st.centros) {
    const box = await page.evaluate(() => { const r = document.querySelector('#escena').getBoundingClientRect(); return { x: r.left, y: r.top }; });
    await page.mouse.move(box.x + c0.x, box.y + c0.y, { steps: 6 });
    await page.waitForFunction((id) => +getComputedStyle(document.querySelector('#hallar-' + id)).opacity > 0.9, c0.id, { timeout: 4000 }).catch(() => {});
    res.push(await page.evaluate((id) => ({ id, op: +getComputedStyle(document.querySelector('#hallar-' + id)).opacity, rot: document.querySelector('#rotulo-' + id).classList.contains('es-visible'), rotVis: getComputedStyle(document.querySelector('#rotulo-' + id)).opacity }), c0.id));
  }
  comprobar(res.every((r) => r.op > 0.9 && r.rot), 'con el ratón: la luz encima de cada ser lo enciende en oro y sale su rótulo con su frase', res);
  const fin = await page.evaluate(() => ({ hallados: document.querySelectorAll('.cuaderno__lista li.es-hallado').length, pista: document.querySelector('#cuaderno-pista').textContent }));
  comprobar(fin.hallados === 4 && /Los cuatro viven en Villanueva/.test(fin.pista), 'el cuaderno los apunta: «Los cuatro viven en Villanueva: elige el tuyo.»', fin);
  // el rótulo lleva a su apartamento
  const rot = await page.evaluate(() => { const a = document.querySelector('.rotulo.es-visible a'); return a ? a.getAttribute('href') : null; });
  comprobar(/^#ap-(nuberu|trasgu|cuelebre|xana)$/.test(rot), 'el rótulo enlaza con su apartamento: ' + rot);
  // teclado: enfocar un ser lleva la luz a él
  await page.mouse.move(5, 790);
  await page.evaluate(() => document.querySelector('#hallar-nuberu').focus());
  await page.waitForTimeout(1200);
  const k = await page.evaluate(new Function(inst + 'const s=i.estado(), c=s.centros.find(x=>x.id==="nuberu"); return Math.hypot(s.x-c.x, s.y-c.y);'));
  comprobar(k < 25, `con el teclado: al enfocar el Nuberu, la luz va a él (queda a ${Math.round(k)} px)`);
  await c.close();
  // dedo (CDP: toques reales): arrastrar la llama mueve la luz; un barrido vertical en la foto desplaza la página
  const mv = await nueva({ movimiento: true, viewport: { width: 390, height: 844 }, movil: true, touch: true });
  await ir(mv.page, PAG);
  await mv.page.waitForFunction(() => document.querySelector('#escena[data-montado]'));
  await mv.page.waitForTimeout(300);
  const cdp = await mv.ctx.newCDPSession(mv.page);
  const toque = async (tipo, x, y) => cdp.send('Input.dispatchTouchEvent', { type: tipo, touchPoints: tipo === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
  const ll = await mv.page.evaluate(() => { const r = document.querySelector('#llama').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
  const antes = await mv.page.evaluate(new Function(inst + 'return i.estado();'));
  await toque('touchStart', ll.x, ll.y);
  for (let s = 1; s <= 8; s++) await toque('touchMove', ll.x - s * 18, ll.y + s * 10);
  await toque('touchEnd');
  await mv.page.waitForTimeout(400);
  const desp = await mv.page.evaluate(new Function(inst + 'return i.estado();'));
  comprobar(Math.hypot(desp.x - antes.x, desp.y - antes.y) > 80 && desp.modo !== 'paseo', `con el dedo: arrastrar la llama mueve la luz (${Math.round(antes.x)},${Math.round(antes.y)} → ${Math.round(desp.x)},${Math.round(desp.y)})`, desp.modo);
  const y0 = await mv.page.evaluate(() => scrollY);
  const pX = 200, pY = 330;
  await toque('touchStart', pX, pY);
  for (let s = 1; s <= 10; s++) await toque('touchMove', pX, pY - s * 30);
  await toque('touchEnd');
  await mv.page.waitForTimeout(700);
  const y1 = await mv.page.evaluate(() => scrollY);
  comprobar(y1 - y0 > 100, `un barrido vertical sobre la foto sigue desplazando la página (${y0} → ${y1} px): el gesto no roba el scroll`);
  comprobar(mv.page.errores.length === 0, 'sin errores en la consola', mv.page.errores);
  await mv.ctx.close();
  // el pie: el tejado reúne a los seis al llegar
  const pie = await nueva({ movimiento: true });
  await ir(pie.page, PAG);
  // la clase «anima» llega por JS tras pintar: las piezas bajan de 1 a .14 con transición (y retraso); esperar a que acabe
  await pie.page.waitForFunction(() => +getComputedStyle(document.querySelector('.tejado__pieza')).opacity < 0.3, null, { timeout: 4000 }).catch(() => {});
  const op0 = await pie.page.evaluate(() => getComputedStyle(document.querySelector('.tejado__pieza')).opacity);
  await pie.page.evaluate(() => document.querySelector('#pie').scrollIntoView());
  await pie.page.waitForFunction(() => document.querySelector('#pie-tejado.es-visto'));
  await pie.page.waitForTimeout(3600);
  const op1 = await pie.page.evaluate(() => [...document.querySelectorAll('.tejado__pieza')].map((p) => getComputedStyle(p).opacity));
  comprobar(+op0 < 0.3 && op1.length === 5 && op1.every((o) => o === '1'), 'el pie: bajo el tejado del logo se encienden los cuatro seres y las dos espigas', { op0, op1 });
  await pie.ctx.close();
}

  } finally {
    await browser.close();
  }
}
servidor.close();
const fuera = [...new Set(externas.map((u) => new URL(u).hostname))];
if (fuera.length) nota('peticiones a terceros cortadas: ' + fuera.join(', '));
console.log(`\n${nOk} bien, ${fallos.length} mal`);
if (fallos.length) { console.log('Fallos:\n- ' + fallos.join('\n- ')); process.exitCode = 1; }
