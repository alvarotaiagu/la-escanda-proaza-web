/* La Escanda · «Qué hay alrededor»: la rosa de minutos.
   La casa de la que sales en el centro; cada sitio, en su RUMBO real desde esa casa (norte arriba) y a la distancia de
   los MINUTOS en coche de OSRM (escala de raíz cuadrada: lo cercano no se amontona). Un círculo de luz, el mismo candil
   de la portada, crece con el tiempo que tienes: lo que queda dentro se enciende en el dibujo y en la lista.
   Cambiar de casa recoloca todo (rumbos y minutos de la otra casa). Teclado y lector de pantalla: la lista de botones
   y el deslizador; el dibujo es un apoyo (aria-hidden). Sin JS: la tabla con las dos casas.
   Escanda.rosa.montar(el, { movimiento }) → { destruir(), estado(), elegir(id), origen(k), minutos(n) } */
(function (w) {
  'use strict';
  var E = (w.Escanda = w.Escanda || {});
  var NS = 'http://www.w3.org/2000/svg';
  var esc = function (s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;'); };
  var num = function (v) { return (Math.round(v * 10) / 10).toFixed(1).replace('.', ',').replace(/,0$/, ''); };
  var minTxt = function (m) { return m >= 60 ? Math.floor(m / 60) + ' h ' + String(m % 60).padStart(2, '0') + ' min' : m + ' min'; };
  var NOMBRE = { villanueva: 'Villanueva', proaza: 'Proaza' };

  E.rosa = {
    montar: function (el, op) {
      var nodo = document.getElementById('datos-rosa');
      if (!nodo) throw new Error('sin datos de distancias');
      var D = JSON.parse(nodo.textContent), S = D.sitios, ids = D.orden;
      var MAX = 65, RM = 290;
      var rr = function (m) { return RM * Math.sqrt(Math.min(m, MAX) / MAX); };
      var respaldo = el.innerHTML;
      var est = { origen: 'villanueva', min: 20, elegido: null };

      var anillos = [5, 15, 30, 60].map(function (m) { return '<circle class="rosa__anillo" r="' + rr(m).toFixed(1) + '"/><text class="rosa__anillo-txt" x="4" y="' + (-rr(m) - 5).toFixed(1) + '">' + (m === 60 ? '1 h' : m + ' min') + '</text>'; }).join('');
      var puntos = ids.map(function (id) { return '<g class="rosa__punto" data-sitio="' + id + '"><circle r="8"/><text x="13" y="4">' + esc(S[id].n) + '</text></g>'; }).join('');
      var grupos = {};
      ids.forEach(function (id) { (grupos[S[id].g] = grupos[S[id].g] || []).push(id); });
      var lista = Object.keys(D.grupos).filter(function (g) { return grupos[g]; }).map(function (g) {
        return '<h4>' + esc(D.grupos[g]) + '</h4>' + grupos[g].map(function (id) { return '<button type="button" data-sitio="' + id + '" aria-pressed="false"><span>' + esc(S[id].n) + '</span><span class="cifra" data-min></span></button>'; }).join('');
      }).join('');
      var x = S.xanas;
      el.innerHTML =
        '<div class="rosa">' +
          '<div class="rosa__izq">' +
            '<div class="rosa__mandos">' +
              '<div class="rosa__origen" role="group" aria-label="Desde qué casa sales"><button type="button" data-origen="villanueva" aria-pressed="true">Desde Villanueva</button><button type="button" data-origen="proaza" aria-pressed="false">Desde Proaza</button></div>' +
              '<div class="rosa__tiempo"><label for="rosa-min"><span>Tengo, en coche</span><output id="rosa-out" for="rosa-min">' + est.min + ' min</output></label>' +
                '<input type="range" id="rosa-min" min="5" max="' + MAX + '" step="1" value="' + est.min + '" aria-valuetext="' + est.min + ' minutos">' +
                '<div class="rosa__atajos" role="group" aria-label="Atajos"><button type="button" data-min="10">10 min</button><button type="button" data-min="30">Media hora</button><button type="button" data-min="60">Una hora</button></div></div>' +
            '</div>' +
            '<div class="rosa__dib"><svg viewBox="-330 -340 660 670" aria-hidden="true" focusable="false">' +
              '<defs><radialGradient id="rosa-grad"><stop offset="0" stop-color="#E4B866" stop-opacity=".55"/><stop offset=".75" stop-color="#E4B866" stop-opacity=".22"/><stop offset="1" stop-color="#E4B866" stop-opacity="0"/></radialGradient></defs>' +
              '<circle class="rosa__luz" id="rosa-luz" r="' + rr(est.min).toFixed(1) + '" fill="url(#rosa-grad)"/>' + anillos +
              '<text class="rosa__norte" x="0" y="-318" text-anchor="middle">N</text>' +
              '<g class="rosa__puntos">' + puntos + '</g>' +
              '<rect class="rosa__casa" x="-9" y="-9" width="18" height="18" rx="3"/>' +
            '</svg></div>' +
          '</div>' +
          '<div class="rosa__der">' +
            '<div class="rosa__lista" id="rosa-lista">' + lista + '</div>' +
            '<div class="rosa__ficha" id="rosa-ficha" aria-live="polite"></div>' +
          '</div>' +
        '</div>' +
        '<div class="rosa__destacados">' +
          '<div class="rosa__dest"><b>La Senda del Oso</b><p>Pasa por la puerta de las dos casas. De una a otra son ' + num(D.senda.kmTotal) + ' km: ' + D.senda.minutosAPie + ' min a pie o ' + D.senda.minutosEnBici + ' en bici, sin coche. <a href="#lugar" style="color:#DDAA4A">Recórrela aquí</a></p></div>' +
          (x ? '<div class="rosa__dest"><b>El Desfiladero de las Xanas</b><p>Lleva el nombre de las xanas, las hadas de los ríos, como el apartamento Xana. La ruta a pie sale del área recreativa de Las Xanas, a ' + num(x.desde.villanueva.km) + ' km de Villanueva y ' + num(x.desde.proaza.km) + ' de Proaza.</p></div>' : '') +
        '</div>';
      el.classList.add('es-montado');
      var svg = el.querySelector('svg'), luz = el.querySelector('#rosa-luz'), rango = el.querySelector('#rosa-min'), out = el.querySelector('#rosa-out');
      var ficha = el.querySelector('#rosa-ficha'), listaEl = el.querySelector('#rosa-lista');
      var gPuntos = {}, bLista = {};
      Array.prototype.forEach.call(svg.querySelectorAll('.rosa__punto'), function (g) { gPuntos[g.dataset.sitio] = g; });
      Array.prototype.forEach.call(listaEl.querySelectorAll('button'), function (b) { bLista[b.dataset.sitio] = b; });

      function colocar() {
        ids.forEach(function (id) {
          var d = S[id].desde[est.origen], r = rr(d.min), a = d.rumbo * Math.PI / 180;
          var px = r * Math.sin(a), py = -r * Math.cos(a), g = gPuntos[id], t = g.querySelector('text');
          g.style.transform = 'translate(' + px.toFixed(1) + 'px,' + py.toFixed(1) + 'px)';
          t.setAttribute('x', px < -60 ? -13 : 13); t.setAttribute('text-anchor', px < -60 ? 'end' : 'start');
          bLista[id].querySelector('[data-min]').textContent = minTxt(d.min);
        });
      }
      function pintar() {
        luz.setAttribute('r', rr(est.min).toFixed(1));
        out.textContent = minTxt(est.min);
        rango.value = est.min; rango.setAttribute('aria-valuetext', est.min + ' minutos');
        ids.forEach(function (id) {
          var dentro = S[id].desde[est.origen].min <= est.min;
          gPuntos[id].classList.toggle('es-dentro', dentro);
          gPuntos[id].classList.toggle('es-elegido', est.elegido === id);
          bLista[id].classList.toggle('es-dentro', dentro);
          bLista[id].setAttribute('aria-pressed', String(est.elegido === id));
        });
        el.querySelectorAll('[data-origen]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.origen === est.origen)); });
        pintarFicha();
      }
      function pintarFicha() {
        var n = ids.filter(function (id) { return S[id].desde[est.origen].min <= est.min; }).length;
        if (!est.elegido) {
          ficha.innerHTML = '<p>Desde ' + NOMBRE[est.origen] + ', con <b class="cifra">' + minTxt(est.min) + '</b> de coche llegas a <b class="cifra">' + n + '</b> de estos ' + ids.length + ' sitios. Elige uno para ver el detalle.</p>';
          return;
        }
        var s = S[est.elegido], a = s.desde[est.origen], otra = est.origen === 'villanueva' ? 'proaza' : 'villanueva', b = s.desde[otra];
        var c = D.casas[est.origen];
        var url = 'https://www.google.com/maps/dir/?api=1&origin=' + c.lat + ',' + c.lon + '&destination=' + s.lat + ',' + s.lon + '&travelmode=driving';
        ficha.innerHTML = '<h3>' + esc(s.n) + '</h3><p>' + esc(s.t) + '</p>' +
          '<dl><div><dt>Desde ' + NOMBRE[est.origen] + '</dt><dd>' + minTxt(a.min) + '<small>' + num(a.km) + ' km en coche' + (a.carreteras.length ? ', por la ' + esc(a.carreteras.slice(0, 2).join(' y la ')) : '') + '</small></dd></div>' +
          '<div><dt>Desde ' + NOMBRE[otra] + '</dt><dd>' + minTxt(b.min) + '<small>' + num(b.km) + ' km en coche</small></dd></div></dl>' +
          (s.senda ? '<p>Desde la Senda se ve enfrente, al otro lado del río Trubia: en su km ' + num(s.senda.villanueva) + ' saliendo de Villanueva (a ' + num(s.senda.proaza) + ' km de Proaza).</p>' : '') +
          '<p><a href="' + esc(url) + '" target="_blank" rel="noopener">Cómo ir, en Google Maps<span class="vh"> (se abre en otra pestaña)</span></a></p>';
      }
      var quitar = [];
      var oir = function (tg, ev, fn) { tg.addEventListener(ev, fn); quitar.push(function () { tg.removeEventListener(ev, fn); }); };
      oir(rango, 'input', function () { est.min = +rango.value; pintar(); });
      oir(el, 'click', function (e) {
        var o = e.target.closest('[data-origen]'); if (o) { est.origen = o.dataset.origen; colocar(); pintar(); return; }
        var m = e.target.closest('[data-min]'); if (m && m.tagName === 'BUTTON') { est.min = +m.dataset.min; pintar(); return; }
        var s = e.target.closest('[data-sitio]');
        if (s) { est.elegido = est.elegido === s.dataset.sitio && s.tagName !== 'BUTTON' ? null : s.dataset.sitio; if (S[est.elegido] && S[est.elegido].desde[est.origen].min > est.min) est.min = Math.min(MAX, S[est.elegido].desde[est.origen].min); pintar(); }
      });
      colocar(); pintar();
      el.setAttribute('data-montado', '');
      return {
        estado: function () { return { origen: est.origen, min: est.min, elegido: est.elegido, dentro: ids.filter(function (id) { return S[id].desde[est.origen].min <= est.min; }) }; },
        elegir: function (id) { if (S[id]) { est.elegido = id; pintar(); } },
        origen: function (k) { if (D.casas[k]) { est.origen = k; colocar(); pintar(); } },
        minutos: function (n) { est.min = Math.max(5, Math.min(MAX, n)); pintar(); },
        destruir: function () { quitar.forEach(function (f) { f(); }); el.innerHTML = respaldo; el.classList.remove('es-montado'); el.removeAttribute('data-montado'); },
      };
    },
  };
})(window);
