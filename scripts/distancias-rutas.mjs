// «Qué hay alrededor»: rutas REALES en coche desde LAS DOS CASAS con OSRM (servidor público). Datos de © colaboradores
// de OpenStreetMap (ODbL). Nada a ojo.   node scripts/distancias-rutas.mjs   → data/distancias.json
// - Las casas: las de data/lugar-senda.json (Lugar 3D, comprobadas sobre el Catastro): el 3D y esta sección no pueden
//   dar cifras distintas para la misma senda.
// - Los sitios son los de su lista «Actividades en el entorno» que están en OSM; se buscaron por nombre (Overpass,
//   2026-11-26) y se fijan aquí por su id. El script vuelve a pedir a OSM su posición y su nombre: si un id desaparece,
//   ese sitio sale con error y construir.mjs lo deja fuera. El Ecomuséu de La Ponte no está en OSM: PENDIENTES.
// - La Senda del Oso no lleva ruta: pasa por la puerta de las dos casas (sus km salen de lugar-senda.json). La Casa del
//   Oso y la Torre de Proaza están en la propia Senda: además del coche, llevan su km a pie por la Senda (hitos de Lugar).
// UNA petición cada 1,3 s; User-Agent genérico, sin datos personales.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const UA = 'maqueta-web-local/1.0 (prueba de maqueta sin publicar)';
const ESPEJOS = ['https://overpass.openstreetmap.fr/api/interpreter', 'https://overpass-api.de/api/interpreter', 'https://maps.mail.ru/osm/tools/overpass/api/interpreter'];
const dormir = (ms) => new Promise((r) => setTimeout(r, ms));
const SENDA = JSON.parse(fs.readFileSync(path.join(RAIZ, 'data/lugar-senda.json'), 'utf8'));
const CASAS = { villanueva: SENDA.casas.villanueva, proaza: SENDA.casas.proaza };

// grupo: valle (el valle del Trubia, a un paso), montana (Teverga, Quirós y Somiedo), fuera (para llegar y salir)
// enSenda: nombre del hito de lugar-senda.json (para el km a pie por la Senda)
const SITIOS = [
  { id: 'xanas', nombre: 'Desfiladero de las Xanas', tipo: 'Ruta a pie por un desfiladero de roca. Sale del área recreativa de Las Xanas', grupo: 'valle', osm: 'way/1432069239', destacado: true },
  { id: 'tunon', nombre: 'Santo Adriano de Tuñón', tipo: 'Iglesia prerrománica', grupo: 'valle', osm: 'way/223422545' },
  { id: 'casaoso', nombre: 'Casa del Oso', tipo: 'Centro de interpretación del oso pardo', grupo: 'valle', osm: 'node/1077046436', enSenda: 'Casa del Oso' },
  { id: 'torre', nombre: 'Torre de Proaza', tipo: 'Torreón medieval', grupo: 'valle', osm: 'node/1077026423', enSenda: 'Torreón medieval' },
  { id: 'bandujo', nombre: 'Bandujo', tipo: 'Pueblo medieval. El camino a pie sale de la Senda', grupo: 'valle', osm: 'way/851943760' },
  { id: 'quiros', nombre: 'Museo Etnográfico de Quirós', tipo: 'Museo, en Bárzana', grupo: 'montana', osm: 'node/2006482079' },
  { id: 'colegiata', nombre: 'Colegiata de Teverga', tipo: 'Colegiata de San Pedro', grupo: 'montana', osm: 'relation/7532441' },
  { id: 'prehistoria', nombre: 'Parque de la Prehistoria', tipo: 'Museo y réplicas de arte rupestre, en Teverga', grupo: 'montana', osm: 'way/218722112' },
  { id: 'huerta', nombre: 'Cueva Huerta', tipo: 'Cueva con visitas guiadas, en Teverga', grupo: 'montana', osm: 'node/1270699628' },
  { id: 'somiedo', nombre: 'Somiedo', tipo: 'Parque natural. Pola de Somiedo', grupo: 'montana', osm: 'node/128529689' },
  { id: 'oviedo', nombre: 'Oviedo', tipo: 'Ciudad', grupo: 'fuera', osm: 'node/493395619' },
  { id: 'gijon', nombre: 'Gijón', tipo: 'Ciudad y playa', grupo: 'fuera', osm: 'node/529391484' },
  { id: 'cudillero', nombre: 'Cudillero', tipo: 'Pueblo marinero y playa', grupo: 'fuera', osm: 'node/69248638' },
  { id: 'aeropuerto', nombre: 'Aeropuerto de Asturias', tipo: 'Aeropuerto', grupo: 'fuera', osm: 'way/35951935' },
];

async function overpass(q) {
  for (let ronda = 0; ronda < 3; ronda++) for (const e of ESPEJOS) {
    try {
      const r = await fetch(e, { method: 'POST', headers: { 'User-Agent': UA, 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'data=' + encodeURIComponent(q), signal: AbortSignal.timeout(120000) });
      if (r.ok) { const t = await r.text(); if (t.startsWith('{')) { const j = JSON.parse(t); if (j.elements) return j; } } else console.error(e, r.status);
    } catch (err) { console.error(e, err.message); }
    await dormir(3000 * (ronda + 1));
  }
  throw new Error('Overpass no responde');
}
async function ruta(a, b) {
  const url = `https://router.project-osrm.org/route/v1/driving/${a.lon},${a.lat};${b.lon},${b.lat}?overview=false&steps=true&alternatives=false`;
  for (let i = 0; i < 3; i++) {
    try {
      const r = await fetch(url, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(60000) });
      if (r.ok) { const j = await r.json(); if (j.code === 'Ok') return j; }
    } catch (e) { /* otra vez, más tarde */ }
    await dormir(3000 * (i + 1));
  }
  throw new Error('OSRM falla ' + url);
}
const r5 = (v) => Math.round(v * 1e5) / 1e5;
const hav = (a, b) => { const r = Math.PI / 180, dx = (b.lon - a.lon) * r * Math.cos(((a.lat + b.lat) / 2) * r), dy = (b.lat - a.lat) * r; return 6371000 * Math.hypot(dx, dy); };
// rumbo desde a hasta b, en grados (0 = norte, 90 = este)
const rumbo = (a, b) => { const r = Math.PI / 180, y = Math.sin((b.lon - a.lon) * r) * Math.cos(b.lat * r), x = Math.cos(a.lat * r) * Math.sin(b.lat * r) - Math.sin(a.lat * r) * Math.cos(b.lat * r) * Math.cos((b.lon - a.lon) * r); return (Math.atan2(y, x) / r + 360) % 360; };

const ids = { node: [], way: [], relation: [] };
for (const s of SITIOS) { const [t, i] = s.osm.split('/'); ids[t].push(i); }
const q = '[out:json][timeout:90];(' + Object.entries(ids).filter(([, v]) => v.length).map(([t, v]) => `${t}(id:${v.join(',')});`).join('') + ');out center tags;';
const J = await overpass(q);
const porId = new Map(J.elements.map((e) => [`${e.type}/${e.id}`, e]));
const salida = {
  fuente: 'OSRM: router.project-osrm.org (coche); datos de © colaboradores de OpenStreetMap, ODbL',
  fecha: new Date().toISOString().slice(0, 10),
  nota: 'Tiempos de OSRM con velocidades teóricas, sin tráfico ni paradas: orientativos. snap = metros del punto pedido a la carretera.',
  casas: Object.fromEntries(Object.entries(CASAS).map(([k, c]) => [k, { lat: c.lat, lon: c.lon }])),
  senda: { kmTotal: SENDA.kmTotal, minutosAPie: SENDA.minutosAPie, minutosEnBici: SENDA.minutosEnBici },
  orden: SITIOS.map((s) => s.id),
  sitios: {},
};
for (const s of SITIOS) {
  const d = { nombre: s.nombre, tipo: s.tipo, grupo: s.grupo, destacado: !!s.destacado, desde: {} };
  try {
    const e = porId.get(s.osm);
    if (!e) throw new Error('no está en OSM: ' + s.osm);
    const pt = Number.isFinite(e.lat) ? { lat: e.lat, lon: e.lon } : { lat: e.center.lat, lon: e.center.lon };
    Object.assign(d, { osm: s.osm, osmNombre: e.tags && (e.tags['name:es'] || e.tags.name), lat: r5(pt.lat), lon: r5(pt.lon) });
    if (s.enSenda) {
      const h = SENDA.hitos.find((x) => x.nombre === s.enSenda);
      if (!h) throw new Error('falta el hito ' + s.enSenda + ' en lugar-senda.json');
      d.senda = { villanueva: +h.km.toFixed(2), proaza: +(SENDA.kmTotal - h.km).toFixed(2) };
    }
    for (const [k, c] of Object.entries(CASAS)) {
      const j = await ruta(c, pt);
      const r = j.routes[0], carreteras = [];
      for (const leg of r.legs) for (const st of leg.steps) { const ref = (st.ref || '').split(';')[0].trim(); if (ref && st.distance > 400 && !carreteras.includes(ref)) carreteras.push(ref); }
      d.desde[k] = { km: +(r.distance / 1000).toFixed(1), min: Math.max(1, Math.round(r.duration / 60)), carreteras, snap: [Math.round(j.waypoints[0].distance), Math.round(j.waypoints[1].distance)], recta: +(hav(c, pt) / 1000).toFixed(2), rumbo: Math.round(rumbo(c, pt)) };
      await dormir(1300);
    }
  } catch (er) { d.error = er.message; }
  salida.sitios[s.id] = d;
  const t = (x) => (x ? `${x.km} km ${x.min} min ${x.carreteras.join('>')} snap ${x.snap}` : '-');
  console.log(s.id.padEnd(12), (d.osmNombre || '').padEnd(36), '| V', t(d.desde.villanueva), '| P', t(d.desde.proaza), d.error || '');
}
fs.writeFileSync(path.join(RAIZ, 'data/distancias.json'), JSON.stringify(salida, null, 1));
console.log('→ data/distancias.json');
