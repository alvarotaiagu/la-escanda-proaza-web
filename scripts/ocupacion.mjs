/* Lee la ocupación REAL de los seis apartamentos en su propia web (laescanda.com) → data/ocupacion.json.
   Solo lectura: el mismo POST que hace su página de «Reservas & Tarifas» al pulsar «Ver disponibilidad»
   (comprova_dates.php, inici/fi en dd-mm-aaaa, fi = día de salida). No reserva, no envía formularios de contacto ni
   datos de nadie. User-Agent de navegador genérico, UNA petición cada 1,5 s y sin reintentos.
     node scripts/ocupacion.mjs                 → 53 ventanas de 7 noches (algo más de un año) → data/ocupacion.json
     node scripts/ocupacion.mjs --comprobar     → solo la prueba de qué significa «Ocupado» (8 peticiones)
   Cómo se lee cada fila (su tabla trae una por apartamento: MESORIA, PISÓN, NUBERU, TRASGU, CUÉLEBRE, XANA):
   - «Disponible»: todas las noches de la ventana libres.
   - «Parcialmente ocupado»: las noches ocupadas vienen en el title («Fechas ocupadas: | 05-12-2026 | …»).
   - «Ocupado»: no trae fechas. --comprobar demuestra con ventanas solapadas que significa TODAS las noches (si saliera
     «alguna», el script se para y no escribe nada).
   Salida: { leido, fuente, desde: 'AAAA-MM-DD', dias, apartamentos: { mesoria: { libre: '1101…' }, … }, comprobacion }
   libre: una letra por NOCHE desde «desde»: '1' libre, '0' ocupada. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const SALIDA = path.join(RAIZ, 'data/ocupacion.json');
const URL_DISPO = 'https://www.laescanda.com/comprova_dates.php';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36';
const PAUSA = 1500;
const VENTANAS = 53;            // de 7 noches: 371 noches
const NOMBRES = { MESORIA: 'mesoria', 'PISÓN': 'pison', NUBERU: 'nuberu', TRASGU: 'trasgu', 'CUÉLEBRE': 'cuelebre', XANA: 'xana' };
const ORDEN = ['mesoria', 'pison', 'nuberu', 'trasgu', 'cuelebre', 'xana'];
const DIA = 864e5;

const dormir = (ms) => new Promise((r) => setTimeout(r, ms));
const iso = (t) => new Date(t).toISOString().slice(0, 10);
const suya = (t) => { const [a, m, d] = iso(t).split('-'); return `${d}-${m}-${a}`; };
const deSuya = (s) => { const [d, m, a] = s.split('-').map(Number); return Date.UTC(a, m - 1, d); };
let peticiones = 0;

async function consultar(ini, fin) {
  if (peticiones++) await dormir(PAUSA);
  const r = await fetch(URL_DISPO, {
    method: 'POST',
    headers: { 'User-Agent': UA, 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8', 'X-Requested-With': 'XMLHttpRequest', 'Accept-Language': 'es-ES,es;q=0.9', Referer: 'https://www.laescanda.com/p_reservas_tarifas.php' },
    body: `inici=${suya(ini)}&fi=${suya(fin)}`,
    signal: AbortSignal.timeout(30000),
  });
  if (!r.ok) throw new Error(`${r.status} ${r.statusText}`);
  const buf = Buffer.from(await r.arrayBuffer());
  let html = buf.toString('utf8');
  if (html.includes('�')) html = buf.toString('latin1');
  const filas = {};
  for (const m of html.matchAll(/<tr class="fila">(?:(?!<\/tr>)[\s\S])*?<strong>([^<]+)<\/strong>(?:(?!<\/tr>)[\s\S])*?class="estat"><img[^>]*title="([^"]*)"/g)) {
    const id = NOMBRES[m[1].trim().toUpperCase()];
    if (!id) continue;
    const t = m[2];
    const estado = /^Parcialmente/i.test(t) ? 'parcial' : /^Ocupado/i.test(t) ? 'ocupado' : /^Disponible/i.test(t) ? 'libre' : '?';
    const fechas = [...t.matchAll(/(\d{2}-\d{2}-\d{4})/g)].map((x) => iso(deSuya(x[1])));
    filas[id] = { estado, fechas };
  }
  const faltan = ORDEN.filter((k) => !filas[k] || filas[k].estado === '?');
  if (faltan.length) throw new Error('respuesta sin la fila de ' + faltan.join(', ') + ': ' + html.slice(0, 200));
  return filas;
}

// noches [ini, fin) → '0'/'1' según la fila
function noches(fila, ini, fin) {
  let s = '';
  for (let t = ini; t < fin; t += DIA) s += fila.estado === 'libre' ? '1' : fila.estado === 'ocupado' ? '0' : fila.fechas.includes(iso(t)) ? '0' : '1';
  return s;
}

/* «Ocupado» = ¿todas las noches o alguna? Se busca una ventana con «Ocupado» y se pregunta noche a noche (y por la
   ventana corrida un día a cada lado). Si «Ocupado» fuera «alguna», alguna noche suelta saldría libre. */
async function comprobar() {
  const hoy = Date.UTC(2026, 11, 5);       // 5 de diciembre de 2026: la ventana de la prueba de DATOS (Mesoria ocupado)
  const ini = Math.max(hoy, Date.UTC(...(() => { const d = new Date(); return [d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1]; })()));
  const fin = ini + 3 * DIA;
  const base = await consultar(ini, fin);
  const apto = ORDEN.find((k) => base[k].estado === 'ocupado');
  const out = { ventana: [iso(ini), iso(fin)], base: Object.fromEntries(ORDEN.map((k) => [k, base[k].estado])), apto, sueltas: [], ancha: null, conclusion: '' };
  if (!apto) { out.conclusion = 'sin ninguna fila «Ocupado» en esa ventana: no se puede comprobar'; return out; }
  for (let t = ini; t < fin; t += DIA) {
    const f = await consultar(t, t + DIA);
    out.sueltas.push({ noche: iso(t), estado: f[apto].estado, fechas: f[apto].fechas });
  }
  // ventana más ancha (un día antes y uno después): si alguna de esas dos noches está libre, debe salir «Parcialmente»
  // con las tres noches de dentro en la lista
  const a = await consultar(ini - DIA, fin + DIA);
  out.ancha = { ventana: [iso(ini - DIA), iso(fin + DIA)], estado: a[apto].estado, fechas: a[apto].fechas };
  const sueltasOcupadas = out.sueltas.every((s) => s.estado === 'ocupado');
  const dentro = []; for (let t = ini; t < fin; t += DIA) dentro.push(iso(t));
  const anchaCoherente = a[apto].estado === 'ocupado' || (a[apto].estado === 'parcial' && dentro.every((d) => a[apto].fechas.includes(d)));
  out.todas = sueltasOcupadas && anchaCoherente;
  out.conclusion = out.todas
    ? `«Ocupado» = TODAS las noches: ${apto} sale «Ocupado» en ${out.ventana.join(' → ')}, también noche a noche, y en la ventana ancha sale ${a[apto].estado}${a[apto].estado === 'parcial' ? ' con esas noches en la lista' : ''}.`
    : `«Ocupado» NO es «todas las noches» (${apto}): ${JSON.stringify(out.sueltas)} · ancha ${JSON.stringify(out.ancha)}`;
  return out;
}

const previo = fs.existsSync(SALIDA) ? JSON.parse(fs.readFileSync(SALIDA, 'utf8')) : null;
try {
  const prueba = await comprobar();
  console.log(prueba.conclusion);
  fs.mkdirSync(path.join(RAIZ, 'ref/raw'), { recursive: true });
  fs.writeFileSync(path.join(RAIZ, 'ref/raw/ocupacion-comprobacion.json'), JSON.stringify({ fecha: new Date().toISOString(), ...prueba }, null, 1));
  if (prueba.todas === false) throw new Error('la prueba de «Ocupado» no sale como se esperaba: no se escribe nada');
  if (process.argv.includes('--comprobar')) process.exit(0);

  const d = new Date();
  const desde = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
  const libre = Object.fromEntries(ORDEN.map((k) => [k, '']));
  const crudo = [];
  for (let i = 0; i < VENTANAS; i++) {
    const ini = desde + i * 7 * DIA, fin = ini + 7 * DIA;
    const f = await consultar(ini, fin);
    crudo.push({ ini: iso(ini), fin: iso(fin), filas: f });
    for (const k of ORDEN) libre[k] += noches(f[k], ini, fin);
    process.stdout.write(`\r${i + 1}/${VENTANAS} ventanas (${peticiones} peticiones)`);
  }
  console.log('');
  fs.writeFileSync(path.join(RAIZ, 'ref/raw/ocupacion-ultima.json'), JSON.stringify(crudo));
  const salida = {
    leido: new Date().toISOString(),
    fuente: 'Su web, laescanda.com: la misma consulta de «Reservas & Tarifas» (POST comprova_dates.php, solo lectura), en ventanas de 7 noches',
    desde: iso(desde),
    dias: VENTANAS * 7,
    peticiones,
    comprobacion: prueba.conclusion,
    apartamentos: Object.fromEntries(ORDEN.map((k) => [k, { libre: libre[k] }])),
  };
  fs.writeFileSync(SALIDA, JSON.stringify(salida));
  for (const k of ORDEN) console.log(k.padEnd(9), (libre[k].match(/0/g) || []).length, 'noches ocupadas de', libre[k].length);
  console.log(`→ data/ocupacion.json (leído ${salida.leido}, ${peticiones} peticiones). Ahora: node construir.mjs`);
} catch (e) {
  console.error('\nFALLA la lectura: ' + e.message + (previo ? `. Se conserva la del ${previo.leido}.` : '. No hay lectura anterior: el calendario enseñará solo el teléfono y WhatsApp.'));
  process.exitCode = 2;
}
