/* ------------------------------------------------------------------
   La Escanda · «Los seres del valle» · lo común de la página (receta de ../camin-de-muniellos-web/js/main.js)
   - Monta los módulos con su respaldo: el candil de la portada al cargar; el 3D (Escanda.lugar, de Lugar 3D), la rosa
     de minutos y el calendario al acercarse (IntersectionObserver, 900 px). Contrato:
     Escanda.<mod>.montar(el, { movimiento, densidad, webgl }) → { destruir() }. Si un módulo falla, vuelve su respaldo.
   - Cabecera, menú móvil, pestañas de los cuatro seres, galerías por estancias, «Ver fechas» de cada apartamento,
     vídeo y mapa a petición, cookies, el foco con forma de tejado, el tejado del pie y el mando de maqueta (bloque 12;
     no viaja al cliente).
   Sin GSAP ni Lenis.
   ------------------------------------------------------------------ */
(function () {
  'use strict';

  const raiz = document.documentElement;
  const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const motion = !quieto;
  const sobria = () => raiz.classList.contains('densidad-sobria');
  const $ = (s, c) => (c || document).querySelector(s);
  const $$ = (s, c) => Array.from((c || document).querySelectorAll(s));
  const E = (window.Escanda = window.Escanda || {});
  if (motion) raiz.classList.add('anima');
  const anno = $('#anno');
  if (anno) anno.textContent = (E.ahora ? E.ahora() : new Date()).getFullYear();

  // el resize de la barra del móvil (mismo ancho, poca altura) no rehace NADA (checklist punto 10)
  let anchoVista = innerWidth, altoVista = innerHeight;
  const esBarra = () => innerWidth === anchoVista && Math.abs(innerHeight - altoVista) < 160;

  /* ============ 1. ir a un sitio ============ */
  const cabAlto = () => parseFloat(getComputedStyle(raiz).getPropertyValue('--cabecera')) || 68;
  let viaje = 0, tocado = false;
  const irA = (sel) => {
    const el = typeof sel === 'string' ? $(sel) : sel;
    if (!el) return;
    const margen = el.matches('main > section') ? 0 : cabAlto() + 12;
    const y = el.getBoundingClientRect().top + scrollY - margen;
    scrollTo({ top: Math.max(0, y), behavior: quieto || sobria() ? 'auto' : 'smooth' });
    // al llegar se montan módulos por encima y la página crece: se comprueba el sitio y se corrige
    const marca = ++viaje;
    [quieto || sobria() ? 260 : 1000, quieto || sobria() ? 700 : 1600].forEach((ms) => setTimeout(() => {
      if (marca !== viaje || tocado) return;
      const d = el.getBoundingClientRect().top - margen;
      if (Math.abs(d) > 6) scrollTo({ top: Math.max(0, scrollY + d), behavior: 'auto' });
    }, ms));
  };
  ['wheel', 'touchstart', 'keydown'].forEach((ev) => addEventListener(ev, () => { tocado = true; viaje++; setTimeout(() => { tocado = false; }, 50); }, { passive: true }));

  /* ============ 2. cabecera: fondo al bajar y el enlace de la sección que se ve ============ */
  const cab = $('#cab');
  const enlaces = $$('.cab__nav a');
  const secciones = enlaces.map((a) => $(a.getAttribute('href'))).filter(Boolean);
  let actual = null;
  function pintarCabecera() {
    cab.classList.toggle('sc', scrollY > 24);
    const y = cabAlto() + altoVista * 0.25;
    let sec = null;
    for (const s of secciones) { const r = s.getBoundingClientRect(); if (r.top <= y && r.bottom > y) sec = s; }
    if (sec !== actual) {
      actual = sec;
      enlaces.forEach((a) => { if (sec && a.getAttribute('href') === '#' + sec.id) a.setAttribute('aria-current', 'location'); else a.removeAttribute('aria-current'); });
    }
  }

  /* ============ 3. módulos ============ */
  const montados = new Map();
  const esperando = new Set();
  const modulo = (el) => { const m = E[el.dataset.modulo]; return m && typeof m.montar === 'function' ? m : null; };
  const opciones = () => ({ movimiento: motion && !sobria(), densidad: sobria() ? 'sobria' : 'candil', webgl: !raiz.classList.contains('sin-webgl') });
  function fallo(el, respaldo, er) {
    console.warn('Módulo ' + el.dataset.modulo + ': se queda el respaldo', er);
    if (el.dataset.modulo !== 'candil' && el.innerHTML !== respaldo) el.innerHTML = respaldo;
    delete el.dataset.montado;
    el.classList.add('sin-modulo');
    raiz.classList.add('sin-' + el.dataset.modulo);
  }
  function montarModulo(el) {
    if (montados.has(el)) return;
    const mod = modulo(el);
    if (!mod) { esperando.add(el); if (document.readyState === 'complete') { el.classList.add('sin-modulo'); raiz.classList.add('sin-' + el.dataset.modulo); } return; }
    esperando.delete(el);
    el.classList.remove('sin-modulo');
    raiz.classList.remove('sin-' + el.dataset.modulo);
    const respaldo = el.innerHTML;
    try {
      const inst = mod.montar(el, opciones());
      montados.set(el, { inst, respaldo });
      if (inst && inst.listo && typeof inst.listo.catch === 'function') inst.listo.catch((er) => { try { inst.destruir && inst.destruir(); } catch (e) { /* nada */ } fallo(el, respaldo, er); });
    } catch (er) {
      fallo(el, respaldo, er);
      montados.set(el, { inst: null, respaldo });
    }
  }
  const reintentar = () => { if (esperando.size) [...esperando].forEach(montarModulo); };
  addEventListener('load', () => { reintentar(); esperando.forEach((el) => { el.classList.add('sin-modulo'); raiz.classList.add('sin-' + el.dataset.modulo); }); });
  function remontarTodos() {
    [...montados].forEach(([el, { inst, respaldo }]) => {
      try { inst && inst.destruir && inst.destruir(); } catch (er) { console.warn(er); }
      if (el.dataset.modulo !== 'candil') el.innerHTML = respaldo;        // el candil se monta sobre su propio dibujo
      el.classList.remove('sin-modulo', 'es-montado');
      delete el.dataset.montado;
      montados.delete(el);
      montarModulo(el);
    });
  }
  const alCargar = $$('[data-modulo="candil"]');
  alCargar.forEach(montarModulo);
  const resto = $$('[data-modulo]').filter((el) => !alCargar.includes(el));
  if ('IntersectionObserver' in window) {
    const ioMod = new IntersectionObserver((es) => es.forEach((e) => {
      if (e.isIntersecting) { ioMod.unobserve(e.target); montarModulo(e.target); }
    }), { rootMargin: '900px 0px' });
    resto.forEach((el) => ioMod.observe(el));
  } else resto.forEach(montarModulo);
  const deModulo = (t) => !!t.closest('[data-modulo="lugar"][data-montado]');

  /* ============ 4. menú ============ */
  const btnMenu = $('#menu-btn'), menu = $('#menu-movil');
  const cerrarMenu = () => {
    document.body.classList.remove('menu');
    btnMenu.setAttribute('aria-expanded', 'false');
    menu.setAttribute('aria-hidden', 'true');
  };
  btnMenu.addEventListener('click', () => {
    const abierto = document.body.classList.toggle('menu');
    btnMenu.setAttribute('aria-expanded', String(abierto));
    menu.setAttribute('aria-hidden', String(!abierto));
  });
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && document.body.classList.contains('menu')) { cerrarMenu(); btnMenu.focus(); } });

  /* ============ 5. los cuatro seres de Villanueva: pestañas (sin JS, las cuatro fichas seguidas) ============ */
  const tabs = $$('.seres-tabs [role="tab"]');
  const fichasV = $$('#fichas-villanueva .ficha');
  function elegirSer(id, conFoco) {
    if (!tabs.length) return;
    tabs.forEach((t) => { const si = t.dataset.apto === id; t.setAttribute('aria-selected', String(si)); t.tabIndex = si ? 0 : -1; if (si && conFoco) t.focus(); });
    fichasV.forEach((f) => { f.hidden = f.dataset.apto !== id; });
    medirGalerias();
  }
  if (tabs.length) {
    fichasV.forEach((f) => { f.setAttribute('role', 'tabpanel'); f.setAttribute('aria-labelledby', 'tab-' + f.dataset.apto); f.tabIndex = -1; });
    tabs.forEach((t, i) => {
      t.addEventListener('click', () => elegirSer(t.dataset.apto));
      t.addEventListener('keydown', (e) => {
        const paso = { ArrowLeft: -1, ArrowRight: 1, Home: -99, End: 99 }[e.key];
        if (!paso) return;
        e.preventDefault();
        const j = Math.max(0, Math.min(tabs.length - 1, paso === -99 ? 0 : paso === 99 ? tabs.length - 1 : i + paso));
        elegirSer(tabs[j].dataset.apto, true);
      });
    });
    elegirSer(tabs[0].dataset.apto);
  }
  E.elegirSer = elegirSer;

  /* ============ 6. galerías por estancias: el índice marca la que se ve ============ */
  function medirGalerias() {
    // la tira solo es parada de tabulación cuando de verdad desborda (PLIEGO §5)
    $$('.galeria__fotos').forEach((u) => { if (u.scrollWidth > u.clientWidth + 2) u.tabIndex = 0; else u.removeAttribute('tabindex'); });
  }
  $$('.galeria').forEach((g) => {
    const tira = $('.galeria__fotos', g), botones = $$('.galeria__indice button', g), fotos = $$('li', tira);
    const marcar = (est) => botones.forEach((b) => { if (b.dataset.estancia === est) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); });
    botones.forEach((b) => b.addEventListener('click', () => {
      const li = fotos.find((f) => f.dataset.estancia === b.dataset.estancia);
      if (li) tira.scrollTo({ left: li.offsetLeft - tira.offsetLeft, behavior: quieto ? 'auto' : 'smooth' });
      marcar(b.dataset.estancia);
    }));
    let t = 0;
    tira.addEventListener('scroll', () => { clearTimeout(t); t = setTimeout(() => {
      const x = tira.scrollLeft + 8;
      let vis = fotos[0];
      for (const f of fotos) if (f.offsetLeft - tira.offsetLeft <= x) vis = f;
      if (vis) marcar(vis.dataset.estancia);
    }, 80); }, { passive: true });
  });
  medirGalerias();

  /* ============ 6 bis. el visor: una foto de la galería, más grande (<dialog> nativo, se crea al primer toque) ============
     Cada foto es un enlace a su JPG (sin JS lo abre solo). Con JS se abre el visor con las fotos del mismo apartamento:
     flechas o teclas ← →, deslizar con el dedo, Esc o un toque fuera para cerrar; al cerrar, el foco vuelve a la foto
     y la tira se coloca en ella. La foto se sirve a su tamaño real (513 px) y solo se estira hasta ~1,7×. */
  let visor = null;
  function crearVisor() {
    const d = document.createElement('dialog');
    d.className = 'visor';
    d.setAttribute('aria-label', 'Fotos del apartamento');
    const i = (n) => `<svg class="ico" width="26" height="26" aria-hidden="true" focusable="false"><use href="#i-${n}" width="26" height="26"/></svg>`;
    d.innerHTML = `<div class="visor__in"><figure class="visor__fig"><div class="visor__foto"></div><figcaption class="visor__pie"><span class="visor__texto"></span><span class="visor__cuenta"></span></figcaption></figure>`
      + `<button type="button" class="visor__btn visor__cerrar" aria-label="Cerrar las fotos">${i('cerrar')}</button>`
      + `<button type="button" class="visor__btn visor__ant" aria-label="Foto anterior">${i('flecha')}</button>`
      + `<button type="button" class="visor__btn visor__sig" aria-label="Foto siguiente">${i('flecha')}</button></div>`;
    document.body.appendChild(d);
    const foto = $('.visor__foto', d), texto = $('.visor__texto', d), cuenta = $('.visor__cuenta', d), ant = $('.visor__ant', d), sig = $('.visor__sig', d);
    const v = { d, lista: [], n: 0, origen: null, tira: null };
    v.mostrar = (n) => {
      const L = v.lista.length;
      v.n = (n + L) % L;
      const a = v.lista[v.n], pic = $('picture', a).cloneNode(true), im = $('img', pic);
      im.removeAttribute('loading'); im.removeAttribute('sizes'); im.sizes = '(min-width: 900px) 880px, 94vw';
      $('source', pic) && ($('source', pic).sizes = im.sizes);
      d.style.setProperty('--r', (im.getAttribute('width') / im.getAttribute('height')).toFixed(3));
      foto.replaceChildren(pic);
      texto.textContent = $('img', a).alt;
      cuenta.textContent = (v.n + 1) + ' de ' + L;
      ant.hidden = sig.hidden = L < 2;
    };
    v.cerrar = () => { if (d.open) d.close(); };
    ant.addEventListener('click', () => v.mostrar(v.n - 1));
    sig.addEventListener('click', () => v.mostrar(v.n + 1));
    $('.visor__cerrar', d).addEventListener('click', v.cerrar);
    // un toque fuera de la foto y de los mandos cierra
    d.addEventListener('click', (e) => { if (e.target === d || e.target === $('.visor__in', d)) v.cerrar(); });
    d.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowLeft') { e.preventDefault(); v.mostrar(v.n - 1); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); v.mostrar(v.n + 1); }
    });
    // deslizar con el dedo: un gesto claramente horizontal pasa de foto
    let x0 = null, y0 = 0;
    foto.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse') return; x0 = e.clientX; y0 = e.clientY; });
    foto.addEventListener('pointerup', (e) => {
      if (x0 === null) return;
      const dx = e.clientX - x0, dy = e.clientY - y0; x0 = null;
      if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.4) v.mostrar(v.n + (dx < 0 ? 1 : -1));
    });
    foto.addEventListener('pointercancel', () => { x0 = null; });
    d.addEventListener('close', () => {
      raiz.classList.remove('visor-abierto');
      document.body.style.paddingRight = '';
      const a = v.lista[v.n], li = a && a.closest('li');
      if (v.tira && li) v.tira.scrollTo({ left: li.offsetLeft - v.tira.offsetLeft, behavior: 'auto' });
      if (a) a.focus({ preventScroll: true });
    });
    return v;
  }
  $$('.galeria__ampliar').forEach((a) => a.addEventListener('click', (e) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button || typeof HTMLDialogElement === 'undefined') return;   // abrir en pestaña nueva sigue valiendo
    e.preventDefault();
    if (!visor) visor = crearVisor();
    visor.tira = a.closest('.galeria__fotos');
    visor.lista = $$('.galeria__ampliar', visor.tira);
    visor.mostrar(visor.lista.indexOf(a));
    // sin la barra de scroll de la página no debe saltar nada
    const hueco = innerWidth - raiz.clientWidth;
    raiz.classList.add('visor-abierto');
    if (hueco > 0) document.body.style.paddingRight = hueco + 'px';
    visor.d.showModal();
  }));

  /* ============ 7. enlaces internos y «Ver fechas» de cada apartamento ============ */
  E.reservar = function (apto) {
    if (apto && E.reserva && E.reserva.apto) E.reserva.apto(apto);
    cerrarMenu();
    irA('#reservar');
  };
  document.addEventListener('click', (e) => {
    if (e.defaultPrevented || deModulo(e.target)) return;
    const r = e.target.closest('[data-reservar]');
    if (r) { e.preventDefault(); E.reservar(r.getAttribute('data-reservar')); return; }
    const a = e.target.closest('a[href^="#"]');
    if (!a) return;
    const destino = a.getAttribute('href');
    if (destino.length < 2 || !$(destino)) return;
    e.preventDefault();
    cerrarMenu();
    // un ser de Villanueva: se abre su pestaña antes de ir
    const m = /^#ap-(nuberu|trasgu|cuelebre|xana)$/.exec(destino);
    if (m && tabs.length) { elegirSer(m[1]); irA('#villanueva .seres-tabs'); setTimeout(() => { const t = $('#tab-' + m[1]); if (t) t.focus({ preventScroll: true }); }, quieto ? 50 : 900); return; }
    irA(destino);
    setTimeout(() => {
      const t = $(destino);
      if (!t.hasAttribute('tabindex')) t.setAttribute('tabindex', '-1');
      t.focus({ preventScroll: true });
    }, quieto ? 50 : 900);
  });

  /* ============ 8. el vídeo y el mapa: el iframe no existe hasta que se pide ============ */
  const videoBtn = $('#video-btn');
  if (videoBtn) videoBtn.addEventListener('click', () => {
    const v = $('#video'), f = document.createElement('iframe');
    f.src = 'https://www.youtube-nocookie.com/embed/' + v.dataset.id + '?autoplay=1&rel=0';
    f.title = 'Vídeo de La Escanda: «El lugar al que decidirás volver» (YouTube)';
    f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
    f.allowFullscreen = true;
    v.replaceChildren(f);
    v.classList.add('es-abierto');
    f.focus();
  });
  const mapaBtn = $('#mapa-btn');
  if (mapaBtn) mapaBtn.addEventListener('click', () => {
    const mapa = $('#mapa'), [a, b] = mapa.dataset.ruta.split('|');
    const marco = document.createElement('iframe');
    // la ruta a pie de una casa a la otra: el mapa enseña las dos (sin clave de API)
    marco.src = 'https://www.google.com/maps?saddr=' + a + '&daddr=' + b + '&dirflg=w&output=embed';
    marco.loading = 'lazy';
    marco.title = 'Mapa con las dos casas de La Escanda, en Villanueva y en Proaza';
    marco.referrerPolicy = 'no-referrer-when-downgrade';
    mapa.classList.add('es-abierto');
    mapa.insertBefore(marco, mapa.firstChild);
    mapaBtn.remove();
  });

  /* ============ 9. cookies (y el mando se aparta mientras están) ============ */
  const ck = $('#cookies');
  const LLAVE = 'escanda-cookies';
  const leer = () => { try { return localStorage.getItem(LLAVE); } catch (e) { return null; } };
  const guardar = (v) => { try { localStorage.setItem(LLAVE, v); } catch (e) { /* sin almacenamiento */ } };
  let verMando = () => {};
  const cerrarCk = (v) => { guardar(v); ck.hidden = true; verMando(); };
  $('#ck-si').addEventListener('click', () => cerrarCk('si'));
  $('#ck-no').addEventListener('click', () => cerrarCk('no'));
  $('#abrir-cookies').addEventListener('click', () => { ck.hidden = false; verMando(); $('#ck-si').focus(); });
  if (!leer()) ck.hidden = false;

  /* ============ 10. apariciones: la senda se dibuja y el tejado del pie reúne a los seis ============ */
  const aparecer = (sel, clase, margen) => {
    const el = $(sel);
    if (!el) return;
    if (!motion || !('IntersectionObserver' in window)) { el.classList.add(clase); return; }
    // se observa el contenedor, no el propio elemento (checklist 13)
    const io = new IntersectionObserver((es) => { if (es[0].isIntersecting) { el.classList.add(clase); io.disconnect(); } }, { rootMargin: margen || '0px 0px -15% 0px' });
    io.observe(el.parentElement || el);
  };
  aparecer('.casas__senda', 'es-vista');
  aparecer('#pie-tejado', 'es-visto', '0px 0px -10% 0px');

  /* ============ 11. el foco del teclado: el tejado del logo sobre lo enfocado ============ */
  const marco = $('#foco-tejado');
  const marcoPath = marco && $('.foco-tejado__marco', marco);
  const techoPath = marco && $('.foco-tejado__techo', marco);
  if (marco) raiz.classList.add('foco-propio');
  let enfocado = null;
  function ponerMarco() {
    if (!marco) return;
    const el = enfocado;
    if (!el || !document.contains(el)) { marco.classList.remove('es-visible'); return; }
    const r = el.getBoundingClientRect();
    if (!r.width) { marco.classList.remove('es-visible'); return; }
    let fijo = false;
    for (let e = el; e && e !== document.body; e = e.parentElement) if (getComputedStyle(e).position === 'fixed') { fijo = true; break; }
    const m = 5, w = Math.round(r.width + 2 * m), h = Math.round(r.height + 2 * m);
    const alto = Math.min(16, Math.max(7, w * 0.12));      // lo que sube el caballete del tejado
    marco.classList.toggle('es-fijo', fijo);
    marco.style.left = (r.left - m + (fijo ? 0 : scrollX)) + 'px';
    marco.style.top = (r.top - m - alto + (fijo ? 0 : scrollY)) + 'px';
    marco.style.width = w + 'px'; marco.style.height = (h + alto) + 'px';
    marco.setAttribute('viewBox', `0 0 ${w} ${h + alto}`);
    // el marco (paredes y suelo) y, encima, el tejado a dos aguas del logo, que sobresale un poco por los aleros
    marcoPath.setAttribute('d', `M1 ${alto + 6}V${h + alto - 4}Q1 ${h + alto - 1} 4 ${h + alto - 1}H${w - 4}Q${w - 1} ${h + alto - 1} ${w - 1} ${h + alto - 4}V${alto + 6}`);
    const s = Math.min(8, w * 0.06);
    techoPath.setAttribute('d', `M${-s} ${alto + 8}L${w / 2} 1L${w + s} ${alto + 8}`);
    const oscuro = el.closest('.noche, #lugar, .cookies, .mapa, .rosa__dest, .rotulo');
    marco.style.color = oscuro ? '#DDAA4A' : '';
    marco.classList.add('es-visible');
  }
  let tFoco = 0;
  const mirarFoco = () => {
    clearTimeout(tFoco);
    tFoco = setTimeout(() => {
      const el = document.activeElement;
      let visible = false;
      try { visible = !!el && el !== document.body && el.matches(':focus-visible') && !el.closest('svg.escena__seres') && !el.closest('.visor'); } catch (er) { /* navegador viejo */ }
      enfocado = visible ? el : null;
      ponerMarco();
    }, 0);
  };
  document.addEventListener('focusin', mirarFoco);
  document.addEventListener('focusout', mirarFoco);

  /* ============ con el scroll (un rAF por fotograma, pasivo) ============ */
  let pend = 0;
  function alScroll() {
    pend = 0;
    pintarCabecera();
    reintentar();
    if (enfocado && marco && marco.classList.contains('es-fijo')) ponerMarco();
  }
  addEventListener('scroll', () => { if (!pend) pend = requestAnimationFrame(alScroll); }, { passive: true });
  pintarCabecera();

  /* ============ 12. MANDO DE MAQUETA (no viaja al cliente) ============ */
  const mando = $('#mando');
  if (mando && raiz.classList.contains('revision')) {
    verMando = () => { mando.hidden = !ck.hidden; };
    const botones = $$('button[data-densidad]', mando);
    const pintarMando = () => botones.forEach((b) => b.setAttribute('aria-pressed', String((b.dataset.densidad === 'sobria') === sobria())));
    botones.forEach((b) => b.addEventListener('click', () => {
      const antes = sobria();
      raiz.classList.toggle('densidad-sobria', b.dataset.densidad === 'sobria');
      const u = new URL(location.href);
      if (b.dataset.densidad === 'sobria') u.searchParams.set('densidad', 'sobria'); else u.searchParams.delete('densidad');
      history.replaceState(null, '', u);
      pintarMando();
      if (antes === sobria()) return;
      remontarTodos();
      document.dispatchEvent(new CustomEvent('escanda:densidad', { detail: sobria() ? 'sobria' : 'candil' }));
    }));
    pintarMando();
    verMando();
  }
  /* fin del MANDO DE MAQUETA */

  /* ============ 13. resize de verdad (no el de la barra del móvil) ============ */
  let tRes = 0;
  addEventListener('resize', () => {
    if (esBarra()) return;
    clearTimeout(tRes);
    tRes = setTimeout(() => {
      anchoVista = innerWidth; altoVista = innerHeight;
      document.dispatchEvent(new CustomEvent('escanda:resize'));
      alScroll();
      ponerMarco();
      medirGalerias();
    }, 200);
  });

  // recargar a media página: se entra arriba (checklist 12)
  addEventListener('pageshow', () => { if (!location.hash && scrollY > 0) scrollTo(0, 0); });

  // lo que pueden usar los módulos y las pruebas
  E.web = { motion, quieto, sobria, irA, montados, get altoVista() { return altoVista; } };
  document.dispatchEvent(new CustomEvent('escanda:web'));
})();
