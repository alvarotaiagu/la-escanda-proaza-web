/* ------------------------------------------------------------------
   La Escanda · lugar.js · «De casa a casa por la Senda» (agente Lugar 3D)
   window.Escanda.lugar.montar(el, { movimiento, densidad, webgl })
     → { destruir(), estado(), ver3d(), verPlano(), irA(km) }

   De la casa de Villanueva a la de Proaza por la Senda del Oso, que va sobre la
   caja del antiguo ferrocarril minero de Trubia a Quirós. La cámara va sobre la
   vía real (OpenStreetMap) con el scroll, sobre el relieve (MDT05/MDT25) y la
   ortofoto (PNOA) del IGN, CC BY 4.0, a escala real. El sol y la luna son los de
   ahora (Escanda.ahora(), que admite ?fecha= y ?hora=) y el relieve echa su
   sombra, calculada en el navegador solo cuando el sol cambia.
   - Este fichero (con defer) lleva el plan B, los datos y el arranque. La escena
     (js/lugar/escena.js) y Three.js 0.160.0 (copia propia en vendor/) se piden con
     import() solo cuando hace falta (en el móvil, nunca antes de pulsar el botón).
   - Plan B en el mismo hueco (sin WebGL, movimiento reducido, «sobria», ahorro de
     datos, móvil antes del botón, navegador automatizado, mientras carga el 3D y
     si falla): el mapa del valle con la Senda, sus hitos y una regla para
     recorrerla.
   El HTML que trae `el` es el respaldo: se guarda y se repone al destruir.
   Parámetros: ?fps · ?sin-webgl · ?lugar=3d (fuerza el 3D en un navegador
   automatizado; solo para pruebas).
   ------------------------------------------------------------------ */
(function () {
  'use strict';
  var A = (window.Escanda = window.Escanda || {});
  if (A.lugar && A.lugar.montar) return;

  var SCRIPT = (typeof document !== 'undefined' && document.currentScript && document.currentScript.src) || '';
  var RAIZ = SCRIPT ? new URL('../', SCRIPT).href : (typeof location !== 'undefined' ? new URL('./', location.href).href : './');
  var VER = SCRIPT.indexOf('?') > 0 ? SCRIPT.slice(SCRIPT.indexOf('?')) : '';       // la misma huella que le ponga versionar.mjs
  var BASE = RAIZ + 'img/lugar/';
  var SENDA = RAIZ + 'data/lugar-senda.json' + VER;
  var ESCENA = RAIZ + 'data/lugar-escena.json' + VER;
  var THREE_URL = RAIZ + 'vendor/three-0.160.0.module.min.js';
  var ESCENA_JS = RAIZ + 'js/lugar/escena.js' + VER;
  var RAD = Math.PI / 180;

  /* ============ utilidades ============ */
  var lim = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
  var lerp = function (a, b, t) { return a + (b - a) * t; };
  var suave = function (a, b, x) { var t = lim((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  var pad = function (n) { return String(n).padStart(2, '0'); };
  var hexA = function (c) { return [1, 3, 5].map(function (i) { return parseInt(c.slice(i, i + 2), 16); }); };
  var mezcla = function (a, b, t) { var x = hexA(a), y = hexA(b); return '#' + x.map(function (v, i) { return pad(Math.round(lim(lerp(v, y[i], t), 0, 255)).toString(16)); }).join(''); };
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var coma = function (v, d) { return v.toFixed(d === undefined ? 1 : d).replace('.', ','); };
  var RUMBOS = ['norte', 'noreste', 'este', 'sureste', 'sur', 'suroeste', 'oeste', 'noroeste'];
  var rumbo = function (az) { return RUMBOS[Math.round((((az % 360) + 360) % 360) / 45) % 8]; };
  function ahora() { try { if (A.ahora) { var f = A.ahora(); if (f instanceof Date && !isNaN(f)) return f; } } catch (e) { /* sin ahora.js */ } return new Date(); }
  var fmtHora = null;
  function horaDe(f) {
    try { fmtHora = fmtHora || new Intl.DateTimeFormat('es-ES', { timeZone: 'Europe/Madrid', hour: '2-digit', minute: '2-digit', hour12: false }); return fmtHora.format(f); }
    catch (e) { return pad(f.getHours()) + ':' + pad(f.getMinutes()); }
  }

  /* ============ el sol (fórmulas de la NOAA / Meeus; las de Camín de Muniellos, validadas contra JPL Horizons) ============ */
  // { azimut (desde el norte, hacia el este), altura (aparente, con refracción), alturaGeometrica } en grados
  function sol(f, lat, lon) {
    var jd = f.valueOf() / 864e5 + 2440587.5, T = (jd - 2451545) / 36525;
    var L0 = (((280.46646 + T * (36000.76983 + T * 0.0003032)) % 360) + 360) % 360;
    var M = 357.52911 + T * (35999.05029 - 0.0001537 * T), Mr = M * RAD;
    var e = 0.016708634 - T * (0.000042037 + 0.0000001267 * T);
    var C = Math.sin(Mr) * (1.914602 - T * (0.004817 + 0.000014 * T)) + Math.sin(2 * Mr) * (0.019993 - 0.000101 * T) + Math.sin(3 * Mr) * 0.000289;
    var om = (125.04 - 1934.136 * T) * RAD;
    var lam = (L0 + C - 0.00569 - 0.00478 * Math.sin(om)) * RAD;
    var eps = (23 + (26 + (21.448 - T * (46.815 + T * (0.00059 - T * 0.001813))) / 60) / 60 + 0.00256 * Math.cos(om)) * RAD;
    var dec = Math.asin(Math.sin(eps) * Math.sin(lam));
    var y = Math.tan(eps / 2); y *= y;
    var L0r = L0 * RAD;
    var eqT = 4 / RAD * (y * Math.sin(2 * L0r) - 2 * e * Math.sin(Mr) + 4 * e * y * Math.sin(Mr) * Math.cos(2 * L0r) - 0.5 * y * y * Math.sin(4 * L0r) - 1.25 * e * e * Math.sin(2 * Mr));
    var minUTC = (((f.valueOf() % 864e5) + 864e5) % 864e5) / 6e4;
    var tst = (((minUTC + eqT + 4 * lon) % 1440) + 1440) % 1440;
    var ha = (tst / 4 - 180) * RAD, la = lat * RAD;
    var cosZ = lim(Math.sin(la) * Math.sin(dec) + Math.cos(la) * Math.cos(dec) * Math.cos(ha), -1, 1);
    var geo = 90 - Math.acos(cosZ) / RAD;
    var az = (Math.atan2(Math.sin(ha), Math.cos(ha) * Math.sin(la) - Math.tan(dec) * Math.cos(la)) / RAD + 180 + 360) % 360;
    var refr = geo > -1 ? 1.02 / Math.tan((geo + 10.3 / (geo + 5.11)) * RAD) / 60 : 0;      // Bennett, en grados
    return { azimut: az, altura: geo + refr, alturaGeometrica: geo };
  }

  /* ============ la luna (fórmulas de SunCalc, V. Agafonkin; solo para la noche) ============ */
  var J1970 = 2440588, J2000 = 2451545, OBL = RAD * 23.4397;
  var diasJ = function (f) { return f.valueOf() / 864e5 - 0.5 + J1970 - J2000; };
  var ascRec = function (l, b) { return Math.atan2(Math.sin(l) * Math.cos(OBL) - Math.tan(b) * Math.sin(OBL), Math.cos(l)); };
  var declin = function (l, b) { return Math.asin(Math.sin(b) * Math.cos(OBL) + Math.cos(b) * Math.sin(OBL) * Math.sin(l)); };
  function luna(f, lat, lon) {
    var d = diasJ(f), phi = RAD * lat;
    var L = RAD * (218.316 + 13.176396 * d), M = RAD * (134.963 + 13.064993 * d), F = RAD * (93.272 + 13.22935 * d);
    var l = L + RAD * 6.289 * Math.sin(M), b = RAD * 5.128 * Math.sin(F), dist = 385001 - 20905 * Math.cos(M);
    var ra = ascRec(l, b), dec = declin(l, b);
    var Ms = RAD * (357.5291 + 0.98560028 * d), Ls = Ms + RAD * (1.9148 * Math.sin(Ms) + 0.02 * Math.sin(2 * Ms) + 0.0003 * Math.sin(3 * Ms)) + RAD * 102.9372 + Math.PI;
    var sra = ascRec(Ls, 0), sdec = declin(Ls, 0);
    var H = RAD * (280.16 + 360.9856235 * d) + RAD * lon - ra;
    var alt = Math.asin(Math.sin(phi) * Math.sin(dec) + Math.cos(phi) * Math.cos(dec) * Math.cos(H)) / RAD;
    var az = (Math.atan2(Math.sin(H), Math.cos(H) * Math.sin(phi) - Math.tan(dec) * Math.cos(phi)) / RAD + 180 + 360) % 360;
    var fi = Math.acos(Math.sin(sdec) * Math.sin(dec) + Math.cos(sdec) * Math.cos(dec) * Math.cos(sra - ra));
    var inc = Math.atan2(149598000 * Math.sin(fi), dist - 149598000 * Math.cos(fi));
    var ang = Math.atan2(Math.cos(sdec) * Math.sin(sra - ra), Math.sin(sdec) * Math.cos(dec) - Math.cos(sdec) * Math.sin(dec) * Math.cos(sra - ra));
    return { alt: alt, az: az, luz: (1 + Math.cos(inc)) / 2, fase: 0.5 + 0.5 * inc * (ang < 0 ? -1 : 1) / Math.PI };
  }

  /* ============ el cielo según la altura del sol ============ */
  var CIELO = [            // [altura del sol, cenit, horizonte]
    [-18, '#04060d', '#0a0f1e'],
    [-10, '#0a1230', '#22284a'],
    [-4, '#22305c', '#8a5c6c'],
    [0, '#3c5893', '#ee9e7a'],
    [5, '#5a80bd', '#f4c7a0'],
    [15, '#6c96ce', '#dce5ec'],
    [40, '#4c82c4', '#cfdeea'],
  ];
  function cieloPara(alt) {
    if (alt <= CIELO[0][0]) return { cz: CIELO[0][1], ch: CIELO[0][2] };
    for (var i = 1; i < CIELO.length; i++) {
      if (alt <= CIELO[i][0]) { var a = CIELO[i - 1], b = CIELO[i], t = (alt - a[0]) / (b[0] - a[0]); return { cz: mezcla(a[1], b[1], t), ch: mezcla(a[2], b[2], t) }; }
    }
    var u = CIELO[CIELO.length - 1]; return { cz: u[1], ch: u[2] };
  }
  function fraseCielo(f, lat, lon, fijada) {
    var s = sol(f, lat, lon), h = horaDe(f), ini = fijada ? 'A las ' + h : 'Ahora, ' + h;
    if (s.altura > 0.5) return ini + ': el sol está al ' + rumbo(s.azimut) + ', a ' + Math.round(s.altura) + '° sobre el horizonte.';
    if (s.altura > -6) return ini + ': el sol está justo bajo el horizonte, al ' + rumbo(s.azimut) + '.';
    var l = luna(f, lat, lon);
    return ini + ': es de noche en el valle' + (l.alt > 0 && l.luz > 0.05 ? '; la luna está al ' + rumbo(l.az) + ', a ' + Math.round(l.alt) + '°.' : '.');
  }

  /* ============ interpolación monótona (Hermite con tangentes de Fritsch-Butland), como en scripts/lugar-datos.py ============ */
  function monotona(ps, vs) {
    var n = ps.length, d = [], m = [], i;
    for (i = 0; i < n - 1; i++) d[i] = (vs[i + 1] - vs[i]) / (ps[i + 1] - ps[i]);
    m[0] = 0; m[n - 1] = 0;
    for (i = 1; i < n - 1; i++) {
      if (d[i - 1] * d[i] <= 0) { m[i] = 0; continue; }
      var h0 = ps[i] - ps[i - 1], h1 = ps[i + 1] - ps[i];
      m[i] = 3 * (h0 + h1) / ((2 * h1 + h0) / d[i - 1] + (h1 + 2 * h0) / d[i]);
    }
    var k = 0;
    return function (p) {
      if (p <= ps[0]) return vs[0];
      if (p >= ps[n - 1]) return vs[n - 1];
      if (p < ps[k]) k = 0;
      while (k < n - 2 && p > ps[k + 1]) k++;
      var h = ps[k + 1] - ps[k], t = (p - ps[k]) / h, t2 = t * t, t3 = t2 * t;
      return (2 * t3 - 3 * t2 + 1) * vs[k] + (t3 - 2 * t2 + t) * h * m[k] + (-2 * t3 + 3 * t2) * vs[k + 1] + (t3 - t2) * h * m[k + 1];
    };
  }
  function lineal(xs, ys) {
    var k = 0, n = xs.length;
    return function (x) {
      if (x <= xs[0]) return ys[0];
      if (x >= xs[n - 1]) return ys[n - 1];
      if (x < xs[k]) k = 0;
      while (k < n - 2 && x > xs[k + 1]) k++;
      return ys[k] + (ys[k + 1] - ys[k]) * (x - xs[k]) / (xs[k + 1] - xs[k]);
    };
  }
  function camino(vuelo) {
    var ps = vuelo.map(function (r) { return r.p; });
    var f = [0, 1, 2].map(function (k) { return monotona(ps, vuelo.map(function (r) { return r.pos[k]; })); });
    var g = [0, 1, 2].map(function (k) { return monotona(ps, vuelo.map(function (r) { return r.mira[k]; })); });
    var km = lineal(ps, vuelo.map(function (r) { return r.km; }));
    return function (p) { return { pos: [f[0](p), f[1](p), f[2](p)], mira: [g[0](p), g[1](p), g[2](p)], km: km(p) }; };
  }
  // el hito en el que se está (el último ya pasado) y el siguiente
  function hitoEn(hitos, km) {
    var i = 0;
    for (var k = 0; k < hitos.length; k++) if (hitos[k].km <= km + 0.02) i = k;
    return { actual: hitos[i], indice: i, siguiente: hitos[i + 1] || null };
  }
  // cómo se nombra un hito en una frase («en el Cercado Osero», «pasado el Puente sobre el río Trubia»)
  function conArticulo(h) {
    var n = h.nombre;
    if (h.tipo === 'casa') return 'la ' + n.charAt(0).toLowerCase() + n.slice(1);
    if (/^(Puente|Túnel|Mojón|Arroyo|Cercado|Palacio|Torreón|Área|Area)\b/.test(n)) return 'el ' + n;
    if (/^Casa\b/.test(n)) return 'la ' + n;
    return n;
  }

  /* ============ alturas: PNG RGB → metros ============ */
  function cargarAlturas(url) {
    return fetch(url).then(function (r) { if (!r.ok) throw new Error('alturas ' + r.status); return r.blob(); })
      .then(function (b) {
        var op = { colorSpaceConversion: 'none', premultiplyAlpha: 'none' };
        return (window.createImageBitmap ? createImageBitmap(b, op).catch(function () { return createImageBitmap(b); }) : Promise.reject(new Error('sin createImageBitmap')));
      })
      .then(function (bmp) {
        var c = document.createElement('canvas'); c.width = bmp.width; c.height = bmp.height;
        var g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(bmp, 0, 0);
        var d = g.getImageData(0, 0, c.width, c.height).data, n = c.width * c.height, out = new Float32Array(n);
        for (var i = 0; i < n; i++) out[i] = (d[i * 4] * 256 + d[i * 4 + 1]) / 10 - 100;
        if (bmp.close) bmp.close();
        return { w: c.width, h: c.height, data: out };
      });
  }
  function muestreador(r) {
    var sx = (r.w - 1) / (r.x1 - r.x0), sz = (r.h - 1) / (r.z1 - r.z0), w = r.w, h = r.h, a = r.data;
    return function (x, z) {
      var fx = lim((x - r.x0) * sx, 0, w - 1.0001), fz = lim((z - r.z0) * sz, 0, h - 1.0001);
      var i = fx | 0, j = fz | 0, u = fx - i, v = fz - j, k = j * w + i;
      return (a[k] * (1 - u) + a[k + 1] * u) * (1 - v) + (a[k + w] * (1 - u) + a[k + w + 1] * u) * v;
    };
  }

  /* ============ la sombra del relieve (en el navegador, sin GPU) ============ */
  // Para cada celda de una rejilla W × H sobre `caja`, ¿le da el sol? Marcha hacia el sol por el relieve (pasos que
  // crecen) y compara la pendiente máxima con la altura del sol, con la penumbra del disco. Escribe 0..255 en `out`
  // (RGBA), filas j0..j1. az y alt en grados; hMax: la cota más alta de todo el relieve.
  function sombraRelieve(hFn, caja, W, H, az, alt, out, j0, j1, hMax) {
    var dx = Math.sin(az * RAD), dz = -Math.cos(az * RAD), tanS = Math.tan(alt * RAD);
    var pw = (caja.x1 - caja.x0) / W, ph = (caja.z1 - caja.z0) / H, wd = 0.0047 * (1 + tanS * tanS);
    for (var j = j0; j < j1; j++) {
      for (var i = 0; i < W; i++) {
        var luz = 0;
        if (alt > -1) {
          var x = caja.x0 + (i + 0.5) * pw, z = caja.z0 + (j + 0.5) * ph, y = hFn(x, z) + 1.5, t = 12, maxT = -10;
          while (t < 16000) {
            var a = (hFn(x + dx * t, z + dz * t) - y) / t;
            if (a > maxT) { maxT = a; if (maxT > tanS + wd) break; }
            if (y + (tanS + wd) * t > hMax) break;
            t += Math.min(t * 0.12 + 8, 200);
          }
          luz = suave(-wd, wd, tanS - maxT);
        }
        var k = (j * W + i) * 4, v = Math.round(luz * 255);
        out[k] = v; out[k + 1] = v; out[k + 2] = v; out[k + 3] = 255;
      }
    }
  }

  /* ============ el perfil de la Senda (SVG) ============ */
  // ruta: [[lon, lat, cota, km], …]. Devuelve { linea, area, X(km), Y(cota), exageracion } en un viewBox de W × H.
  function perfil(senda, o) {
    var W = o.w, H = o.h, mi = o.izq || 0, md = o.der || 0, ma = o.arriba || 0, mb = o.abajo || 0;
    var R = senda.ruta, kmF = R[R.length - 1][3];
    var c0 = Math.floor((senda.cotaMin - 10) / 10) * 10, c1 = Math.ceil((senda.cotaMax + 8) / 10) * 10;
    var X = function (km) { return mi + (W - mi - md) * km / kmF; };
    var Y = function (c) { return H - mb - (H - ma - mb) * (c - c0) / (c1 - c0); };
    var linea = R.map(function (p, i) { return (i ? 'L' : 'M') + X(p[3]).toFixed(1) + ' ' + Y(p[2]).toFixed(1); }).join('');
    var area = linea + 'L' + X(kmF).toFixed(1) + ' ' + (H - mb) + 'L' + X(0).toFixed(1) + ' ' + (H - mb) + 'Z';
    var exag = ((H - ma - mb) / (c1 - c0)) / ((W - mi - md) / (kmF * 1000));
    return { linea: linea, area: area, X: X, Y: Y, c0: c0, c1: c1, kmF: kmF, exageracion: exag };
  }
  function cotaEn(senda) { return lineal(senda.ruta.map(function (p) { return p[3]; }), senda.ruta.map(function (p) { return p[2]; })); }
  var ETIQUETA = { casa: 'Casa', puente: 'Puente', tunel: 'Túnel', mojon: 'Mojón', area: 'Área recreativa', lugar: 'Junto a la Senda', enfrente: 'Al otro lado del río', arroyo: 'Arroyo', pueblo: 'Pueblo' };

  /* ============ módulo ============ */
  function montar(el, opciones) {
    opciones = opciones || {};
    var q = new URLSearchParams(location.search);
    var reduce = opciones.movimiento === false || matchMedia('(prefers-reduced-motion: reduce)').matches;
    var sobria = opciones.densidad === 'sobria';
    var movil = matchMedia('(max-width: 820px)').matches || matchMedia('(pointer: coarse)').matches;
    var ahorro = !!(navigator.connection && navigator.connection.saveData);
    var forzar3d = q.get('lugar') === '3d';                                       // solo para pruebas
    var automatizado = !!navigator.webdriver && !forzar3d;                         // Playwright: nunca pinta el 3D
    var sinWebgl = opciones.webgl === false || q.has('sin-webgl') || automatizado;
    if (!sinWebgl && !sobria && !reduce && !forzar3d) {
      try { var cv0 = document.createElement('canvas'); sinWebgl = !cv0.getContext('webgl2'); } catch (e) { sinWebgl = true; }
    }
    var puede3d = !sinWebgl && !sobria && !reduce;
    var auto3d = puede3d && !movil && !ahorro;
    var fijada = A.deprueba !== undefined ? !!A.deprueba : (q.has('hora') || q.has('fecha'));
    var respaldo = el.innerHTML;
    var estado = { modo: 'plano', destruido: false, error3d: null, cargado: false, p: 0, pVis: 0, km: 0, calidad: 0, hito: '' };
    var escuchas = [];
    var escucha = function (o, ev, fn, op) { o.addEventListener(ev, fn, op); escuchas.push(function () { o.removeEventListener(ev, fn, op); }); };
    var t3 = null, meta = null, senda = null, cargando = null, intervalo = 0, cotaDe = null, planoB = null, tira = null;

    /* ---------- DOM ---------- */
    el.classList.add('lugar-mod');
    el.innerHTML =
      '<div class="lugar__pista">' +
        '<div class="lugar__escenario">' +
          '<p class="lugar__sr" data-l="resumen"></p>' +
          '<p class="lugar__botones"><button type="button" class="lugar__btn lugar__btn--suave" data-l="saltar">Saltar el paseo</button>' +
          '<button type="button" class="lugar__btn lugar__btn--suave" data-l="aplano">Ver el mapa</button></p>' +
          '<div class="lugar__espera" data-l="espera"><p class="lugar__aviso" data-l="aviso" role="status"></p></div>' +
          '<div class="lugar__rotulos" aria-hidden="true"></div>' +
          '<div class="lugar__hud" aria-hidden="true">' +
            '<p class="lugar__km"><span class="lugar__km-pre">km</span><b class="lugar__km-n" data-l="km">0,0</b><span class="lugar__km-de" data-l="kmDe"></span></p>' +
            '<p class="lugar__hito"><b data-l="hito"></b><span data-l="hitoSub"></span></p>' +
            '<p class="lugar__sig" data-l="sig"></p>' +
          '</div>' +
          '<p class="lugar__cielo" data-l="cielo3d"></p>' +
          '<div class="lugar__tira" data-l="tira"></div>' +
          '<p class="lugar__creditos">Relieve y foto aérea: IGN (CC BY 4.0) · Senda y nombres: OpenStreetMap · Casas: Catastro</p>' +
        '</div>' +
      '</div>' +
      '<div class="lugar__planob">' +
        '<div class="lugar__cifras" data-l="cifras"></div>' +
        '<div class="lugar__cuerpo">' +
          '<figure class="lugar__mapa">' +
            '<div class="lugar__mapa-marco" data-l="mapa"></div>' +
            '<figcaption data-l="mapaPie"></figcaption>' +
          '</figure>' +
          '<div class="lugar__lado">' +
            '<div class="lugar__recorre">' +
              '<label class="lugar__regla"><span class="lugar__regla-tit">Recorre la Senda</span>' +
              '<input type="range" data-l="regla" min="0" max="3.4" step="0.05" value="0" aria-label="Kilómetro de la Senda, de la casa de Villanueva a la de Proaza"></label>' +
              '<p class="lugar__lectura" data-l="lectura" aria-live="polite"></p>' +
            '</div>' +
            '<ol class="lugar__lista" data-l="lista"></ol>' +
            '<figure class="lugar__perfil"><div data-l="perfil"></div><figcaption data-l="perfilPie"></figcaption></figure>' +
            '<p class="lugar__cielo" data-l="cielo2d"></p>' +
            '<p class="lugar__acciones"><button type="button" class="lugar__btn" data-l="a3d" hidden>Ver el paseo en 3D</button></p>' +
          '</div>' +
        '</div>' +
      '</div>' +
      '<p class="lugar__fuente" data-l="fuente">Relieve MDT05 y MDT25 y foto aérea PNOA © Instituto Geográfico Nacional (CC BY 4.0), a escala real y sin exagerar. Trazado de la Senda del Oso, puentes, mojones y nombres © colaboradores de OpenStreetMap (ODbL). Edificios © Dirección General del Catastro. El sol se calcula en tu navegador para el valle del Trubia.</p>';
    var $ = function (k, raiz) { return (raiz || el).querySelector('[data-l="' + k + '"]'); };
    var pista = el.querySelector('.lugar__pista'), escenario = el.querySelector('.lugar__escenario');
    var capaRot = el.querySelector('.lugar__rotulos');
    var aviso = $('aviso');
    var avisar = function (t) { aviso.textContent = t || ''; };

    function ponModo(m) {
      estado.modo = m;
      el.dataset.modo = m;
      $('a3d').hidden = !(puede3d && m === 'plano' && !estado.error3d);
      if (t3) t3.activo(m === '3d');
    }

    /* ---------- el cielo de ahora (texto) ---------- */
    function ponCielo() {
      if (!meta) return;
      var f = ahora(), t = fraseCielo(f, meta.lat, meta.lon, fijada);
      $('cielo3d').textContent = t; $('cielo2d').textContent = t + (puede3d ? ' En el paseo en 3D, la luz y las sombras del valle son las de este momento.' : '');
      if (t3) t3.luces(f);
    }

    /* ---------- la Senda: km → cota, hito ---------- */
    function ponKm(km) {
      if (!senda) return;
      estado.km = km;
      var h = hitoEn(senda.hitos, km), c = cotaDe(km);
      estado.hito = h.actual.nombre;
      $('km').textContent = coma(km);
      $('hito').textContent = h.actual.nombre;
      $('hitoSub').textContent = Math.round(c) + ' m' + (h.actual.detalle ? ' · ' + h.actual.detalle : '');
      $('sig').textContent = h.siguiente ? 'Siguiente: ' + h.siguiente.nombre + ', a ' + Math.max(0, Math.round((h.siguiente.km - km) * 1000 / 10) * 10) + ' m' : 'Has llegado a la casa de Proaza.';
      if (tira) tira.mover(km, h.indice);
    }
    function irA(km) {
      if (!meta) return;
      if (estado.modo !== '3d') { if (planoB) planoB.mover(km); return; }
      var tr = meta.tramos, p = km <= 0 ? 0 : km >= meta.kmFinal ? 1 : tr.sale + (tr.llega - tr.sale) * km / meta.kmFinal;
      var r = pista.getBoundingClientRect(), largo = pista.offsetHeight - escenario.offsetHeight;
      window.scrollTo({ top: r.top + window.scrollY + p * largo, behavior: reduce ? 'auto' : 'smooth' });
    }

    /* ---------- la tira del paseo: la Senda en una línea, con los hitos como botones ---------- */
    function montarTira() {
      var kmF = senda.ruta[senda.ruta.length - 1][3], caja = $('tira');
      caja.innerHTML = '<span class="lugar__tira-via"></span><span class="lugar__tira-hecho" data-l="hecho"></span><span class="lugar__tira-cursor" data-l="cursor"></span>' +
        '<ol class="lugar__tira-hitos">' + senda.hitos.map(function (h, i) {
          return '<li style="left:' + (h.km / kmF * 100).toFixed(2) + '%" class="es-' + h.tipo + '"><button type="button" data-i="' + i + '" title="' + esc(h.nombre) + ' · km ' + coma(h.km, 2) + '"><span class="lugar__sr">Ir al km ' + coma(h.km, 2) + ', </span><span class="lugar__tira-n">' + esc(h.nombre) + '</span></button></li>';
        }).join('') + '</ol>';
      var hecho = $('hecho', caja), cursor = $('cursor', caja), lis = [].slice.call(caja.querySelectorAll('li')), act = -1;
      escucha(caja, 'click', function (e) { var b = e.target.closest('button[data-i]'); if (b) irA(senda.hitos[+b.dataset.i].km); });
      return { mover: function (km, i) {
        var f = lim(km / kmF, 0, 1);
        hecho.style.transform = 'scaleX(' + f.toFixed(4) + ')'; cursor.style.left = (f * 100).toFixed(2) + '%';
        if (i !== act) { act = i; lis.forEach(function (li, k) { li.classList.toggle('es-actual', k === i); li.classList.toggle('es-pasado', k < i); }); }
      } };
    }

    /* ---------- plan B: el mapa del valle con la Senda (foto aérea PNOA con el relieve sombreado), sus hitos y una regla ---------- */
    function montarPlano() {
      var M = meta.mapa, W = M.w, Hh = M.h, kmF = senda.ruta[senda.ruta.length - 1][3];
      var px = function (x) { return (x - M.x0) / (M.x1 - M.x0) * W; }, pz = function (z) { return (z - M.z0) / (M.z1 - M.z0) * Hh; };
      var lx = function (lon) { return (lon - meta.lon) * meta.kx; }, lz = function (lat) { return (meta.lat - lat) * meta.kz; };
      var R = senda.ruta;
      var d = R.map(function (p, i) { return (i ? 'L' : 'M') + px(lx(p[0])).toFixed(1) + ' ' + pz(lz(p[1])).toFixed(1); }).join('');
      var esc500 = 500 / (M.x1 - M.x0) * W;
      var numerados = senda.hitos.filter(function (h) { return h.tipo !== 'casa'; });
      var svg = '<svg class="lugar__mapa-svg" viewBox="0 0 ' + W + ' ' + Hh + '" role="img" aria-label="Mapa del valle del Trubia con la Senda del Oso de la casa de Villanueva (arriba) a la de Proaza (abajo): ' + coma(senda.kmTotal, 1) + ' km.">' +
        '<path class="lugar__mapa-via" d="' + d + '"/>' +
        '<path class="lugar__mapa-hecho" data-l="hechoMapa" pathLength="1000" stroke-dasharray="0 1000" d="' + d + '"/>' +
        senda.hitos.map(function (h, i) {
          var x = px(lx(h.lon)), z = pz(lz(h.lat));
          if (h.tipo === 'casa') {
            var izq = h.casa === 'proaza';
            return '<g class="lugar__mapa-casa" data-i="' + i + '"><circle cx="' + x.toFixed(1) + '" cy="' + z.toFixed(1) + '" r="9"/><path d="M' + (x - 5).toFixed(1) + ' ' + (z + 1).toFixed(1) + 'l5 -5l5 5"/>' +
              '<text x="' + (x + (izq ? -16 : 16)).toFixed(1) + '" y="' + (z + 5).toFixed(1) + '"' + (izq ? ' text-anchor="end"' : '') + '>' + esc(h.nombre) + '</text></g>';
          }
          var n = numerados.indexOf(h) + 1;
          return '<g class="lugar__mapa-hito es-' + h.tipo + '" data-i="' + i + '"><circle cx="' + x.toFixed(1) + '" cy="' + z.toFixed(1) + '" r="10"/><text x="' + x.toFixed(1) + '" y="' + (z + 4).toFixed(1) + '" text-anchor="middle">' + n + '</text></g>';
        }).join('') +
        '<circle class="lugar__mapa-cursor" data-l="mcur" r="8" cx="0" cy="0"/>' +
        '<g class="lugar__mapa-escala" transform="translate(' + (W - 30 - esc500).toFixed(1) + ' ' + (Hh - 30) + ')"><path d="M0 -6V0H' + esc500.toFixed(1) + 'V-6"/><text x="' + (esc500 / 2).toFixed(1) + '" y="-12" text-anchor="middle">500 m</text></g>' +
        '<g class="lugar__mapa-norte" transform="translate(' + (W - 34) + ' 40)"><path d="M0 -18L7 4L0 0L-7 4Z"/><text y="22" text-anchor="middle">N</text></g>' +
        '</svg>';
      $('mapa').style.setProperty('--lugar-mapa-ar', W + ' / ' + Hh);
      $('mapa').innerHTML = '<img src="' + BASE + M.archivo + VER + '" width="' + W + '" height="' + Hh + '" alt="" loading="lazy" decoding="async">' + svg;
      $('mapaPie').textContent = 'Foto aérea del PNOA con el relieve sombreado; norte arriba. La línea es el trazado real de la Senda (OpenStreetMap), de puerta a puerta.';
      var aPie = senda.minutosAPie, enBici = senda.minutosEnBici;
      $('cifras').innerHTML =
        '<p><b>' + coma(senda.kmTotal, 1) + '</b><span>km de puerta a puerta</span></p>' +
        '<p><b>' + aPie + '</b><span>min a pie (a 4,5 km/h)</span></p>' +
        '<p><b>' + enBici + '</b><span>min en bici (a 15 km/h)</span></p>' +
        '<p><b>' + senda.casas.villanueva.cota + ' → ' + senda.casas.proaza.cota + '</b><span>m de altitud: casi llano, es una vía de tren</span></p>';
      var regla = $('regla'); regla.max = String(Math.round(kmF * 100) / 100);
      $('lista').innerHTML = senda.hitos.map(function (h, i) {
        var n = numerados.indexOf(h) + 1;
        return '<li class="es-' + h.tipo + '"><button type="button" data-i="' + i + '"><span class="lugar__lista-n" aria-hidden="true">' + (h.tipo === 'casa' ? '⌂' : n) + '</span>' +
          '<span class="lugar__lista-txt"><b>' + esc(h.nombre) + '</b><small>' + (ETIQUETA[h.tipo] || '') + ' · km ' + coma(h.km, 2) + (h.detalle ? ' · ' + esc(h.detalle) : '') + '</small></span></button></li>';
      }).join('');
      // el perfil (pequeño): casi llano, como corresponde a una vía de tren
      var P = perfil(senda, { w: 600, h: 90, izq: 34, der: 6, arriba: 8, abajo: 16 });
      var ejes = '';
      for (var c = P.c0; c <= P.c1; c += 20) ejes += '<line class="lugar__eje" x1="34" x2="594" y1="' + P.Y(c).toFixed(1) + '" y2="' + P.Y(c).toFixed(1) + '"/><text class="lugar__eje-t" x="30" y="' + (P.Y(c) + 3).toFixed(1) + '" text-anchor="end">' + c + '</text>';
      $('perfil').innerHTML = '<svg viewBox="0 0 600 90" role="img" aria-label="Perfil de altura de la Senda: de ' + senda.cotaMin + ' a ' + senda.cotaMax + ' metros">' + ejes +
        '<path class="lugar__perfil-area" d="' + P.area + '"/><path class="lugar__perfil-linea" d="' + P.linea + '"/><line class="lugar__perfil-cur" data-l="pcur" x1="0" x2="0" y1="6" y2="74"/>' +
        '<text class="lugar__eje-t" x="34" y="88">Villanueva</text><text class="lugar__eje-t" x="594" y="88" text-anchor="end">Proaza</text></svg>';
      $('perfilPie').textContent = 'Altura de la Senda (MDT05 del IGN), con las alturas exageradas ×' + Math.round(P.exageracion) + '.';
      var cur = $('mcur'), hechoM = $('hechoMapa'), pcur = $('pcur');
      var lonDe = lineal(R.map(function (p) { return p[3]; }), R.map(function (p) { return p[0]; })), latDe = lineal(R.map(function (p) { return p[3]; }), R.map(function (p) { return p[1]; }));
      var lis = [].slice.call($('lista').querySelectorAll('li')), gs = [].slice.call($('mapa').querySelectorAll('[data-i]')), act = -1;
      function mover(km, desdeRegla) {
        km = lim(km, 0, kmF);
        var c = cotaDe(km), h = hitoEn(senda.hitos, km);
        cur.setAttribute('cx', px(lx(lonDe(km))).toFixed(1)); cur.setAttribute('cy', pz(lz(latDe(km))).toFixed(1));
        hechoM.setAttribute('stroke-dasharray', (km / kmF * 1000).toFixed(1) + ' 1000');
        pcur.setAttribute('x1', P.X(km).toFixed(1)); pcur.setAttribute('x2', P.X(km).toFixed(1));
        if (!desdeRegla) regla.value = String(Math.round(km * 100) / 100);
        var cerca = Math.abs(h.actual.km - km) < 0.06 || (h.actual.tipo === 'casa' && km < 0.06);
        var art = conArticulo(h.actual), sig = h.siguiente ? conArticulo(h.siguiente) : '';
        var txt = 'km ' + coma(km, 2) + ' · ' + Math.round(c) + ' m · ' + (km >= kmF - 0.01 ? 'en la casa de Proaza' : cerca ? 'en ' + art
          : (/^la /.test(art) ? 'pasada ' : 'pasado ') + art + (sig ? ', a ' + Math.round((h.siguiente.km - km) * 100) * 10 + ' m ' + (/^el /.test(sig) ? 'del ' + sig.slice(3) : 'de ' + sig) : ''));
        $('lectura').textContent = txt; regla.setAttribute('aria-valuetext', txt);
        if (h.indice !== act) { act = h.indice; lis.forEach(function (li, k) { li.classList.toggle('es-actual', k === act); }); gs.forEach(function (g) { g.classList.toggle('es-actual', +g.dataset.i === act); }); }
        estado.km = km; estado.hito = h.actual.nombre;
      }
      escucha(regla, 'input', function () { mover(+regla.value, true); });
      escucha($('lista'), 'click', function (e) { var b = e.target.closest('button[data-i]'); if (b) mover(senda.hitos[+b.dataset.i].km); });
      mover(0);
      return { mover: mover };
    }

    /* ---------- datos ---------- */
    var pDatos = Promise.all([
      fetch(SENDA).then(function (r) { if (!r.ok) throw new Error('lugar-senda.json ' + r.status); return r.json(); }),
      fetch(ESCENA).then(function (r) { if (!r.ok) throw new Error('lugar-escena.json ' + r.status); return r.json(); }),
    ]).then(function (r) {
      senda = r[0]; meta = r[1];
      if (estado.destruido) return meta;
      cotaDe = cotaEn(senda);
      $('kmDe').textContent = 'de ' + coma(senda.kmTotal, 1);
      $('resumen').textContent = 'Paseo en 3D sobre el relieve real del valle del Trubia por la Senda del Oso, que va sobre la caja del antiguo ferrocarril minero de Trubia a Quirós: de la casa de Villanueva a la de Proaza, ' + coma(senda.kmTotal, 1) + ' kilómetros, unos ' + senda.minutosAPie + ' minutos a pie. Por el camino: ' +
        senda.hitos.slice(1, -1).map(function (h) { return h.nombre + ' (km ' + coma(h.km, 2) + ')'; }).join(', ') + '. Avanza al bajar por la página; con «Saltar el paseo» se pasa de largo.';
      planoB = montarPlano(); tira = montarTira();
      ponKm(0); ponCielo();
      return meta;
    });
    pDatos.catch(function (e) { console.warn('Lugar: sin datos', e); estado.error3d = 'sin datos'; ponModo('plano'); el.classList.add('lugar--sin-datos'); });

    /* ---------- el 3D ---------- */
    function cargar3d() {
      if (t3) return Promise.resolve(t3);
      if (cargando) return cargando;
      avisar('Cargando el relieve del valle del Trubia…');
      var hiDef = !movil && !ahorro;
      cargando = pDatos.then(function (m) {
        var R = m.rasters, v = hiDef ? R.valle : R.valle20, lista = [['valle', v], ['lejos', R.lejos]];
        if (hiDef) lista.push(['senda', R.senda]);
        return Promise.all([import(THREE_URL), import(ESCENA_JS)].concat(lista.map(function (x) { return cargarAlturas(BASE + x[1].archivo + VER); }))).then(function (r) {
          if (estado.destruido) return null;
          var RR = {};
          lista.forEach(function (x, i) { var b = r[i + 2]; RR[x[0]] = Object.assign({}, x[1], { w: b.w, h: b.h, data: b.data }); });
          return r[1].crear(r[0], {
            el: el, escenario: escenario, pista: pista, capaRot: capaRot, meta: m, senda: senda, R: RR, hiDef: hiDef, movil: movil, reduce: reduce, q: q,
            estado: estado, ponKm: ponKm, avisar: avisar, ponModo: ponModo, ahora: ahora, BASE: BASE, VER: VER, U: A.lugar,
          });
        });
      }).then(function (t) { t3 = t; return t; }, function (e) {
        estado.error3d = String((e && e.message) || e);
        console.warn('Lugar: el 3D no está disponible:', e);
        avisar(''); cargando = null; ponModo('plano');
        return null;
      });
      return cargando;
    }

    /* ---------- mandos ---------- */
    function activar3d(desdeBoton) {
      ponModo('3d');
      if (desdeBoton) el.scrollIntoView({ block: 'start', behavior: 'auto' });
      cargar3d().then(function (t) { if (t && !estado.destruido && estado.modo === '3d') t.activo(true); });
    }
    escucha($('a3d'), 'click', function () { activar3d(true); });
    escucha($('aplano'), 'click', function () { ponModo('plano'); el.scrollIntoView({ block: 'start', behavior: 'auto' }); });
    escucha($('saltar'), 'click', function () {
      var r = pista.getBoundingClientRect();
      window.scrollTo({ top: r.bottom + window.scrollY - Math.min(120, window.innerHeight * 0.2), behavior: 'auto' });
      var f = $('fuente'); if (f) { f.setAttribute('tabindex', '-1'); f.focus({ preventScroll: true }); }
    });

    intervalo = setInterval(function () { if (!document.hidden) ponCielo(); }, 60000);
    if (auto3d) activar3d(false); else ponModo('plano');
    el.dataset.montado = '1';

    return {
      destruir: function () {
        estado.destruido = true;
        clearInterval(intervalo);
        escuchas.forEach(function (f) { f(); });
        if (t3) t3.destruir();
        t3 = null;
        el.classList.remove('lugar-mod', 'lugar--sin-datos'); delete el.dataset.modo; delete el.dataset.montado;
        el.innerHTML = respaldo;
      },
      estado: function () { return { modo: estado.modo, puede3d: puede3d, auto3d: auto3d, error3d: estado.error3d, cargado: estado.cargado, km: estado.km, hito: estado.hito, t3: t3 ? t3.estado() : null }; },
      ver3d: function () { activar3d(false); },
      verPlano: function () { ponModo('plano'); },
      irA: irA,
      _t3: function () { return t3; },
      _datos: function () { return pDatos; },
    };
  }

  A.lugar = {
    montar: montar,
    // utilidades que usan js/lugar/escena.js y las pruebas
    sol: sol, luna: luna, monotona: monotona, lineal: lineal, camino: camino, hitoEn: hitoEn, cieloPara: cieloPara, fraseCielo: fraseCielo,
    sombraRelieve: sombraRelieve, perfil: perfil, muestreador: muestreador, conArticulo: conArticulo,
    _u: { lim: lim, lerp: lerp, suave: suave, mezcla: mezcla, hexA: hexA, esc: esc, coma: coma, RAD: RAD },
  };
})();
