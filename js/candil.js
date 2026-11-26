/* La Escanda · el candil de la portada («Los seres del valle»).
   El valle real en penumbra de pizarra; una luz cálida (el candil) va donde el ratón o el dedo y descubre en oro a los
   cuatro seres calcados de sus dibujos. Al descubrir uno, dice su frase y lleva a su apartamento.
   - Ratón: la luz sigue al puntero (con un poco de inercia).
   - Dedo: se agarra la llama y se arrastra (touch-action: none solo en la llama); un toque en la foto lleva la luz allí;
     un barrido horizontal también la mueve. El desplazamiento vertical de la página sigue siendo del navegador (pan-y).
   - Sin puntero, y tras 15 s quieto (menú §5 bis: inactividad), la luz deambula despacio de ser en ser.
   - Teclado: cada ser es un enlace; al enfocarlo, la luz va a él y sale su rótulo.
   - Movimiento reducido, versión sobria o sin JS: no se monta; el CSS deja los cuatro a la vista, quietos.
   Escanda.candil.montar(el, { movimiento, densidad }) → { destruir(), hallados(), ir(id) } */
(function (w) {
  'use strict';
  var E = (w.Escanda = w.Escanda || {});
  var raiz = document.documentElement;

  E.candil = {
    montar: function (el, op) {
      if (!op || !op.movimiento || op.densidad === 'sobria') return { destruir: function () {}, hallados: function () { return []; }, quieto: true };
      var pen = document.getElementById('penumbra'), llama = document.getElementById('llama'), lienzo = el.querySelector('.escena__lienzo');
      var seres = Array.prototype.slice.call(el.querySelectorAll('.ser'));
      var pista = document.getElementById('cuaderno-pista'), pistaHtml = pista ? pista.innerHTML : '';
      var lis = Array.prototype.slice.call(document.querySelectorAll('.cuaderno__lista li'));
      var nodo = document.getElementById('datos-portada'), DATOS = nodo ? JSON.parse(nodo.textContent) : [];
      var nombre = function (id) { var d = DATOS.filter(function (x) { return x.id === id; })[0]; return d ? d.nombre : id; };
      var fino = w.matchMedia && w.matchMedia('(hover: hover) and (pointer: fine)').matches;
      raiz.classList.add('con-candil');
      raiz.classList.toggle('puntero-fino', !!fino);

      var caja = { w: 0, h: 0 }, R = 200, centros = [];
      var pos = { x: 0, y: 0 }, obj = { x: 0, y: 0 }, k = 0.12;
      var hallados = [], rotuloVisto = null, modo = 'paseo';
      var raf = 0, visible = true, lento = 0, cuadros = 0, tUltimo = 0;
      var tPaseo = 0, iPaseo = 0, tQuieto = 0;
      var quitar = [];
      var oir = function (tg, ev, fn, o) { tg.addEventListener(ev, fn, o); quitar.push(function () { tg.removeEventListener(ev, fn, o); }); };

      function medir() {
        var r = el.getBoundingClientRect();
        caja.w = r.width; caja.h = r.height;
        R = Math.max(120, Math.min(250, Math.min(r.width, r.height) * 0.27, Math.max(r.width, r.height) * 0.19));
        pen.style.setProperty('--r', R.toFixed(0) + 'px');
        centros = seres.map(function (s) {
          var b = s.getBoundingClientRect();
          return { id: s.dataset.ser, x: b.left - r.left + b.width / 2, y: b.top - r.top + b.height / 2, w: b.width, h: b.height };
        });
      }
      function pintar() {
        pen.style.setProperty('--cx', pos.x.toFixed(1) + 'px');
        pen.style.setProperty('--cy', pos.y.toFixed(1) + 'px');
        llama.style.setProperty('--lx', pos.x.toFixed(1) + 'px');
        llama.style.setProperty('--ly', pos.y.toFixed(1) + 'px');
        var cerca = null, dCerca = 1e9;
        centros.forEach(function (c, i) {
          var d = Math.hypot(c.x - pos.x, c.y - pos.y);
          var t = Math.min(1, Math.max(0, (R * 0.95 - d) / (R * 0.6)));
          var o = 0.1 + 0.9 * t * t * (3 - 2 * t);
          if (hallados.indexOf(c.id) >= 0) o = Math.max(o, 0.3);
          seres[i].style.setProperty('--o', o.toFixed(3));
          if (d < R * 0.5) hallar(c.id);
          if (d < R * 0.62 && d < dCerca) { dCerca = d; cerca = c; }
        });
        rotulo(cerca);
      }
      function rotulo(c) {
        var id = c ? c.id : null;
        if (id !== rotuloVisto) {
          if (rotuloVisto) { var a = document.getElementById('rotulo-' + rotuloVisto); if (a) a.classList.remove('es-visible'); }
          rotuloVisto = id;
        }
        if (!c) return;
        var r = document.getElementById('rotulo-' + id);
        if (!r) return;
        var rw = r.offsetWidth || 260, rh = r.offsetHeight || 120, m = 12;
        var x = c.x + c.w / 2 + 16;
        if (x + rw > caja.w - m) x = c.x - c.w / 2 - 16 - rw;
        if (x < m) x = Math.min(caja.w - rw - m, Math.max(m, c.x - rw / 2));
        var y = c.y - rh / 2;
        if (x === Math.min(caja.w - rw - m, Math.max(m, c.x - rw / 2))) y = c.y + c.h / 2 + 10;
        y = Math.min(caja.h - rh - m, Math.max(m, y));
        r.style.setProperty('--rx', x.toFixed(0) + 'px');
        r.style.setProperty('--ry', y.toFixed(0) + 'px');
        r.classList.add('es-visible');
      }
      function hallar(id) {
        if (hallados.indexOf(id) >= 0) return;
        hallados.push(id);
        lis.forEach(function (li) { if (li.dataset.ser === id) li.classList.add('es-hallado'); });
        if (!pista) return;
        var n = hallados.length;
        pista.textContent = n === 4 ? 'Los cuatro viven en Villanueva: elige el tuyo.' : 'Has encontrado ' + n + ' de 4: ' + hallados.map(nombre).join(', ').replace(/, ([^,]*)$/, ' y $1') + '.';
      }
      function cuadro(t) {
        raf = 0;
        if (!visible) return;
        var dt = tUltimo ? t - tUltimo : 16; tUltimo = t;
        // bajada de calidad: si los cuadros pasan de 40 ms, la luz se pinta uno sí y uno no
        if (dt > 40) lento = Math.min(30, lento + 1); else lento = Math.max(0, lento - 1);
        var kk = modo === 'dedo' ? 0.35 : modo === 'paseo' ? 0.035 : k;
        pos.x += (obj.x - pos.x) * kk; pos.y += (obj.y - pos.y) * kk;
        cuadros++;
        if (lento < 15 || cuadros % 2 === 0) pintar();
        if (Math.abs(obj.x - pos.x) > 0.4 || Math.abs(obj.y - pos.y) > 0.4) raf = requestAnimationFrame(cuadro);
        else { pos.x = obj.x; pos.y = obj.y; pintar(); tUltimo = 0; }
      }
      var mover = function () { if (!raf && visible) raf = requestAnimationFrame(cuadro); };
      function apuntar(x, y, m) { obj.x = Math.max(0, Math.min(caja.w, x)); obj.y = Math.max(0, Math.min(caja.h, y)); if (m) modo = m; mover(); }

      // el paseo: de ser en ser, despacio, empezando por el que esté más a mano
      function paseo() {
        clearTimeout(tPaseo);
        modo = 'paseo';
        var c = centros[iPaseo % centros.length]; iPaseo++;
        if (c) apuntar(c.x, c.y, 'paseo');
        tPaseo = setTimeout(paseo, 4200);
      }
      function pararPaseo() {
        clearTimeout(tPaseo); tPaseo = 0;
        clearTimeout(tQuieto);
        tQuieto = setTimeout(function () { if (visible) paseo(); }, 15000);   // inactividad: vuelve a deambular
      }

      medir();
      // empieza en el centro de la foto, un poco arriba (donde el ojo mira primero) y sale de paseo
      pos.x = obj.x = caja.w * 0.62; pos.y = obj.y = caja.h * 0.42;
      pintar();
      tPaseo = setTimeout(paseo, 900);

      var local = function (e) { var r = el.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
      // ratón
      oir(el, 'pointermove', function (e) {
        if (e.pointerType !== 'mouse') return;
        var p = local(e); pararPaseo(); apuntar(p.x, p.y, 'raton');
      });
      // dedo: agarrar la llama
      var agarre = null;
      oir(llama, 'pointerdown', function (e) {
        if (e.pointerType === 'mouse') return;
        agarre = { id: e.pointerId };
        try { llama.setPointerCapture(e.pointerId); } catch (er) { /* nada */ }
        llama.classList.add('es-agarrada');
        pararPaseo(); e.preventDefault();
      });
      oir(llama, 'pointermove', function (e) {
        if (!agarre || e.pointerId !== agarre.id) return;
        var p = local(e); apuntar(p.x, p.y, 'dedo');
      });
      var soltar = function (e) { if (!agarre || e.pointerId !== agarre.id) return; agarre = null; llama.classList.remove('es-agarrada'); modo = 'raton'; pararPaseo(); };
      oir(llama, 'pointerup', soltar); oir(llama, 'pointercancel', soltar);
      // dedo en la foto: toque = la luz va allí; barrido horizontal = la luz lo sigue
      var toque = null;
      oir(el, 'pointerdown', function (e) {
        if (e.pointerType === 'mouse' || e.target.closest('.llama, .rotulo')) return;
        var p = local(e); toque = { id: e.pointerId, x0: p.x, y0: p.y, t: Date.now(), barre: false };
      });
      oir(el, 'pointermove', function (e) {
        if (!toque || e.pointerId !== toque.id) return;
        var p = local(e), dx = p.x - toque.x0, dy = p.y - toque.y0;
        if (!toque.barre && Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(dy) * 1.2) toque.barre = true;
        if (toque.barre) { pararPaseo(); apuntar(p.x, p.y, 'dedo'); }
      });
      oir(el, 'pointerup', function (e) {
        if (!toque || e.pointerId !== toque.id) return;
        var p = local(e);
        if (!toque.barre && Math.hypot(p.x - toque.x0, p.y - toque.y0) < 10 && Date.now() - toque.t < 450 && !e.target.closest('a')) { pararPaseo(); apuntar(p.x, p.y, 'raton'); }
        toque = null;
      });
      oir(el, 'pointercancel', function () { toque = null; });
      // teclado: al enfocar un ser, la luz va a él
      oir(el, 'focusin', function (e) {
        var s = e.target.closest && e.target.closest('.ser');
        if (!s) return;
        var c = centros.filter(function (x) { return x.id === s.dataset.ser; })[0];
        if (c) { pararPaseo(); apuntar(c.x, c.y, 'raton'); }
      });
      // tamaño (también el de la barra del móvil: solo se vuelve a medir, no se mueve nada de la página)
      var ro = 'ResizeObserver' in w ? new ResizeObserver(function () { var ax = pos.x / (caja.w || 1), ay = pos.y / (caja.h || 1); medir(); pos.x = obj.x = ax * caja.w; pos.y = obj.y = ay * caja.h; pintar(); }) : null;
      if (ro) ro.observe(el);
      // fuera de pantalla, quieto
      var io = 'IntersectionObserver' in w ? new IntersectionObserver(function (es) {
        visible = es[0].isIntersecting;
        if (visible) { mover(); if (!tPaseo && modo === 'paseo') paseo(); } else { cancelAnimationFrame(raf); raf = 0; }
      }) : null;
      if (io) io.observe(el);
      el.setAttribute('data-montado', '');

      return {
        hallados: function () { return hallados.slice(); },
        ir: function (id) { var c = centros.filter(function (x) { return x.id === id; })[0]; if (c) { pararPaseo(); apuntar(c.x, c.y, 'raton'); } },
        estado: function () { return { x: pos.x, y: pos.y, r: R, modo: modo, centros: centros }; },
        destruir: function () {
          quitar.forEach(function (f) { f(); });
          if (ro) ro.disconnect(); if (io) io.disconnect();
          cancelAnimationFrame(raf); clearTimeout(tPaseo); clearTimeout(tQuieto);
          raiz.classList.remove('con-candil', 'puntero-fino');
          seres.forEach(function (s) { s.style.removeProperty('--o'); });
          document.querySelectorAll('.rotulo').forEach(function (r) { r.classList.remove('es-visible'); });
          lis.forEach(function (li) { li.classList.remove('es-hallado'); });
          if (pista) pista.innerHTML = pistaHtml;
          el.removeAttribute('data-montado');
        },
      };
    },
  };
})(window);
