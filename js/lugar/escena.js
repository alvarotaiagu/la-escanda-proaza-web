/* ------------------------------------------------------------------
   La Escanda · js/lugar/escena.js · la escena 3D de «De casa a casa por la Senda»
   Módulo ES que pide js/lugar.js con import() junto con Three.js (vendor/). No se
   carga nunca sin WebGL, con movimiento reducido ni en el móvil antes del botón.
   export crear(THREE, ctx) → { luces(f), activo(si), estado(), destruir(), … }

   - Relieve a escala real: MDT05 a 5 m junto a la Senda, 10 m en el valle (20 en
     el móvil) y MDT25 a 250 m en un anillo de 36 km (las sierras del fondo).
   - Ortofoto PNOA: una base, bloques de 750 m junto a la Senda según se acerca la
     cámara, y la de cada casa a 0,31 m/px con los tejados borrados.
   - Las dos casas, modeladas sencillas sobre su planta del Catastro; las alturas,
     huecos y colores, a ojo de sus fotos (LUGAR.md). Los vecinos, volúmenes.
   - La Senda: una cinta sobre la malla (lo andado en oro), los mojones (postes) y
     los rótulos HTML de los hitos.
   - El sol y la luna de ahora; la sombra del relieve, calculada en el navegador.
   - Sin ShaderMaterial propio (unas líneas en el Lambert de Three.js), sin
     transmission, sin RectAreaLight, sin bloom (halos dibujados), colores en sRGB
     ('#hex'), DPR ≤ 1,5 con bajada automática, se pinta solo si algo cambia.
   ------------------------------------------------------------------ */
export function crear(THREE, ctx) {
  'use strict';
  var U = ctx.U, u_ = U._u, lim = u_.lim, lerp = u_.lerp, suave = u_.suave, mezcla = u_.mezcla, esc = u_.esc, coma = u_.coma, RAD = u_.RAD;
  var el = ctx.el, escenario = ctx.escenario, pista = ctx.pista, capaRot = ctx.capaRot, m = ctx.meta, senda = ctx.senda, R = ctx.R;
  var hiDef = ctx.hiDef, movil = ctx.movil, reduce = ctx.reduce, q = ctx.q, estado = ctx.estado, BASE = ctx.BASE, VER = ctx.VER;
  var i, j;

  var cv = document.createElement('canvas');
  cv.className = 'lugar__lienzo'; cv.setAttribute('aria-hidden', 'true');
  escenario.insertBefore(cv, escenario.firstChild);
  var ren = new THREE.WebGLRenderer({ canvas: cv, antialias: hiDef, powerPreference: 'high-performance', alpha: false, stencil: false });
  var topeDPR = function () { return estado.calidad >= 1 ? 1 : (movil ? 1.25 : 1.5); };
  ren.setPixelRatio(Math.min(devicePixelRatio || 1, topeDPR()));
  ren.outputColorSpace = THREE.SRGBColorSpace;
  ren.shadowMap.enabled = true; ren.shadowMap.type = THREE.PCFSoftShadowMap; ren.shadowMap.autoUpdate = false;
  var anis = Math.min(8, ren.capabilities.getMaxAnisotropy());
  var esc3 = new THREE.Scene();
  var cam = new THREE.PerspectiveCamera(50, 1.6, 0.5, 120000);
  var disponer = [];
  var guarda = function (o) { disponer.push(o); return o; };
  var CJ = m.caja, CS = m.cajaSenda;
  var estilo = getComputedStyle(el);
  var colorDe = function (v, def) { var c = (estilo.getPropertyValue(v) || '').trim(); return /^#[0-9a-f]{6}$/i.test(c) ? c : def; };
  var COL_TRAZO = colorDe('--lugar-trazo', colorDe('--oro', '#c18d2d'));

  /* --- alturas combinadas: la Senda (5 m), el valle (10 m; 20 en el móvil) y lejos (250 m). A escala real. --- */
  var hV = U.muestreador(R.valle), hL = U.muestreador(R.lejos), hS = R.senda ? U.muestreador(R.senda) : null;
  function pesoCaja(r, x, z, b) { var d = Math.min(x - r.x0, r.x1 - x, z - r.z0, r.z1 - z); return lim(d / b, 0, 1); }
  function altura(x, z) {
    if (x <= CJ.x0 || x >= CJ.x1 || z <= CJ.z0 || z >= CJ.z1) return hL(x, z);
    var h = hV(x, z);
    if (hS) { var w = pesoCaja(CS, x, z, 50); if (w > 0) h = lerp(h, hS(x, z), w); }
    return h;
  }
  var hMax = 0; for (i = 0; i < R.lejos.data.length; i++) if (R.lejos.data[i] > hMax) hMax = R.lejos.data[i];
  hMax += 30;

  /* --- la sombra del relieve: una textura que se rehace en el navegador (por tandas) solo cuando el sol cambia --- */
  var SW = hiDef ? 360 : 180, SH = Math.round(SW * (CJ.z1 - CJ.z0) / (CJ.x1 - CJ.x0));
  var sDatos = new Uint8Array(SW * SH * 4).fill(255), sTrabajo = new Uint8Array(SW * SH * 4);
  var sTex = guarda(new THREE.DataTexture(sDatos, SW, SH, THREE.RGBAFormat, THREE.UnsignedByteType));
  sTex.minFilter = sTex.magFilter = THREE.LinearFilter; sTex.generateMipmaps = false; sTex.flipY = false; sTex.needsUpdate = true;
  var uSom = { sRelieve: { value: sTex }, scRelieve: { value: new THREE.Vector4(CJ.x0, CJ.z0, CJ.x1, CJ.z1) } };
  var sombra = { tarea: 0, fila: 0, az: 0, alt: 0, lista: false, veces: 0, pend: null };
  function pasoSombra() {
    sombra.tarea = 0;
    if (estado.destruido) return;
    var t0 = performance.now();
    while (sombra.fila < SH && performance.now() - t0 < 9) {
      var j1 = Math.min(SH, sombra.fila + 4);
      U.sombraRelieve(altura, CJ, SW, SH, sombra.az, sombra.alt, sTrabajo, sombra.fila, j1, hMax);
      sombra.fila = j1;
    }
    if (sombra.fila < SH) { sombra.tarea = setTimeout(pasoSombra, 0); return; }
    sDatos.set(sTrabajo); sTex.needsUpdate = true; sombra.lista = true; sombra.veces++;
    if (sombra.pend) { var n = sombra.pend; sombra.pend = null; pideSombra(n[0], n[1]); }
    pedir(true);
  }
  function pideSombra(az, alt) {
    if (sombra.tarea) { sombra.pend = [az, alt]; return; }
    sombra.az = az; sombra.alt = alt; sombra.fila = 0;
    sombra.tarea = setTimeout(pasoSombra, 0);
  }
  // Lambert + la sombra del relieve en la luz direccional (sol o luna); el suelo, además, funde la ortofoto de detalle
  function parchea(mat, cerca) {
    var u = cerca ? { mapCerca: { value: null }, cerCaja: { value: new THREE.Vector4(0, 0, 1, 1) }, cercaListo: { value: 0 } } : null;
    mat.userData.u = u;
    mat.onBeforeCompile = function (sh) {
      Object.assign(sh.uniforms, uSom); if (u) Object.assign(sh.uniforms, u);
      sh.vertexShader = 'varying vec3 vMundo;\n' + sh.vertexShader.replace('#include <begin_vertex>', [
        '#include <begin_vertex>',
        'vec4 mw_ = vec4( transformed, 1.0 );',
        '#ifdef USE_INSTANCING', 'mw_ = instanceMatrix * mw_;', '#endif',
        'vMundo = ( modelMatrix * mw_ ).xyz;'].join('\n'));
      var luces = THREE.ShaderChunk.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );',
        'getDirectionalLightInfo( directionalLight, directLight ); directLight.color *= factorRelieve;');
      var fs = sh.fragmentShader.replace('#include <lights_fragment_begin>',
        'vec2 uvRelieve = clamp( ( vMundo.xz - scRelieve.xy ) / ( scRelieve.zw - scRelieve.xy ), 0.0, 1.0 );\nfloat factorRelieve = texture2D( sRelieve, uvRelieve ).r;\n' + luces);
      if (u) fs = fs.replace('#include <map_fragment>', [
        '#ifdef USE_MAP',
        '  vec4 texelSuelo = texture2D( map, vMapUv );',
        '  vec2 cu = ( vMundo.xz - cerCaja.xy ) / ( cerCaja.zw - cerCaja.xy );',
        '  float wCerca = cercaListo * smoothstep( 0.0, 0.12, min( min( cu.x, 1.0 - cu.x ), min( cu.y, 1.0 - cu.y ) ) );',
        '  vec4 texelCerca = texture2D( mapCerca, clamp( vec2( cu.x, 1.0 - cu.y ), 0.0, 1.0 ) );',
        '  texelSuelo = mix( texelSuelo, texelCerca, wCerca );',
        // la ortofoto trae las sombras del día del vuelo: se aclaran un poco los oscuros (las de ahora las pone el relieve)
        '  texelSuelo.rgb = pow( texelSuelo.rgb, vec3( 0.88 ) );',
        '  diffuseColor *= texelSuelo;',
        '#endif'].join('\n'));
      sh.fragmentShader = 'varying vec3 vMundo;\nuniform sampler2D sRelieve;\nuniform vec4 scRelieve;\n' + (u ? 'uniform sampler2D mapCerca;\nuniform vec4 cerCaja;\nuniform float cercaListo;\n' : '') + fs;
      mat.userData.sh = sh;
    };
    mat.customProgramCacheKey = function () { return cerca ? 'escanda-suelo' : 'escanda-relieve'; };
    return mat;
  }

  /* --- texturas del suelo: la base y, según se acerca la cámara, la de cada bloque de 750 m junto a la Senda --- */
  var ldr = new THREE.TextureLoader(), pendientes = 0, tListo = performance.now() + 8000;
  var cargaTex = function (url, alListo) {
    pendientes++;
    return ldr.load(url, function (t) { if (estado.destruido) { t.dispose(); return; } t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = anis; guarda(t); if (alListo) alListo(t); pendientes--; pedir(true); },
      undefined, function () { pendientes--; console.warn('Lugar: no carga', url); pedir(true); });
  };
  var O = m.orto, cal = hiDef ? 'alta' : 'baja', NBX = O.nbx, NBZ = O.nbz, BW = (CJ.x1 - CJ.x0) / NBX, BH = (CJ.z1 - CJ.z0) / NBZ;
  var cajaV4 = function (o) { return new THREE.Vector4(o.x0, o.z0, o.x1, o.z1); };
  var texBase = null;
  var bloques = O.bloques.map(function (b) {
    var mat = parchea(guarda(new THREE.MeshLambertMaterial({ color: '#5f6a55' })), true);
    return { b: b, mat: mat, cx: (b.x0 + b.x1) / 2, cz: (b.z0 + b.z1) / 2, pedido: false, pos: [], uv: [], nor: [], idx: [], n: 0 };
  });
  cargaTex(BASE + O.base.archivo + VER, function (t) { texBase = t; bloques.forEach(function (B) { if (!B.mat.map) { B.mat.map = t; B.mat.color.set('#ffffff'); B.mat.needsUpdate = true; } }); });
  var enCola = 0, nBloques = 0;
  function pideBloques(x, z) {              // el bloque más cercano (a menos de 2,5 km) que aún no tiene su ortofoto
    if (enCola >= 2) return;
    var mejor = null, dm = 2500;
    bloques.forEach(function (B) { if (B.b.archivos && !B.pedido) { var d = Math.hypot(B.cx - x, B.cz - z); if (d < dm) { dm = d; mejor = B; } } });
    if (!mejor) return;
    mejor.pedido = true; enCola++;
    pendientes++;
    ldr.load(BASE + mejor.b.archivos[cal] + VER, function (t) {
      pendientes--; enCola--; if (estado.destruido) { t.dispose(); return; }
      t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = anis; guarda(t);
      // las UV del suelo van en coordenadas de toda la caja: la textura del bloque se coloca con repeat/offset
      t.repeat.set(NBX, NBZ); t.offset.set(-mejor.b.i, mejor.b.j + 1 - NBZ);
      mejor.mat.map = t; mejor.mat.color.set('#ffffff'); mejor.mat.needsUpdate = true; nBloques++; pedir(true);
    }, undefined, function () { pendientes--; enCola--; pedir(true); });
  }
  // las ortofotos de detalle de las dos casas: se funden en el sombreado del suelo
  var CASAS = m.casas;
  var cercas = ['villanueva', 'proaza'].map(function (k) { return { k: k, o: O[k], cx: CASAS[k].x, cz: CASAS[k].z, tex: null, pedido: false }; });
  function ponCerca(mat, x0, z0, x1, z1) {
    cercas.forEach(function (c) { if (x1 > c.o.x0 && x0 < c.o.x1 && z1 > c.o.z0 && z0 < c.o.z1) { mat.userData.cerca = c; mat.userData.u.cerCaja.value.copy(cajaV4(c.o)); if (c.tex) { mat.userData.u.mapCerca.value = c.tex; mat.userData.u.cercaListo.value = 1; } } });
  }
  function pideCerca(c) {
    if (c.pedido) return; c.pedido = true;
    cargaTex(BASE + c.o.archivos[cal] + VER, function (t) { c.tex = t; bloques.forEach(function (B) { var mt = B.mat; if (mt.userData.cerca === c) { mt.userData.u.mapCerca.value = t; mt.userData.u.cercaListo.value = 1; } }); });
  }

  /* --- el relieve: teselas de 250 m, más finas junto a la Senda (5 m), con faldón entre pasos distintos --- */
  var TES = m.tesela, NTX = Math.round((CJ.x1 - CJ.x0) / TES), NTZ = Math.round((CJ.z1 - CJ.z0) / TES);
  var cinta = m.cinta, pasoTes = new Float32Array(NTX * NTZ);
  var PASOS = hiDef ? [[170, 5], [620, 10], [1400, 25]] : [[300, 10], [1000, 25]], PASO_LEJOS = 50;
  var normalEn = function (x, z, d, out, o) {
    var nx = (altura(x - d, z) - altura(x + d, z)) / (2 * d), nz = (altura(x, z - d) - altura(x, z + d)) / (2 * d), l = 1 / Math.sqrt(nx * nx + nz * nz + 1);
    out[o] = nx * l; out[o + 1] = l; out[o + 2] = nz * l;
  };
  function rejilla(B, x0, z0, n, s, faldon, uvFn) {
    var base = B.n, nv = n + 1, ii, jj, nor = [0, 0, 0];
    for (jj = 0; jj <= n; jj++) for (ii = 0; ii <= n; ii++) {
      var x = x0 + ii * s, z = z0 + jj * s;
      B.pos.push(x, altura(x, z), z); uvFn(B.uv, x, z);
      normalEn(x, z, Math.max(s, 6), nor, 0); B.nor.push(nor[0], nor[1], nor[2]);
    }
    B.n += nv * nv;
    for (jj = 0; jj < n; jj++) for (ii = 0; ii < n; ii++) {
      var a = base + jj * nv + ii, b = a + 1, c = a + nv, d = c + 1;
      B.idx.push(a, c, b, b, c, d);
    }
    var borde = [];
    for (ii = 0; ii <= n; ii++) borde.push(ii);
    for (jj = 1; jj <= n; jj++) borde.push(jj * nv + n);
    for (ii = n - 1; ii >= 0; ii--) borde.push(n * nv + ii);
    for (jj = n - 1; jj > 0; jj--) borde.push(jj * nv);
    var f0 = B.n;
    borde.forEach(function (v) {
      var k = (base + v) * 3, ku = (base + v) * 2;
      B.pos.push(B.pos[k], B.pos[k + 1] - faldon, B.pos[k + 2]); B.uv.push(B.uv[ku], B.uv[ku + 1]); B.nor.push(B.nor[k], B.nor[k + 1], B.nor[k + 2]);
    });
    B.n += borde.length;
    for (var q2 = 0; q2 < borde.length; q2++) {
      var v0 = base + borde[q2], v1 = base + borde[(q2 + 1) % borde.length], w0 = f0 + q2, w1 = f0 + (q2 + 1) % borde.length;
      B.idx.push(v0, w0, v1, v1, w0, w1, v0, v1, w0, v1, w1, w0);
    }
  }
  var uvCaja = function (uv, x, z) { uv.push((x - CJ.x0) / (CJ.x1 - CJ.x0), 1 - (z - CJ.z0) / (CJ.z1 - CJ.z0)); };
  function geoDe(B) {
    var g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(B.pos), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(B.nor), 3));
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(B.uv), 2));
    g.setIndex(B.n > 65535 ? new THREE.Uint32BufferAttribute(B.idx, 1) : new THREE.Uint16BufferAttribute(B.idx, 1));
    g.computeBoundingSphere();
    B.pos = B.uv = B.nor = B.idx = null;
    return guarda(g);
  }
  for (j = 0; j < NTZ; j++) for (i = 0; i < NTX; i++) {
    var tx0 = CJ.x0 + i * TES, tz0 = CJ.z0 + j * TES, tcx = tx0 + TES / 2, tcz = tz0 + TES / 2, dmin = 1e9;
    for (var c4 = 0; c4 < cinta.length; c4 += 3) {
      var ddx = Math.max(Math.abs(cinta[c4][0] - tcx) - TES / 2, 0), ddz = Math.max(Math.abs(cinta[c4][1] - tcz) - TES / 2, 0), dd = Math.hypot(ddx, ddz);
      if (dd < dmin) dmin = dd;
    }
    var s = PASO_LEJOS; for (var pp = 0; pp < PASOS.length; pp++) if (dmin < PASOS[pp][0]) { s = PASOS[pp][1]; break; }
    pasoTes[j * NTX + i] = s;
    var B = bloques[Math.min(NBZ - 1, Math.floor((tcz - CJ.z0) / BH)) * NBX + Math.min(NBX - 1, Math.floor((tcx - CJ.x0) / BW))];
    rejilla(B, tx0, tz0, Math.round(TES / s), s, Math.max(4, s * 0.6), uvCaja);
  }
  var suelo = new THREE.Group(); esc3.add(suelo);
  bloques.forEach(function (B) {
    ponCerca(B.mat, B.b.x0, B.b.z0, B.b.x1, B.b.z1);
    var me = new THREE.Mesh(geoDe(B), B.mat); me.name = 'bloque ' + B.b.i + '-' + B.b.j;
    me.receiveShadow = !!B.mat.userData.cerca;            // solo donde hay casa (el mapa de sombras va junto a ellas)
    suelo.add(me);
  });
  // la altura de la MALLA en un punto (no la del MDT): la cinta de la Senda se apoya en los triángulos que se pintan
  function alturaMalla(x, z) {
    if (x <= CJ.x0 || x >= CJ.x1 || z <= CJ.z0 || z >= CJ.z1) return altura(x, z);
    var s = pasoTes[Math.min(NTZ - 1, Math.floor((z - CJ.z0) / TES)) * NTX + Math.min(NTX - 1, Math.floor((x - CJ.x0) / TES))];
    var gx = Math.floor((x - CJ.x0) / s), gz = Math.floor((z - CJ.z0) / s), xa = CJ.x0 + gx * s, za = CJ.z0 + gz * s, fx = (x - xa) / s, fz = (z - za) / s;
    var hb = altura(xa + s, za), hc = altura(xa, za + s);
    if (fx + fz <= 1) { var ha = altura(xa, za); return ha + (hb - ha) * fx + (hc - ha) * fz; }
    var hd = altura(xa + s, za + s); return hd + (hc - hd) * (1 - fx) + (hb - hd) * (1 - fz);
  }
  // el anillo lejano (MDT25 a 250 m): las sierras del fondo
  var matLejos = parchea(guarda(new THREE.MeshLambertMaterial({ color: '#5c6658', polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 2 })), false);
  cargaTex(BASE + O.lejos.archivo + VER, function (t) { matLejos.map = t; matLejos.color.set('#ffffff'); matLejos.needsUpdate = true; });
  (function () {
    var L = R.lejos, B = { pos: [], uv: [], nor: [], idx: [], n: 0 }, sx = (L.x1 - L.x0) / (L.w - 1), sz = (L.z1 - L.z0) / (L.h - 1), ii, jj;
    for (jj = 0; jj < L.h; jj++) for (ii = 0; ii < L.w; ii++) {
      var x = L.x0 + ii * sx, z = L.z0 + jj * sz;
      B.pos.push(x, L.data[jj * L.w + ii], z); B.uv.push(ii / (L.w - 1), 1 - jj / (L.h - 1));
      var nx = (hL(x - sx, z) - hL(x + sx, z)) / (2 * sx), nz = (hL(x, z - sz) - hL(x, z + sz)) / (2 * sz), l = 1 / Math.sqrt(nx * nx + nz * nz + 1);
      B.nor.push(nx * l, l, nz * l);
    }
    B.n = L.w * L.h;
    var hu = L.hueco;
    for (jj = 0; jj < L.h - 1; jj++) for (ii = 0; ii < L.w - 1; ii++) {
      if (ii >= hu[0] && ii < hu[2] && jj >= hu[1] && jj < hu[3]) continue;
      var a = jj * L.w + ii, b = a + 1, c = a + L.w, d = c + 1;
      B.idx.push(a, c, b, b, c, d);
    }
    var me = new THREE.Mesh(geoDe(B), matLejos); me.name = 'lejos'; esc3.add(me);
  })();

  /* --- cielo: cúpula con el degradado en los vértices (sin shader propio), sol y luna dibujados, estrellas --- */
  var RC = 100000;
  var geoCielo = guarda(new THREE.SphereGeometry(RC, 48, 24)), nC = geoCielo.attributes.position.count;
  geoCielo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(nC * 3), 3));
  var cielo = new THREE.Mesh(geoCielo, guarda(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false })));
  cielo.renderOrder = -10; cielo.frustumCulled = false; esc3.add(cielo);
  var cZ = new THREE.Color(), cH = new THREE.Color(), cL = new THREE.Color('#ffb27a');
  function pintarCielo(c, dir, brillo) {
    cZ.set(c.cz); cH.set(c.ch);
    var P = geoCielo.attributes.position.array, Cc = geoCielo.attributes.color.array;
    for (var k = 0; k < nC; k++) {
      var x = P[k * 3] / RC, y = P[k * 3 + 1] / RC, z = P[k * 3 + 2] / RC;
      var t = y < -0.02 ? 0 : suave(-0.02, 0.5, y), sd = Math.max(0, x * dir.x + y * dir.y + z * dir.z), vel = 1 - suave(0, 0.5, Math.abs(y));
      var g = brillo * (Math.pow(sd, 5) * 0.45 + Math.pow(sd, 40) * 0.4) * vel;
      Cc[k * 3] = lerp(cH.r, cZ.r, t) + cL.r * g; Cc[k * 3 + 1] = lerp(cH.g, cZ.g, t) + cL.g * g; Cc[k * 3 + 2] = lerp(cH.b, cZ.b, t) + cL.b * g;
    }
    geoCielo.attributes.color.needsUpdate = true;
  }
  esc3.fog = new THREE.FogExp2('#d9e2e9', 1 / 14000);
  function azar(semilla) { var s0 = semilla >>> 0 || 1; return function () { s0 = (s0 * 16807) % 2147483647; return s0 / 2147483647; }; }
  var rnd = azar(23), nE = hiDef ? 1000 : 500, ePos = new Float32Array(nE * 3);
  for (i = 0; i < nE; i++) {
    var a0 = rnd() * Math.PI * 2, hh0 = Math.asin(0.02 + rnd() * 0.97);
    ePos[i * 3] = Math.cos(hh0) * Math.sin(a0) * 90000; ePos[i * 3 + 1] = Math.sin(hh0) * 90000; ePos[i * 3 + 2] = -Math.cos(hh0) * Math.cos(a0) * 90000;
  }
  var eGeo = guarda(new THREE.BufferGeometry()); eGeo.setAttribute('position', new THREE.BufferAttribute(ePos, 3));
  var estrellas = new THREE.Points(eGeo, guarda(new THREE.PointsMaterial({ color: '#f3eee4', size: movil ? 1.4 : 1.7, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false })));
  estrellas.frustumCulled = false; estrellas.visible = false; esc3.add(estrellas);
  function lienzo(lado, pintar, alto) { var c = document.createElement('canvas'); c.width = lado; c.height = alto || lado; pintar(c.getContext('2d'), lado, alto || lado); return c; }
  var texDe = function (lado, f) { var c = lienzo(lado, f), t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return guarda(t); };
  var solS = new THREE.Sprite(guarda(new THREE.SpriteMaterial({ map: texDe(128, function (g, l) { var r = g.createRadialGradient(l / 2, l / 2, 0, l / 2, l / 2, l / 2); r.addColorStop(0, 'rgba(255,248,226,1)'); r.addColorStop(0.13, 'rgba(255,236,190,1)'); r.addColorStop(0.3, 'rgba(255,205,150,.35)'); r.addColorStop(1, 'rgba(255,205,150,0)'); g.fillStyle = r; g.fillRect(0, 0, l, l); }), fog: false, depthWrite: false, transparent: true, toneMapped: false })));
  solS.scale.set(8000, 8000, 1); esc3.add(solS);
  var lunaCv = document.createElement('canvas'); lunaCv.width = lunaCv.height = 128;
  var lunaTex = guarda(new THREE.CanvasTexture(lunaCv)); lunaTex.colorSpace = THREE.SRGBColorSpace;
  var lunaS = new THREE.Sprite(guarda(new THREE.SpriteMaterial({ map: lunaTex, fog: false, depthWrite: false, transparent: true, toneMapped: false })));
  lunaS.scale.set(3000, 3000, 1); lunaS.visible = false; esc3.add(lunaS);
  var faseLuna = -1;
  function pintarLuna(fase) {
    var g = lunaCv.getContext('2d'), Ld = 128, r = Ld * 0.36, c = Ld / 2;
    g.clearRect(0, 0, Ld, Ld); g.save(); g.translate(c, c);
    g.fillStyle = 'rgba(40,50,70,.5)'; g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.fill();
    var crec = fase < 0.5, p = crec ? fase : 1 - fase; if (!crec) g.scale(-1, 1);
    var kk = Math.cos(2 * Math.PI * p);
    g.shadowColor = 'rgba(242,236,227,.55)'; g.shadowBlur = Ld * 0.1; g.fillStyle = '#f1ebdc';
    g.beginPath(); g.arc(0, 0, r, -Math.PI / 2, Math.PI / 2, false);
    g.ellipse(0, 0, Math.max(0.01, Math.abs(kk)) * r, r, 0, Math.PI / 2, kk >= 0 ? -Math.PI / 2 : 3 * Math.PI / 2, kk >= 0);
    g.fill(); g.restore(); lunaTex.needsUpdate = true;
  }

  /* --- luces: el mapa de sombras va en la casa que tiene cerca la cámara (±45 m) --- */
  var luzSol = new THREE.DirectionalLight('#ffffff', 2.6);
  luzSol.castShadow = true;
  var SM = hiDef ? 2048 : 1024;
  luzSol.shadow.mapSize.set(SM, SM);
  Object.assign(luzSol.shadow.camera, { left: -45, right: 45, top: 45, bottom: -45, near: 1, far: 900 });
  luzSol.shadow.camera.updateProjectionMatrix();
  luzSol.shadow.bias = -0.0005; luzSol.shadow.normalBias = 0.05;
  var luzLuna = new THREE.DirectionalLight('#a8bce0', 0);
  var hemi = new THREE.HemisphereLight('#dfe8f0', '#5d5444', 1.6);
  esc3.add(luzSol, luzSol.target, luzLuna, luzLuna.target, hemi);
  var centroSombra = new THREE.Vector3(CASAS.villanueva.x, CASAS.villanueva.sueloDelante + 4, CASAS.villanueva.z), casaSombra = 'villanueva';

  /* --- texturas dibujadas de las fachadas (ligeras) --- */
  function ruidoPlano(g, L, H2, r, k) {
    var im = g.getImageData(0, 0, L, H2), d = im.data;
    for (var n = 0; n < d.length; n += 4) { var v = (r() - 0.5) * k; d[n] += v; d[n + 1] += v; d[n + 2] += v; }
    g.putImageData(im, 0, 0);
  }
  // mampostería caliza de su planta baja: piedras irregulares ocres y gris claro (fotos «villanueva» y «laescanda03»)
  function texPiedra(semilla) {
    return lienzo(512, function (g, L) {
      var r = azar(semilla);
      g.fillStyle = '#8e8270'; g.fillRect(0, 0, L, L);
      var y = 0;
      while (y < L) {
        var hh = 16 + r() * 20, x = -r() * 50;
        while (x < L + 50) {
          var ww = 30 + r() * 64, qq = r();
          var base = qq < 0.4 ? '#c9b48c' : qq < 0.7 ? '#a9a296' : qq < 0.88 ? '#d8c7a2' : '#8f8678';
          g.fillStyle = mezcla(base, r() < 0.5 ? '#5d564c' : '#efe5cf', r() * 0.25);
          g.beginPath();
          g.moveTo(x + 2, y + 2 + (r() - 0.5) * 4); g.lineTo(x + ww - 2, y + 2 + (r() - 0.5) * 4); g.lineTo(x + ww - 2 + (r() - 0.5) * 5, y + hh - 2); g.lineTo(x + 2 + (r() - 0.5) * 5, y + hh - 2);
          g.closePath(); g.fill();
          g.fillStyle = 'rgba(0,0,0,.13)'; g.fillRect(x + 2, y + hh - 4, ww - 4, 2.5);
          x += ww;
        }
        y += hh;
      }
      ruidoPlano(g, L, L, r, 14);
    });
  }
  function texRevoco(base, semilla) {
    return lienzo(256, function (g, L) {
      var r = azar(semilla); g.fillStyle = base; g.fillRect(0, 0, L, L);
      ruidoPlano(g, L, L, r, 8);
      for (var k = 0; k < 22; k++) { g.fillStyle = 'rgba(70,55,35,' + (r() * 0.03).toFixed(3) + ')'; g.fillRect(r() * L, r() * L, 10 + r() * 40, 2 + r() * 30); }
    });
  }
  function texTablas(base, semilla) {       // el forro de madera de la torre de Villanueva: tablas horizontales con veta
    return lienzo(256, function (g, L) {
      var r = azar(semilla); g.fillStyle = base; g.fillRect(0, 0, L, L);
      for (var y = 0; y < L; y += 16) {
        g.fillStyle = mezcla(base, r() < 0.5 ? '#3a1a0a' : '#c47a45', r() * 0.2); g.fillRect(0, y, L, 15);
        g.fillStyle = 'rgba(25,10,4,.5)'; g.fillRect(0, y + 15, L, 1.3);
      }
      for (var k = 0; k < 140; k++) { g.fillStyle = 'rgba(' + (r() < 0.5 ? '50,22,8' : '200,120,70') + ',' + (0.05 + r() * 0.08).toFixed(2) + ')'; g.fillRect(r() * L, r() * L, 20 + r() * 80, 1 + r() * 1.5); }
    });
  }
  function texTeja(base, semilla) {         // teja curva en hileras
    return lienzo(256, function (g, L) {
      var r = azar(semilla); g.fillStyle = mezcla(base, '#000000', 0.25); g.fillRect(0, 0, L, L);
      for (var x = 0; x < L; x += 16) for (var y = 0; y < L; y += 22) {
        var gr = g.createLinearGradient(x, 0, x + 15, 0);
        var c = mezcla(base, r() < 0.5 ? '#3d1c10' : '#d48a62', r() * 0.3);
        gr.addColorStop(0, mezcla(c, '#000000', 0.3)); gr.addColorStop(0.5, c); gr.addColorStop(1, mezcla(c, '#000000', 0.35));
        g.fillStyle = gr; g.fillRect(x + 0.5, y, 15, 21);
        g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(x + 0.5, y + 19, 15, 2);
      }
      ruidoPlano(g, L, L, r, 10);
    });
  }
  function texLosa(semilla) {               // el suelo de lajas de la terraza
    return lienzo(256, function (g, L) {
      var r = azar(semilla); g.fillStyle = '#4b4f4f'; g.fillRect(0, 0, L, L);
      for (var k = 0; k < 70; k++) { g.fillStyle = mezcla('#6c706c', r() < 0.5 ? '#3f4442' : '#8a8a7c', r() * 0.6); var x = r() * L, y = r() * L, w = 20 + r() * 40; g.beginPath(); g.moveTo(x, y); g.lineTo(x + w, y + r() * 8); g.lineTo(x + w - r() * 8, y + w * 0.8); g.lineTo(x - r() * 6, y + w * 0.7); g.closePath(); g.fill(); }
      ruidoPlano(g, L, L, r, 12);
    });
  }
  function texTejado(semilla) {             // hileras neutras: el color de cada tejado vecino lo pone la ortofoto
    return lienzo(128, function (g, L) {
      var r = azar(semilla); g.fillStyle = '#e4e2de'; g.fillRect(0, 0, L, L);
      for (var k = 0; k < 8; k++) { g.fillStyle = 'rgba(0,0,0,.16)'; g.fillRect(0, (k + 1) * L / 8 - 2, L, 2); }
      ruidoPlano(g, L, L, r, 20);
    });
  }

  /* --- materiales y piezas --- */
  var texRep = function (c) { var t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = anis; return guarda(t); };
  var lam = function (o) { return parchea(guarda(new THREE.MeshLambertMaterial(o)), false); };
  var MAT = {
    piedra: lam({ map: texRep(texPiedra(7)) }), rosa: lam({ map: texRep(texRevoco('#e2b3a5', 11)) }), madera: lam({ map: texRep(texTablas('#8f4524', 9)) }),
    amarillo: lam({ map: texRep(texRevoco('#ebc64a', 5)) }), verde: lam({ color: '#5b8549' }), oscuro: lam({ color: '#25282b' }), marco: lam({ color: '#6b3418' }),
    tejaV: lam({ map: texRep(texTeja('#8c4a34', 3)), side: THREE.DoubleSide }), tejaP: lam({ map: texRep(texTeja('#a6553a', 4)), side: THREE.DoubleSide }),
    cristal: lam({ color: '#2b3238' }), visillo: lam({ color: '#e6e1d6' }), blanco: lam({ color: '#efeee9' }), hierro: lam({ color: '#2c2a29' }),
    losa: lam({ map: texRep(texLosa(6)) }), ladrillo: lam({ color: '#9a5a3c' }), granito: lam({ color: '#cfcbc1' }), tronco: lam({ color: '#8d8a73' }), copa: lam({ color: '#4d6a34' }),
    claro: lam({ map: texRep(texRevoco('#ddd6ca', 13)) }), tejado: lam({ map: texRep(texTejado(4)), vertexColors: true, side: THREE.DoubleSide }), oro: lam({ color: COL_TRAZO }),
  };
  function cajaGeo(w, h, d, tesela) {           // caja con la textura a escala real (tesela de 2,4 m), por cara
    var g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv, T = tesela || 2.4;
    var dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
    for (var f = 0; f < 6; f++) for (var v = 0; v < 4; v++) { var ix = f * 4 + v; uv.setXY(ix, uv.getX(ix) * dims[f][0] / T, uv.getY(ix) * dims[f][1] / T); }
    return g;
  }
  // triángulos sueltos → geometría con normales hacia arriba (para tejados)
  function trisGeo(tris, T) {
    var pos = [], uv = [];
    tris.forEach(function (t) {
      var a = t[0], b = t[1], c = t[2];
      var ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
      if (uz * vx - ux * vz < 0) { var tmp = b; b = c; c = tmp; }          // normal.y = uz·vx − ux·vz > 0
      [a, b, c].forEach(function (p) { pos.push(p[0], p[1], p[2]); uv.push(p[0] / (T || 2), p[2] / (T || 2)); });
      void uy; void vy;
    });
    var g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.computeVertexNormals();
    return g;
  }
  // tejado a cuatro aguas sobre un rectángulo w × d (centrado): pasa por el borde del muro (y = 0) y vuela `vuelo`
  function cuatroAguasGeo(w, d, pend, vuelo) {
    var a = w / 2 + vuelo, b = d / 2 + vuelo, ye = -vuelo * pend, cor = Math.min(w, d) / 2 * pend;
    if (a >= b) {
      var rl = a - b;
      return trisGeo([[[-a, ye, -b], [a, ye, -b], [rl, cor, 0]], [[-a, ye, -b], [rl, cor, 0], [-rl, cor, 0]], [[a, ye, b], [-a, ye, b], [-rl, cor, 0]], [[a, ye, b], [-rl, cor, 0], [rl, cor, 0]],
        [[-a, ye, b], [-a, ye, -b], [-rl, cor, 0]], [[a, ye, -b], [a, ye, b], [rl, cor, 0]]]);
    }
    var rz = b - a;
    return trisGeo([[[-a, ye, -b], [-a, ye, b], [0, cor, rz]], [[-a, ye, -b], [0, cor, rz], [0, cor, -rz]], [[a, ye, b], [a, ye, -b], [0, cor, -rz]], [[a, ye, b], [0, cor, -rz], [0, cor, rz]],
      [[a, ye, -b], [-a, ye, -b], [0, cor, -rz]], [[-a, ye, b], [a, ye, b], [0, cor, rz]]]);
  }
  // a dos aguas (cumbrera a lo largo de x) para los vecinos
  function tejadoGeo(lu, lv, pend, vuelo, vueloH) {
    var hu = lu / 2 + vueloH, hv = lv / 2 + vuelo, alto = lv / 2 * pend, ye = -vuelo * pend;
    return trisGeo([[[-hu, ye, -hv], [hu, ye, -hv], [hu, alto, 0]], [[-hu, ye, -hv], [hu, alto, 0], [-hu, alto, 0]], [[-hu, ye, hv], [-hu, alto, 0], [hu, alto, 0]], [[-hu, ye, hv], [hu, alto, 0], [hu, ye, hv]]]);
  }
  function hastialGeo(lv, alto) {              // el triángulo de un hastial (en el plano x = 0, mirando a +x)
    var g = new THREE.BufferGeometry(), hv = lv / 2;
    g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, hv, 0, 0, -hv, 0, alto, 0], 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute([hv / 2.4, 0, -hv / 2.4, 0, 0, alto / 2.4], 2));
    g.computeVertexNormals();
    return g;
  }
  function muroGeo(anillo, y0, y1) {           // muros sobre una planta (anillo de [x, z]); las caras miran hacia fuera
    var pos = [], uv = [], u = 0, n = anillo.length, ar = 0, k;
    for (k = 0; k < n; k++) { var p0 = anillo[k], p1 = anillo[(k + 1) % n]; ar += p0[0] * p1[1] - p1[0] * p0[1]; }
    var sg = ar > 0 ? 1 : -1;
    for (k = 0; k < n; k++) {
      var a = anillo[k], b = anillo[(k + 1) % n], lg = Math.hypot(b[0] - a[0], b[1] - a[1]);
      var qd = [[a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]]];
      var o = sg > 0 ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3], uvs = [[u, y0], [u + lg, y0], [u + lg, y1], [u, y1]];
      o.forEach(function (id) { pos.push(qd[id][0], qd[id][1], qd[id][2]); uv.push(uvs[id][0] / 2.4, uvs[id][1] / 2.4); });
      u += lg;
    }
    var g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.computeVertexNormals();
    return g;
  }
  // lotes: las piezas de un mismo material se unen en una sola malla (pocas llamadas de dibujo)
  var mPieza = new THREE.Matrix4(), qPieza = new THREE.Quaternion(), ePieza = new THREE.Euler(), vPieza = new THREE.Vector3(), uno = new THREE.Vector3(1, 1, 1);
  function coloca(g, x, y, z, ry) { ePieza.set(0, ry || 0, 0); qPieza.setFromEuler(ePieza); mPieza.compose(vPieza.set(x, y, z), qPieza, uno); g.applyMatrix4(mPieza); return g; }
  function junta(lista, conColor) {
    var n = 0; lista.forEach(function (x) { n += x.g.attributes.position.count; });
    var Pp = new Float32Array(n * 3), N = new Float32Array(n * 3), Uv = new Float32Array(n * 2), Cc = conColor ? new Float32Array(n * 3) : null, o = 0;
    lista.forEach(function (x) {
      var g = x.g, c = g.attributes.position.count;
      Pp.set(g.attributes.position.array, o * 3); N.set(g.attributes.normal.array, o * 3); Uv.set(g.attributes.uv.array, o * 2);
      if (Cc) for (var k = 0; k < c; k++) { Cc[(o + k) * 3] = x.c ? x.c.r : 1; Cc[(o + k) * 3 + 1] = x.c ? x.c.g : 1; Cc[(o + k) * 3 + 2] = x.c ? x.c.b : 1; }
      o += c; g.dispose();
    });
    var r = new THREE.BufferGeometry();
    r.setAttribute('position', new THREE.BufferAttribute(Pp, 3)); r.setAttribute('normal', new THREE.BufferAttribute(N, 3)); r.setAttribute('uv', new THREE.BufferAttribute(Uv, 2));
    if (Cc) r.setAttribute('color', new THREE.BufferAttribute(Cc, 3));
    r.computeBoundingSphere();
    return guarda(r);
  }
  function Lote() { this.l = {}; this.n = 0; }
  Lote.prototype.pon = function (mat, g, x, y, z, ry, color) { if (g.index) { var g2 = g.toNonIndexed(); g.dispose(); g = g2; } coloca(g, x, y, z, ry); (this.l[mat] = this.l[mat] || []).push({ g: g, c: color }); this.n++; return this; };
  Lote.prototype.caja = function (mat, w, h, d, x, y, z, ry) { return this.pon(mat, cajaGeo(w, h, d), x, y, z, ry); };
  Lote.prototype.mallas = function (grupo, sombra) {
    var l = this.l;
    Object.keys(l).forEach(function (k) { var me = new THREE.Mesh(junta(l[k], k === 'tejado'), MAT[k]); me.name = k; me.castShadow = !!sombra; me.receiveShadow = !!sombra; grupo.add(me); });
  };
  /* Cada casa en su marco: x a lo ancho de la fachada de la foto, z hacia dentro, y desde el suelo de delante. La
     fachada de la foto mira a −z. En cada cara, «u» va hacia la derecha según se la mira desde fuera. */
  var RY = { '-z': Math.PI, '+z': 0, '+x': Math.PI / 2, '-x': -Math.PI / 2 };
  function Fachadas(L, W, D) { this.L = L; this.W = W; this.D = D; }
  Fachadas.prototype.pieza = function (mat, cara, u, y, fuera, w, h, t) {
    var ry = RY[cara], nx = Math.sin(ry), nz = Math.cos(ry), tx = Math.cos(ry), tz = -Math.sin(ry), mitad = cara.charAt(1) === 'z' ? this.D / 2 : this.W / 2;
    var o = mitad + fuera + t / 2;
    this.L.caja(mat, w, h, t, nx * o + tx * u, y, nz * o + tz * u, ry);
    return this;
  };
  // una ventana de madera con visillo: marco, cristal claro y montantes; `hojas` columnas y `filas` filas de cuarterones
  Fachadas.prototype.ventana = function (cara, u, y, w, h, marco, hojas, filas, fuera) {
    var f = fuera || 0;
    this.pieza(marco, cara, u, y, f, w + 0.14, h + 0.14, 0.08);
    this.pieza('visillo', cara, u, y, f + 0.02, w - 0.04, h - 0.04, 0.08);
    for (var k = 1; k < hojas; k++) this.pieza(marco, cara, u - w / 2 + k * w / hojas, y, f + 0.05, 0.06, h, 0.06);
    for (var r = 1; r < filas; r++) this.pieza(marco, cara, u, y - h / 2 + r * h / filas, f + 0.05, w, 0.05, 0.06);
    return this;
  };

  /* --- la casa de Villanueva (Catastro D00108700TN59F): planta baja de mampostería con soportal, dos plantas de
         revoco rosa y, en la cara del suroeste, la caja forrada de tablas de madera rojiza sobre el soportal;
         tejado a cuatro aguas con canecillos. Planta y orientación del Catastro; alturas y huecos, a ojo de sus fotos
         («laescanda02», «villanueva», «trasgu03»). --- */
  var casasG = {}, luzV = new THREE.Group(), puntosLuz = [];
  var matLuz = guarda(new THREE.MeshBasicMaterial({ color: '#ffc883', toneMapped: false, transparent: true, opacity: 0 }));
  var haloTex = texDe(64, function (g, l) { var r = g.createRadialGradient(l / 2, l / 2, 0, l / 2, l / 2, l / 2); r.addColorStop(0, 'rgba(255,196,120,.85)'); r.addColorStop(0.3, 'rgba(255,190,110,.25)'); r.addColorStop(1, 'rgba(255,190,110,0)'); g.fillStyle = r; g.fillRect(0, 0, l, l); });
  var matHalo = guarda(new THREE.SpriteMaterial({ map: haloTex, transparent: true, depthWrite: false, opacity: 0, toneMapped: false, fog: false }));
  function luzEn(grupo, F, cara, u, y, w, h) {       // una ventana que se enciende de noche, con su halo dibujado
    var ry = RY[cara], nx = Math.sin(ry), nz = Math.cos(ry), tx = Math.cos(ry), tz = -Math.sin(ry), mitad = cara.charAt(1) === 'z' ? F.D / 2 : F.W / 2;
    var pl = new THREE.Mesh(guarda(new THREE.PlaneGeometry(w, h)), matLuz); pl.position.set(nx * (mitad + 0.12) + tx * u, y, nz * (mitad + 0.12) + tz * u); pl.rotation.y = ry; grupo.add(pl);
    var hs = new THREE.Sprite(matHalo); hs.scale.set(w * 2.6, h * 2.2, 1); hs.position.set(nx * (mitad + 0.5) + tx * u, y, nz * (mitad + 0.5) + tz * u); grupo.add(hs);
    puntosLuz.push(pl, hs);
  }
  var piezasCasas = 0;
  (function villanueva() {
    var C = CASAS.villanueva, W = C.ancho, D = C.fondo, PB = 3.0, P1 = 5.8, P2 = 8.6;
    var g = new THREE.Group(); g.position.set(C.x, C.sueloDelante, C.z); g.rotation.y = C.ry; esc3.add(g); casasG.villanueva = g;
    var L = new Lote(), F = new Fachadas(L, W, D), FONDO = 2.4, k;
    // planta baja: el cuerpo de piedra detrás del soportal, el bloque macizo de la derecha y los pilares de delante
    L.caja('piedra', W, PB + 3, D - FONDO, 0, (PB - 3) / 2, FONDO / 2);
    L.caja('piedra', 3.0, PB + 3, FONDO, -(W / 2 - 1.5), (PB - 3) / 2, -D / 2 + FONDO / 2);          // derecha (u > 0 es −x)
    L.caja('piedra', 0.95, PB + 3, 0.95, W / 2 - 0.48, (PB - 3) / 2, -D / 2 + 0.48);                 // pilar de la esquina
    L.caja('piedra', 0.65, PB + 3, 0.7, 1.3, (PB - 3) / 2, -D / 2 + 0.35);                          // pilar del medio
    // la puerta del portal, en el fondo del soportal, con su recerco de sillería; el banco de madera a la izquierda
    F.pieza('granito', '-z', 0.15, 1.15, -FONDO, 1.5, 2.3, 0.06).pieza('marco', '-z', 0.15, 1.05, -FONDO + 0.04, 1.05, 2.1, 0.06);
    F.pieza('marco', '-z', -2.7, 0.45, -FONDO + 0.3, 2.0, 0.08, 0.45).pieza('marco', '-z', -2.7, 0.75, -FONDO + 0.05, 2.0, 0.6, 0.06);
    L.caja('marco', W - 0.1, 0.14, FONDO, 0, PB - 0.07, -D / 2 + FONDO / 2);                       // el techo del soportal
    // dos plantas de revoco rosa y la caja de madera de la cara del suroeste
    L.caja('rosa', W, P2 - PB, D, 0, (PB + P2) / 2, 0);
    F.pieza('madera', '-z', 0, (PB + P2) / 2 + 0.02, 0, W + 0.12, P2 - PB + 0.04, 0.16);
    F.pieza('madera', '+x', D / 2 - 0.08, (PB + P2) / 2 + 0.02, 0, 0.16, P2 - PB + 0.04, 0.16).pieza('madera', '-x', -D / 2 + 0.08, (PB + P2) / 2 + 0.02, 0, 0.16, P2 - PB + 0.04, 0.16);
    // ventanas de la caja de madera (dos plantas): doble, sencilla, sencilla, doble
    [[-2.75, 2.45, 4], [-0.55, 0.78, 2], [0.68, 0.78, 2], [2.8, 2.45, 4]].forEach(function (v) {
      [PB + 1.45, P1 + 1.45].forEach(function (y) { F.ventana('-z', v[0], y, v[1], 1.38, 'marco', v[2], 3, 0.16); });
    });
    // el sureste (u > 0 hacia el noreste): ventanas con balcón de forja en las dos plantas y ventanas en la piedra
    [-3.6, 0.2, 4.0].forEach(function (u) {
      [PB + 1.3, P1 + 1.3].forEach(function (y) {
        F.ventana('-x', u, y, 0.9, 1.9, 'marco', 2, 3);
        F.pieza('hierro', '-x', u, y - 0.55, 0.3, 1.15, 0.85, 0.04).pieza('hierro', '-x', u, y - 0.98, 0.15, 1.2, 0.08, 0.38);
      });
      F.ventana('-x', u, 1.5, 0.8, 1.0, 'marco', 2, 2);
    });
    // el noroeste: dos ventanas pequeñas hacia la caja de madera y la chimenea de ladrillo en el otro extremo
    [PB + 1.4, P1 + 1.4].forEach(function (y) { F.ventana('+x', 4.0, y, 0.7, 1.2, 'marco', 1, 3); F.pieza('marco', '+x', 4.0, y + 0.8, 0.02, 1.1, 0.12, 0.1); });
    L.caja('ladrillo', 0.9, 3.4, 0.8, W / 2 - 0.55, P2 + 1.0, D / 2 - 1.4).caja('marco', 1.1, 0.12, 1.0, W / 2 - 0.55, P2 + 2.75, D / 2 - 1.4);
    // el noreste: tres ventanas por planta
    [-2.8, 0, 2.8].forEach(function (u) { [PB + 1.4, P1 + 1.4].forEach(function (y) { F.ventana('+z', u, y, 0.85, 1.3, 'marco', 2, 3); }); });
    // tejado a cuatro aguas, alero oscuro con canecillos
    L.pon('tejaV', cuatroAguasGeo(W, D, 0.42, 0.85), 0, P2 + 0.12, 0);
    ['-z', '+z', '+x', '-x'].forEach(function (cara) {
      var largo = cara.charAt(1) === 'z' ? W : D;
      F.pieza('marco', cara, 0, P2 - 0.1, 0.62, largo + 1.6, 0.2, 0.1);
      for (var u = -largo / 2 + 0.25; u < largo / 2; u += 0.62) F.pieza('marco', cara, u, P2 - 0.02, 0, 0.12, 0.16, 0.72);
    });
    // la terraza de lajas con mesas de piedra delante del soportal y el plátano de sombra a su izquierda
    L.pon('losa', (function () { var gg = new THREE.PlaneGeometry(14, 9); gg.rotateX(-Math.PI / 2); var uv = gg.attributes.uv; for (var n = 0; n < uv.count; n++) uv.setXY(n, uv.getX(n) * 4, uv.getY(n) * 2.6); return gg; })(), 0.5, 0.04, -D / 2 - 4.5);
    [[-1.2, -D / 2 - 3.2], [1.6, -D / 2 - 4.6], [-3.4, -D / 2 - 6.4], [0.6, -D / 2 - 7.3]].forEach(function (p) {
      L.pon('granito', new THREE.CylinderGeometry(0.22, 0.28, 0.7, 8), p[0], 0.35, p[1]).pon('granito', new THREE.CylinderGeometry(0.62, 0.6, 0.09, 14), p[0], 0.74, p[1]);
      for (k = 0; k < 3; k++) { var an = k * 2.1 + 0.4; L.pon('granito', new THREE.CylinderGeometry(0.2, 0.22, 0.45, 8), p[0] + Math.cos(an) * 1.0, 0.22, p[1] + Math.sin(an) * 1.0); }
    });
    [[W / 2 + 1.6, -D / 2 - 4.8, 1], [W / 2 + 6.5, -D / 2 - 10.5, 0.85]].forEach(function (t) {
      L.pon('tronco', new THREE.CylinderGeometry(0.32 * t[2], 0.42 * t[2], 6.5 * t[2], 9), t[0], 3.2 * t[2], t[1]);
      var copa = new THREE.IcosahedronGeometry(4.6 * t[2], 1); copa.scale(1, 0.8, 1);
      L.pon('copa', copa, t[0], 8.6 * t[2], t[1]);
    });
    L.mallas(g, true); piezasCasas += L.n;
    // de noche: las ventanas de la caja de madera
    [-2.75, 2.8].forEach(function (u) { luzEn(luzV, F, '-z', u, PB + 1.45, 2.3, 1.25); });
    luzEn(luzV, F, '-z', 0.68, P1 + 1.45, 0.7, 1.25);
    luzEn(luzV, F, '-x', 0.2, PB + 1.3, 0.8, 1.8);
    g.add(luzV);
  })();

  /* --- la casa de Proaza (Catastro 2231802QH4923S): casona amarilla de dos plantas que mira a la calle (sureste),
         con zócalo de piedra, soportal de pilares, verdes en recercos e impostas, la galería oscura grande de la planta
         primera y, a la derecha, el muro de piedra del jardín con su cancela y las sombrillas. Tejado de teja a cuatro
         aguas. A ojo de su foto «laescanda03» y de la ortofoto. --- */
  var luzP = new THREE.Group();
  (function proaza() {
    var C = CASAS.proaza, W = C.ancho, D = C.fondo, PB = 3.0, P1 = 6.0, ENT = 0.7;
    var g = new THREE.Group(); g.position.set(C.x, C.sueloDelante, C.z); g.rotation.y = C.ry; esc3.add(g); casasG.proaza = g;
    var L = new Lote(), F = new Fachadas(L, W, D);
    // planta baja metida 0,7 m (el soportal) con zócalo de piedra; pilares amarillos en la línea de fachada
    L.caja('amarillo', W, PB + 3, D - ENT, 0, (PB - 3) / 2, ENT / 2);
    F.pieza('piedra', '-z', 0, -0.6, -ENT, W, 2.8, 0.06);
    [-5.5, -2.9, -0.3, 2.3, 5.5].forEach(function (u) {
      F.pieza('amarillo', '-z', u, (PB - 0.6) / 2 + 0.6, -0.6, 0.6, PB - 0.6, 0.6).pieza('piedra', '-z', u, -0.45, -0.62, 0.66, 2.1, 0.64);
    });
    [-4.2, -1.6, 1.0, 4.0].forEach(function (u) {                  // rejas de los bajos
      F.pieza('hierro', '-z', u, 1.45, -ENT + 0.02, 1.7, 2.3, 0.05);
      for (var k = -3; k <= 3; k++) F.pieza('cristal', '-z', u + k * 0.22, 1.45, -ENT + 0.06, 0.08, 2.1, 0.03);
    });
    L.caja('amarillo', W, P1 - PB, D, 0, (PB + P1) / 2, 0);
    F.pieza('verde', '-z', 0, PB, 0.02, W + 0.1, 0.24, 0.12);                                       // la imposta verde
    F.pieza('verde', '-z', W / 2 - 0.35, (PB + P1) / 2, 0.02, 0.7, P1 - PB, 0.1).pieza('verde', '-z', 1.55, (PB + P1) / 2, 0.02, 0.62, P1 - PB, 0.1);
    F.pieza('verde', '-x', -D / 2 + 0.35, (PB + P1) / 2, 0.02, 0.7, P1 - PB, 0.1);
    // la galería grande: caja oscura en voladizo con cuarterones blancos (frente y costados)
    var gu = -1.8, gw = 2.8, gy = PB + 1.45, gh = 2.5, gv = 0.62;
    F.pieza('oscuro', '-z', gu, gy - 0.1, 0, gw + 0.2, gh + 0.5, gv);
    for (var c = 0; c < 4; c++) {
      F.pieza('visillo', '-z', gu - gw / 2 + (c + 0.5) * gw / 4, gy + 0.45, gv, gw / 4 - 0.18, 1.2, 0.05);
      F.pieza('visillo', '-z', gu - gw / 2 + (c + 0.5) * gw / 4, gy - 0.72, gv, gw / 4 - 0.18, 0.62, 0.05);
    }
    // la ventana con balcón a la izquierda de la galería y la de la esquina, con recerco verde
    F.pieza('verde', '-z', -4.4, PB + 1.5, 0.01, 1.35, 2.15, 0.06).ventana('-z', -4.4, PB + 1.5, 0.95, 1.85, 'oscuro', 2, 3, 0.04);
    F.pieza('hierro', '-z', -4.4, PB + 0.95, 0.25, 1.2, 0.8, 0.04);
    F.pieza('verde', '-z', 4.45, PB + 1.5, 0.01, 0.95, 2.15, 0.06).ventana('-z', 4.45, PB + 1.5, 0.6, 1.85, 'marco', 1, 3, 0.04);
    [-3.5, 0.5, 4.0].forEach(function (u) { F.ventana('-x', u, PB + 1.5, 0.8, 1.3, 'oscuro', 2, 2); F.ventana('+x', u, PB + 1.5, 0.8, 1.3, 'oscuro', 2, 2); });
    [-3.2, 0, 3.2].forEach(function (u) { F.ventana('+z', u, PB + 1.5, 0.8, 1.3, 'oscuro', 2, 2); });
    // tejado de teja a cuatro aguas con el canalón blanco
    L.pon('tejaP', cuatroAguasGeo(W, D, 0.48, 0.75), 0, P1 + 0.1, 0);
    ['-z', '+x', '-x', '+z'].forEach(function (cara) { var largo = cara.charAt(1) === 'z' ? W : D; F.pieza('blanco', cara, 0, P1 - 0.18, 0.72, largo + 1.5, 0.14, 0.12); F.pieza('oscuro', cara, 0, P1 - 0.05, 0, largo + 1.4, 0.16, 0.74); });
    // el jardín (a la derecha, hacia el noreste): muro de piedra a la calle con la cancela y el letrero, el jardín
    // alto detrás con su barandilla blanca y las sombrillas
    var J = 9.5, jx0 = -W / 2, jx1 = -W / 2 - J, jy = 1.5;
    L.caja('piedra', J, 1.9 + 2.5, 0.55, (jx0 + jx1) / 2, (1.9 - 2.5) / 2, -D / 2 + 0.27);
    L.caja('hierro', 1.15, 2.1, 0.06, jx0 - 0.95, 1.05, -D / 2 + 0.2);
    L.caja('oscuro', 1.5, 0.16, 0.08, jx0 - 0.95, 2.25, -D / 2 + 0.2);
    L.caja('piedra', J, jy + 2.5, D - 0.55, (jx0 + jx1) / 2, (jy - 2.5) / 2, 0.27).caja('copa', J - 0.1, 0.06, D - 0.6, (jx0 + jx1) / 2, jy + 0.03, 0.27);
    for (var b = 0; b < 26; b++) L.caja('blanco', 0.08, 0.85, 0.08, jx0 - 2.2 - b * 0.28, 1.9 + 0.43, -D / 2 + 0.3);
    L.caja('blanco', J - 2.1, 0.08, 0.14, (jx0 - 2.2 + jx1) / 2, 1.9 + 0.88, -D / 2 + 0.3);
    [[jx0 - 3.6, -0.5], [jx0 - 6.4, 1.4]].forEach(function (p) {
      L.pon('blanco', new THREE.CylinderGeometry(0.04, 0.04, 2.3, 6), p[0], jy + 1.15, p[1]).pon('blanco', new THREE.ConeGeometry(1.45, 0.55, 10, 1), p[0], jy + 2.5, p[1]);
      L.pon('blanco', new THREE.CylinderGeometry(0.5, 0.5, 0.06, 12), p[0], jy + 0.75, p[1]);
    });
    L.mallas(g, true); piezasCasas += L.n;
    luzEn(luzP, F, '-z', gu, gy + 0.2, gw - 0.2, 1.7);
    luzEn(luzP, F, '-z', -4.4, PB + 1.5, 0.9, 1.8);
    g.add(luzP);
  })();
  luzV.visible = luzP.visible = false;

  /* --- los vecinos de los dos pueblos (plantas del Catastro): muros claros y tejado a dos aguas con el color de la ortofoto --- */
  var colTmp = new THREE.Color(), nVecinos = 0, pueblo = new THREE.Group(); esc3.add(pueblo);
  (function () {
    var L = new Lote();
    m.edificios.forEach(function (e) {
      var cC = CASAS[e.pueblo];
      if (!hiDef && Math.hypot(e.rect.cx - cC.x, e.rect.cz - cC.z) > 160) return;
      var alto = Math.max(1, e.pisos) * 2.85 + 0.15, techo = e.sueloMax + alto, rc = e.rect;
      L.pon('claro', muroGeo(e.anillo, e.suelo - 1.5, techo), 0, 0, 0);
      var c = U._u.hexA(e.tejado), lu = (c[0] + c[1] + c[2]) / 3;
      colTmp.set(lu > 200 ? '#8c9198' : mezcla(e.tejado, '#6b6f76', 0.15));
      L.pon('tejado', tejadoGeo(rc.lu, rc.lv, 0.45, 0.45, 0.3), rc.cx, techo, rc.cz, -rc.ang, colTmp.clone());
      [-1, 1].forEach(function (sg) { L.pon('claro', hastialGeo(rc.lv, rc.lv / 2 * 0.45), rc.cx + Math.cos(rc.ang) * sg * rc.lu / 2, techo, rc.cz + Math.sin(rc.ang) * sg * rc.lu / 2, -rc.ang + (sg > 0 ? 0 : Math.PI)); });
      nVecinos++;
    });
    L.mallas(pueblo, true);
  })();

  /* --- la Senda: una cinta apoyada en la malla, lo andado en oro y lo que queda en claro; y los mojones --- */
  var nP = cinta.length, cPos = new Float32Array(nP * 9), cIdx = [], kmCinta = new Float32Array(nP), cNor = new Float32Array(nP * 2), anchoAct = 3;
  function yCinta(x, z) { return alturaMalla(x, z) + 0.6; }
  for (i = 0; i < nP; i++) {
    var pa = cinta[Math.max(0, i - 1)], pb = cinta[Math.min(nP - 1, i + 1)], tx = pb[0] - pa[0], tz = pb[1] - pa[1], tl = Math.hypot(tx, tz) || 1;
    var nxr = -tz / tl, nzr = tx / tl;
    cNor[i * 2] = nxr; cNor[i * 2 + 1] = nzr;
    for (var e3 = -1; e3 <= 1; e3++) { var px = cinta[i][0] + nxr * anchoAct * e3, pz = cinta[i][1] + nzr * anchoAct * e3, o3 = (i * 3 + e3 + 1) * 3; cPos[o3] = px; cPos[o3 + 1] = yCinta(px, pz); cPos[o3 + 2] = pz; }
    kmCinta[i] = cinta[i][2];
    if (i < nP - 1) { var v0 = i * 3; cIdx.push(v0, v0 + 3, v0 + 1, v0 + 1, v0 + 3, v0 + 4, v0 + 1, v0 + 4, v0 + 2, v0 + 2, v0 + 4, v0 + 5); }
  }
  var cAtr = new THREE.BufferAttribute(cPos, 3), cInd = new THREE.Uint16BufferAttribute(cIdx, 1);
  function anchoCinta(w) {                    // más ancha cuanto más alta va la cámara (de cerca, la anchura real: ~3 m)
    if (Math.abs(w - anchoAct) / anchoAct < 0.08) return;
    anchoAct = w;
    for (var jj = 0; jj < nP; jj++) for (var sg = -1; sg <= 1; sg += 2) {
      var x = cinta[jj][0] + cNor[jj * 2] * w * sg, z = cinta[jj][1] + cNor[jj * 2 + 1] * w * sg, o = (jj * 3 + sg + 1) * 3;
      cPos[o] = x; cPos[o + 1] = yCinta(x, z); cPos[o + 2] = z;
    }
    cAtr.needsUpdate = true;
  }
  var geoHecho = guarda(new THREE.BufferGeometry()), geoFalta = guarda(new THREE.BufferGeometry());
  [geoHecho, geoFalta].forEach(function (gg) { gg.setAttribute('position', cAtr); gg.setIndex(cInd); gg.computeBoundingSphere(); });
  var opCinta = { side: THREE.DoubleSide, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 };
  var cHecho = new THREE.Mesh(geoHecho, guarda(new THREE.MeshBasicMaterial(Object.assign({ color: COL_TRAZO }, opCinta))));
  var cFalta = new THREE.Mesh(geoFalta, guarda(new THREE.MeshBasicMaterial(Object.assign({ color: '#fff3dc', transparent: true, opacity: 0.55 }, opCinta))));
  cHecho.name = 'senda andada'; cFalta.name = 'senda por andar'; cHecho.frustumCulled = cFalta.frustumCulled = false; cHecho.renderOrder = 3; cFalta.renderOrder = 2;
  esc3.add(cHecho, cFalta);
  var xDe = U.lineal(cinta.map(function (p) { return p[2]; }), cinta.map(function (p) { return p[0]; })), zDe = U.lineal(cinta.map(function (p) { return p[2]; }), cinta.map(function (p) { return p[1]; }));
  var marca = new THREE.Sprite(guarda(new THREE.SpriteMaterial({ map: texDe(96, function (gg, l) {
    gg.beginPath(); gg.arc(l / 2, l / 2, l * 0.42, 0, Math.PI * 2); gg.fillStyle = 'rgba(255,255,255,.22)'; gg.fill();
    gg.beginPath(); gg.arc(l / 2, l / 2, l * 0.26, 0, Math.PI * 2); gg.fillStyle = '#ffffff'; gg.fill();
    gg.beginPath(); gg.arc(l / 2, l / 2, l * 0.17, 0, Math.PI * 2); gg.fillStyle = COL_TRAZO; gg.fill();
  }), depthTest: false, depthWrite: false, transparent: true, toneMapped: false, fog: false })));
  marca.renderOrder = 20; marca.name = 'marca del km'; esc3.add(marca);
  function ponCinta(km) {
    var a = 0, b = nP - 1;
    while (b - a > 1) { var c = (a + b) >> 1; if (kmCinta[c] <= km) a = c; else b = c; }
    var n = (km >= kmCinta[nP - 1] ? nP - 1 : a) * 12;
    geoHecho.setDrawRange(0, n); geoFalta.setDrawRange(n, cIdx.length - n);
    var x = xDe(km), z = zDe(km);
    marca.position.set(x, alturaMalla(x, z) + 3, z);
  }
  // los mojones: un poste de piedra con la cabeza en oro en cada hito que está en la Senda (puentes, mojón, áreas…)
  (function () {
    var L = new Lote(), gm = new THREE.Group(); esc3.add(gm);
    m.hitos.forEach(function (h) {
      if (h.tipo === 'casa' || h.tipo === 'enfrente') return;
      var y = alturaMalla(h.x, h.z);
      L.caja('granito', 0.35, 1.6, 0.35, h.x + 2.4, y + 0.5, h.z).caja('oro', 0.42, 0.22, 0.42, h.x + 2.4, y + 1.38, h.z);
    });
    L.mallas(gm, false);
  })();

  /* --- rótulos (HTML encima del lienzo): los hitos y las casas, según se acercan --- */
  var NOMBRE_CASA = { villanueva: ['La Escanda · Villanueva', 'Nuberu, Trasgu, Cuélebre y Xana'], proaza: ['La Escanda · Proaza', 'Mesoria y Pisón'] };
  var rotulos = m.hitos.map(function (h) {
    var s = document.createElement('span'), clave = h.tipo === 'casa' ? (h.km < 0.01 ? 'villanueva' : 'proaza') : null;
    s.className = 'lugar__rotulo lugar__rotulo--' + h.tipo;
    var tit = clave ? NOMBRE_CASA[clave][0] : h.nombre, sub = clave ? NOMBRE_CASA[clave][1] : (h.tipo === 'enfrente' ? 'al otro lado del río' : 'km ' + coma(h.km, 2) + ' · ' + h.cota + ' m');
    s.innerHTML = '<span><b>' + esc(tit) + '</b><small>' + esc(sub) + '</small></span>';
    capaRot.appendChild(s);
    var v;
    if (clave) { var cc = CASAS[clave]; v = new THREE.Vector3(cc.x, cc.sueloDelante + (clave === 'villanueva' ? 13 : 10), cc.z); }
    else if (h.donde) v = new THREE.Vector3(h.donde[0], h.donde[1] + 14, h.donde[2]);
    else v = new THREE.Vector3(h.x, alturaMalla(h.x, h.z) + 9, h.z);
    return { el: s, h: h, v: v, visto: false, clave: clave };
  });
  function tapado(a, b) {                     // ¿el relieve tapa la línea de la cámara al rótulo?
    for (var n = 1; n < 20; n++) {
      var t = n / 20, x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t, y = a.y + (b.y - a.y) * t;
      if (altura(x, z) > y + 2) return true;
    }
    return false;
  }
  var v3 = new THREE.Vector3(), vista = { w: 0, h: 0 };
  function colocarRotulos(p, km) {
    var w = vista.w, h = vista.h, n = 0, MAX = movil ? 2 : 4, tr = m.tramos;
    rotulos.forEach(function (r) {
      var ok = n < MAX;
      if (ok) ok = r.clave === 'villanueva' ? p < tr.sale + 0.03 && p > 0.02 : r.clave === 'proaza' ? p > tr.llega - 0.06 && p < 0.985 : (p >= tr.sale - 0.01 && p <= tr.llega + 0.01 && r.h.km > km - 0.12 && r.h.km < km + 0.75);
      if (ok) {
        v3.copy(r.v).project(cam);
        ok = v3.z < 1 && Math.abs(v3.x) < 0.88 && v3.y > -0.55 && v3.y < 0.8;
        if (ok && !r.clave) ok = !tapado(cam.position, r.v);
      }
      if (ok) { n++; r.el.style.transform = 'translate3d(' + ((v3.x + 1) / 2 * w).toFixed(1) + 'px,' + ((1 - v3.y) / 2 * h).toFixed(1) + 'px,0)'; }
      if (ok !== r.visto) { r.visto = ok; r.el.classList.toggle('es-visible', ok); }
    });
  }

  /* --- la luz de un instante: sol, luna, cielo y la sombra del relieve --- */
  var dirSol = new THREE.Vector3(0, 1, 0), dirLuna = new THREE.Vector3(0, 1, 0), dirPase = new THREE.Vector3(), ultPase = new THREE.Vector3(9, 9, 9);
  var dirDe = function (az, alt, v) { return v.set(Math.sin(az * RAD) * Math.cos(alt * RAD), Math.sin(alt * RAD), -Math.cos(az * RAD) * Math.cos(alt * RAD)); };
  var noche = 0, solAhora = { azimut: 180, altura: 30 };
  function colocaLuces() {
    luzSol.position.copy(centroSombra).addScaledVector(dirSol, 400); luzSol.target.position.copy(centroSombra); luzSol.target.updateMatrixWorld();
    luzLuna.position.copy(centroSombra).addScaledVector(dirLuna, 400); luzLuna.target.position.copy(centroSombra); luzLuna.target.updateMatrixWorld();
    ren.shadowMap.needsUpdate = true;
  }
  function luces(f) {
    f = f || ctx.ahora();
    var s = U.sol(f, m.lat, m.lon), l = U.luna(f, m.lat, m.lon), c = U.cieloPara(s.altura);
    solAhora = s;
    noche = lim((-s.altura - 2) / 10, 0, 1);
    var diaL = lim((s.altura + 4) / 14, 0, 1);
    dirDe(s.azimut, s.altura, dirSol); dirDe(l.az, l.alt, dirLuna);
    pintarCielo(c, dirSol, lim(1 - Math.abs(s.altura - 2) / 16, 0, 1));
    esc3.fog.color.set(mezcla(c.ch, c.cz, 0.15));
    luzSol.intensity = 2.6 * suave(-1, 8, s.altura);
    luzSol.color.set(mezcla('#fff4e6', '#ff9a5a', lim(1 - s.altura / 20, 0, 1)));
    solS.visible = s.altura > -3; solS.material.opacity = lim((s.altura + 3) / 4, 0, 1);
    luzLuna.intensity = l.alt > 0 ? (0.2 + 0.8 * l.luz) * noche : 0;
    lunaS.visible = l.alt > -1.5 && l.luz > 0.03;
    if (lunaS.visible) { var fk = Math.round(l.fase * 100); if (fk !== faseLuna) { faseLuna = fk; pintarLuna(l.fase); } lunaS.material.opacity = lim((l.alt + 1.5) / 3, 0, 1); }
    hemi.intensity = lerp(0.5, 1.6, diaL);
    hemi.color.set(mezcla('#3c4f86', '#d8e4f0', diaL)); hemi.groundColor.set(mezcla('#15131c', '#5a5040', diaL));
    estrellas.visible = noche > 0.02; estrellas.material.opacity = noche * noche;
    var deSol = s.altura > -4;
    dirPase.copy(deSol ? dirSol : dirLuna);
    if (dirPase.distanceToSquared(ultPase) > 2e-6) { ultPase.copy(dirPase); pideSombra(deSol ? s.azimut : l.az, deSol ? s.altura : l.alt); }
    cFalta.material.color.set(mezcla('#fff3dc', '#6d7384', noche)); cFalta.material.opacity = 0.55 - 0.2 * noche;
    luzV.visible = luzP.visible = noche > 0.05; matLuz.opacity = lim(noche * 1.4, 0, 1); matHalo.opacity = noche * 0.9;
    colocaLuces();
    pedir(true);
  }

  /* --- cámara: sobre la Senda con el scroll --- */
  var ruta = U.camino(m.vuelo), hCam = 0;
  function ajustar() {
    var w = escenario.clientWidth, h = escenario.clientHeight;
    if (!w || !h) return;
    // la barra del navegador del móvil cambia solo el alto: no se rehace nada (si no, salta)
    if (vista.w === w && Math.abs(vista.h - h) < 160 && vista.h) { if (vista.h !== h) { vista.h = h; ren.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); pedir(true); } return; }
    vista.w = w; vista.h = h;
    ren.setPixelRatio(Math.min(devicePixelRatio || 1, topeDPR()));
    ren.setSize(w, h, false);
    cam.aspect = w / h;
    cam.fov = w / h < 1 ? 66 : w / h < 1.3 ? 56 : 50;
    cam.updateProjectionMatrix();
    pedir(true);
  }
  var kmAnt = -1;
  function situar(p) {
    var r = ruta(p);
    cam.position.set(r.pos[0], r.pos[1], r.pos[2]);
    cam.lookAt(r.mira[0], r.mira[1], r.mira[2]);
    cam.updateMatrixWorld();
    hCam = Math.max(0.5, r.pos[1] - altura(r.pos[0], r.pos[2]));
    anchoCinta(lim(hCam * 0.05, 1.6, 3.5));
    var cerca2 = lim(hCam * 0.08, 0.25, 8);
    if (Math.abs(cerca2 - cam.near) / cam.near > 0.1) { cam.near = cerca2; cam.updateProjectionMatrix(); }
    if (Math.abs(r.km - kmAnt) > 0.0002) { kmAnt = r.km; ponCinta(r.km); ctx.ponKm(r.km); }
    marca.visible = p > m.tramos.sale * 0.7 && p < m.tramos.llega + 0.04;
    var dm = marca.position.distanceTo(cam.position); marca.scale.setScalar(dm * 0.028);
    pideBloques(r.pos[0] * 0.4 + r.mira[0] * 0.6, r.pos[2] * 0.4 + r.mira[2] * 0.6);
    // el mapa de sombras, en la casa más cercana a la cámara
    var cerc = Math.hypot(r.pos[0] - CASAS.villanueva.x, r.pos[2] - CASAS.villanueva.z) < Math.hypot(r.pos[0] - CASAS.proaza.x, r.pos[2] - CASAS.proaza.z) ? 'villanueva' : 'proaza';
    if (cerc !== casaSombra) { casaSombra = cerc; centroSombra.set(CASAS[cerc].x, CASAS[cerc].sueloDelante + 4, CASAS[cerc].z); colocaLuces(); }
    if (r.km > m.kmFinal - 1.2) pideCerca(cercas[1]);
    return r;
  }

  /* --- bucle: pinta solo si algo cambia; se para fuera de pantalla --- */
  var raf = 0, tPrev = 0, activo = false, visible = true, sucio = true, primero = true, pAnt = -1;
  var fpsEl = null, fN = 0, fT0 = 0, tAc = 0, nAc = 0;
  if (q.has('fps')) { fpsEl = document.createElement('p'); fpsEl.className = 'lugar__fps'; escenario.appendChild(fpsEl); }
  function leerScroll() {
    var r = pista.getBoundingClientRect(), largo = pista.offsetHeight - escenario.offsetHeight;
    estado.p = largo > 0 ? lim(-r.top / largo, 0, 1) : 0;
  }
  function paso(t) {
    raf = 0;
    if (estado.destruido || !activo || !visible) return;
    var dt = tPrev ? Math.min(0.1, (t - tPrev) / 1000) : 0.016; tPrev = t;
    leerScroll();
    var kk = reduce ? 1 : 1 - Math.exp(-dt * 5.5);                  // inercia suave, independiente de los fps
    var pV = estado.pVis + (estado.p - estado.pVis) * kk;
    if (Math.abs(estado.p - pV) < 0.00003) pV = estado.p;
    var mueve = Math.abs(pV - pAnt) > 0.000005;
    estado.pVis = pV;
    if (mueve || sucio || primero) {
      var r = situar(pV);
      cielo.position.copy(cam.position); estrellas.position.copy(cam.position);
      solS.position.copy(cam.position).addScaledVector(dirSol, 90000);
      lunaS.position.copy(cam.position).addScaledVector(dirLuna, 90000);
      ren.render(esc3, cam);
      colocarRotulos(pV, r.km);
      pAnt = pV; sucio = false;
      if (primero && ((sombra.lista && texBase && pendientes <= 0) || t > tListo)) { primero = false; escenario.classList.add('lugar--listo'); estado.cargado = true; ctx.avisar(''); }
      if (fpsEl) { fN++; if (!fT0) fT0 = t; if (t - fT0 > 500) { fpsEl.textContent = (fN * 1000 / (t - fT0)).toFixed(0) + ' fps · calidad ' + estado.calidad + ' · DPR ' + ren.getPixelRatio().toFixed(2) + ' · cámara a ' + hCam.toFixed(1) + ' m del suelo · ' + Math.round(ren.info.render.triangles / 1000) + ' k triángulos · ' + ren.info.render.calls + ' llamadas · bloques ' + nBloques + ' · sol ' + solAhora.altura.toFixed(1) + '° al ' + Math.round(solAhora.azimut) + '° · sombras ' + sombra.veces; fN = 0; fT0 = t; } }
      if (mueve) { tAc += dt; nAc++; }
      if (nAc >= 50) { var media = tAc / nAc; tAc = 0; nAc = 0; if (media > 0.03 && estado.calidad < 2 && !document.hidden) bajarCalidad(); }
      raf = requestAnimationFrame(paso);
    }
  }
  function pedir(ensuciar) { if (ensuciar) sucio = true; if (!raf && activo && visible && !estado.destruido) { tPrev = 0; raf = requestAnimationFrame(paso); } }
  function bajarCalidad() {
    estado.calidad++;
    if (estado.calidad === 1) { ren.setPixelRatio(1); ren.setSize(vista.w, vista.h, false); }
    if (estado.calidad === 2) { ren.shadowMap.enabled = false; luzSol.castShadow = false; ren.setPixelRatio(0.8); ren.setSize(vista.w, vista.h, false); esc3.traverse(function (o) { if (o.material) o.material.needsUpdate = true; }); }
    pedir(true);
  }
  var alRedim = new ResizeObserver(function () { ajustar(); });
  alRedim.observe(escenario);
  var io = new IntersectionObserver(function (es) {
    visible = es[0].isIntersecting;
    if (visible) pedir(true); else { cancelAnimationFrame(raf); raf = 0; }
  }, { rootMargin: '160px' });
  io.observe(pista);
  var alScroll = function () { pedir(false); };
  window.addEventListener('scroll', alScroll, { passive: true });
  cv.addEventListener('webglcontextlost', function (e) { e.preventDefault(); estado.error3d = 'contexto perdido'; ctx.ponModo('plano'); });

  pideCerca(cercas[0]);
  ajustar();
  try { ren.compile(esc3, cam); } catch (e) { /* sin compilación previa */ }

  var t3 = {
    luces: luces,
    activo: function (si) { activo = si; cv.hidden = !si; if (si) { vista.w = 0; ajustar(); pedir(true); } else { cancelAnimationFrame(raf); raf = 0; } },
    estado: function () {
      return { p: estado.p, pVis: estado.pVis, km: kmAnt, calidad: estado.calidad, near: cam.near, fov: cam.fov, hCam: hCam, triangulos: ren.info.render.triangles, llamadas: ren.info.render.calls,
        piezasCasas: piezasCasas, vecinos: nVecinos, bloques: nBloques, sombras: sombra.veces, casaSombra: casaSombra,
        sombraMedia: (function () { var sm = 0; for (var k = 0; k < sDatos.length; k += 4) sm += sDatos[k]; return sm / (sDatos.length / 4) / 255; })(),
        sol: solAhora, noche: noche, cam: [cam.position.x, cam.position.y, cam.position.z], andado: geoHecho.drawRange.count, marca: [marca.position.x, marca.position.y, marca.position.z],
        rotulos: rotulos.filter(function (r) { return r.visto; }).map(function (r) { return r.el.textContent; }) };
    },
    // para las pruebas (no pinta): los shaders de Lambert ya parcheados, con los #include resueltos
    shaders: function () {
      var res = function (s) { for (var n = 0; n < 6 && /#include <\w+>/.test(s); n++) s = s.replace(/^[ \t]*#include <(\w+)>/gm, function (_, c) { return THREE.ShaderChunk[c] || ''; }); return s; };
      return [bloques[0].mat, matLejos, MAT.madera].map(function (mt) {
        var sh = { uniforms: {}, vertexShader: THREE.ShaderLib.lambert.vertexShader, fragmentShader: THREE.ShaderLib.lambert.fragmentShader };
        mt.onBeforeCompile(sh);
        return { clave: mt.customProgramCacheKey(), uniformes: Object.keys(sh.uniforms), v: res(sh.vertexShader), f: res(sh.fragmentShader) };
      });
    },
    alturaMalla: alturaMalla, altura: altura, situar: situar, escena: esc3, render: function () { ren.render(esc3, cam); },
    destruir: function () {
      cancelAnimationFrame(raf); raf = 0; clearTimeout(sombra.tarea); alRedim.disconnect(); io.disconnect();
      window.removeEventListener('scroll', alScroll);
      disponer.forEach(function (o) { try { o.dispose(); } catch (e) { /* ya */ } });
      esc3.traverse(function (o) { if (o.geometry && o.geometry.dispose) o.geometry.dispose(); if (o.material && o.material.dispose) o.material.dispose(); });
      try { ren.dispose(); ren.forceContextLoss(); } catch (e) { /* ya */ }
      cv.remove(); capaRot.innerHTML = '';
    },
  };
  luces(ctx.ahora());
  return t3;
}
