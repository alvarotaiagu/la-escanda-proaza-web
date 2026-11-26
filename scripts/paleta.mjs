// Contraste de las parejas de color de css/base.css (el día del grano y la noche del cuento): WCAG 2 para el mínimo y APCA
// para ELEGIR el texto sobre el oro (WCAG 2 sobrevalora el texto claro u oscuro sobre ocres de luz media).
//   node scripts/paleta.mjs  → sale con 1 si algo no llega
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const css = fs.readFileSync(path.join(RAIZ, 'css/base.css'), 'utf8');
function bloque(selector) {
  const i = css.indexOf(selector + ' {');
  if (i < 0) throw new Error('falta ' + selector);
  const v = {};
  for (const m of css.slice(css.indexOf('{', i) + 1, css.indexOf('}', i)).matchAll(/--([\w-]+):\s*(#[0-9A-Fa-f]{6})/g)) v[m[1]] = m[2];
  return v;
}
const canal = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
const lum = (hex) => { const c = canal(hex).map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
export const contraste = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
export function apca(texto, fondo) {
  const Y = (hex) => { const [r, g, b] = canal(hex).map((x) => x ** 2.4); let y = 0.2126729 * r + 0.7151522 * g + 0.072175 * b; return y < 0.022 ? y + (0.022 - y) ** 1.414 : y; };
  const t = Y(texto), f = Y(fondo);
  if (Math.abs(f - t) < 0.0005) return 0;
  const lc = f > t ? (f ** 0.56 - t ** 0.57) * 1.14 : (f ** 0.65 - t ** 0.62) * 1.14;
  return Math.abs(lc) < 0.1 ? 0 : (lc > 0 ? lc - 0.027 : lc + 0.027) * 100;
}
const mezcla = (a, b, t) => '#' + canal(a).map((x, i) => Math.round((x * t + canal(b)[i] * (1 - t)) * 255).toString(16).padStart(2, '0')).join('');

const DIA = bloque(':root'), NOCHE = { ...DIA, ...bloque('.noche, #lugar') };
const filas = [];
const par = (v, a, b, min, que, donde) => filas.push([donde, '--' + a, '--' + b, v[a], v[b], min, que]);
const parHex = (ca, cb, min, que, donde) => filas.push([donde, ca, cb, ca, cb, min, que]);
for (const [nom, V] of [['día', DIA], ['noche', NOCHE]]) {
  for (const f of ['fondo', 'fondo-2', 'superficie']) {
    par(V, 'texto', f, 7, 'texto', nom); par(V, 'texto-suave', f, 4.5, 'texto secundario', nom); par(V, 'oro-texto', f, 4.5, 'oro como texto y enlaces', nom); par(V, 'foco', f, 3, 'foco', nom);
  }
  par(V, 'sobre-boton', 'boton', 4.5, 'botón principal', nom); par(V, 'sobre-boton', 'boton-fuerte', 4.5, 'botón al pasar', nom);
  par(V, 'oro', 'fondo', 2.3, 'dibujos y filetes de oro (no es texto; en el día, el oro es superficie y línea)', nom);
}
// la portada: texto claro sobre la foto oscurecida. El peor caso: un cielo blanco bajo el velo de pizarra al 55 % (el
// borde del velo del bloque de texto) y al 90 % (penumbra del candil).
// velo de la izquierda (.portada__escena::before) al 66 % donde acaba el texto + la penumbra más floja (30 %) = 76 %
parHex('#F2EDE1', mezcla('#1F242B', '#FFFFFF', 0.76), 4.5, 'titular sobre un cielo blanco, con el velo más flojo bajo el texto', 'portada');
parHex('#DCDAD3', mezcla('#1F242B', '#FFFFFF', 0.76), 4.5, 'subtítulo, en el mismo peor caso', 'portada');
parHex('#F2EDE1', '#262B33', 7, 'aviso de cookies y rótulos de los seres', 'fijos');
parHex('#DDAA4A', '#1F242B', 4.5, 'oro de los rótulos sobre su fondo', 'fijos');
parHex('#1F242B', '#C28D2C', 4.5, 'botón de oro (cookies, mando)', 'fijos');
let mal = 0;
for (const [donde, a, b, ca, cb, min, que] of filas) {
  if (!ca || !cb) { console.log(`  falta ${a} o ${b}`); mal++; continue; }
  const c = contraste(ca, cb), ok = c >= min; if (!ok) mal++;
  console.log(`  ${ok ? 'ok ' : 'MAL'} ${c.toFixed(2).padStart(6)} ≥ ${String(min).padEnd(3)} ${donde.padEnd(8)} ${a} sobre ${b} (${que})  APCA Lc ${apca(ca, cb).toFixed(0)}`);
}
console.log(`\nSobre el botón de oro (${NOCHE.boton}): pizarra honda ${NOCHE['sobre-boton']} Lc ${apca(NOCHE['sobre-boton'], NOCHE.boton).toFixed(0)} · blanco Lc ${apca('#FFFFFF', NOCHE.boton).toFixed(0)} → WCAG manda: el blanco no llega a 4,5:1 sobre el oro; la pizarra sí (5,3:1), en seminegrita por su Lc justo`);
console.log(`El oro de la marca (${DIA.oro}) como texto sobre el claro (${DIA.fondo}): ${contraste(DIA.oro, DIA.fondo).toFixed(2)}:1, no llega a 4,5 → --oro-texto ${DIA['oro-texto']} (${contraste(DIA['oro-texto'], DIA.fondo).toFixed(2)}:1)`);
console.log(`Y sobre la pizarra (${NOCHE.fondo}): ${contraste(DIA.oro, NOCHE.fondo).toFixed(2)}:1 → --oro-texto de noche ${NOCHE['oro-texto']} (${contraste(NOCHE['oro-texto'], NOCHE.fondo).toFixed(2)}:1)`);
console.log(mal ? `\n${mal} parejas por debajo` : '\nTodas las parejas llegan a su mínimo');
process.exitCode = mal ? 1 : 0;
