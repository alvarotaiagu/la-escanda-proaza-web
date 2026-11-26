/* La Escanda · «Elige fechas»: OCUPACIÓN REAL + precio con SUS tarifas + «Pedir por WhatsApp». Nada se simula.
   - Las noches libres y ocupadas de cada apartamento son las que devolvió su web en la última lectura
     (scripts/ocupacion.mjs → data/ocupacion.json → <script id="datos-reserva">), con la fecha y la hora a la vista.
   - Filtros: casa, personas y mascota (las mascotas, solo en Proaza). Sin apartamento elegido, cada día dice cuántos de
     los que encajan están libres esa noche.
   - Precio: temporada alta (1 jul a 31 ago y de Domingo de Ramos a Lunes de Pascua) o baja, noche a noche; cama
     supletoria y mascota, 5 € (se cuentan por noche: por confirmar); más de 7 noches, 10 % menos sobre el total.
   - Ellos solo reservan por teléfono: el botón abre WhatsApp con el mensaje escrito (apartamento, fechas, personas…).
     Esta web no envía ni guarda nada.
   Escanda.reserva.montar(el, { movimiento }) → { destruir(), apto(id), estado(), precio(id, a, b, extras) } */
(function (w) {
  'use strict';
  var E = (w.Escanda = w.Escanda || {});
  var MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  var DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
  var DIA = 864e5;
  var utc = function (iso) { var p = iso.split('-'); return Date.UTC(+p[0], +p[1] - 1, +p[2]); };
  var isoDe = function (t) { var d = new Date(t); return d.getUTCFullYear() + '-' + String(d.getUTCMonth() + 1).padStart(2, '0') + '-' + String(d.getUTCDate()).padStart(2, '0'); };
  var lista = function (a) { return a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' y ' + a[a.length - 1]; };
  var esc = function (s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;'); };
  var euros = function (v) { return (Math.round(v * 100) / 100).toFixed(2).replace('.', ',').replace(/,00$/, '').replace(/\B(?=(\d{3})+(?!\d))/g, '.'); };
  // Domingo de Pascua (algoritmo de Meeus/Jones/Butcher)
  function pascua(y) {
    var a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
    var h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
    var mes = Math.floor((h + l - 7 * m + 114) / 31), dia = ((h + l - 7 * m + 114) % 31) + 1;
    return Date.UTC(y, mes - 1, dia);
  }
  // ¿la noche que empieza el día t es de temporada alta?
  function esAlta(t) {
    var d = new Date(t), y = d.getUTCFullYear(), m = d.getUTCMonth();
    if (m === 6 || m === 7) return true;
    var p = pascua(y);
    return t >= p - 7 * DIA && t <= p + DIA;
  }
  E.esAlta = function (iso) { return esAlta(utc(iso)); };
  E.pascua = function (y) { return isoDe(pascua(y)); };

  var instancia = null, pendiente = null;
  E.reserva = {
    apto: function (id) { if (instancia) instancia.apto(id); else pendiente = id; },
    montar: function (el, op) {
      var nodo = document.getElementById('datos-reserva');
      if (!nodo) throw new Error('faltan los datos de la reserva');
      var D = JSON.parse(nodo.textContent), O = D.ocup, T = D.tarifas, A = D.apartamentos, K = D.contacto;
      if (!O || !O.apartamentos || !O.dias) throw new Error('sin lectura de ocupación: se quedan el teléfono y WhatsApp');
      var respaldo = el.innerHTML;
      var t0 = utc(O.desde), N = O.dias;
      var m = E.madrid ? E.madrid() : null;
      var hoy = m ? Date.UTC(m.anio, m.mes - 1, m.dia) : utc(isoDe(Date.now()));
      var idx = function (t) { return Math.round((t - t0) / DIA); };
      var libre = function (id, t) { var i = idx(t); return i >= 0 && i < N && O.apartamentos[id].libre.charAt(i) === '1'; };
      var porId = {}; A.forEach(function (a) { porId[a.id] = a; });
      var est = { casa: 'todas', personas: 2, mascota: false, cama: false, apto: null, llegada: null, salida: null, error: '', mes: null };
      var ultimo = t0 + (N - 1) * DIA;
      var primerMes = function () { var d = new Date(Math.max(hoy, t0)); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1); };
      var ultimoMes = function () { var d = new Date(ultimo); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1); };
      var masMes = function (t, n) { var d = new Date(t); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + n, 1); };
      est.mes = primerMes();
      var encaja = function (a) { return (est.casa === 'todas' || a.casa === est.casa) && a.personasMax >= est.personas && (!est.mascota || a.mascotas); };
      var candidatos = function () { return A.filter(encaja).filter(function (a) { return !est.apto || a.id === est.apto; }); };
      var libresNoches = function (a, ini, fin) { for (var t = ini; t < fin; t += DIA) if (!libre(a.id, t)) return false; return true; };
      var dibujo = function (a, alto) {
        var s = document.querySelector('.ficha--' + a.id + ' .ficha__dib svg');
        if (!s) return '';
        var c = s.cloneNode(true); c.setAttribute('height', alto); c.removeAttribute('width'); c.setAttribute('aria-hidden', 'true');
        return c.outerHTML;
      };

      function precio(a, ini, fin) {
        var n = Math.round((fin - ini) / DIA), na = 0;
        for (var t = ini; t < fin; t += DIA) if (esAlta(t)) na++;
        var nb = n - na, base = na * a.alta + nb * a.baja;
        var cama = est.cama ? T.camaExtra * n : 0, masc = est.mascota && a.mascotas ? T.mascota * n : 0;
        var bruto = base + cama + masc, dto = n > T.descuento.nochesMasDe ? bruto * T.descuento.porcentaje / 100 : 0;
        return { n: n, na: na, nb: nb, base: base, cama: cama, masc: masc, dto: dto, total: bruto - dto };
      }

      var leido = new Date(O.leido);
      var leidoTxt = leido.toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Madrid' }) + ' a las ' + leido.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Madrid' });
      var fechaLarga = function (t) { var d = new Date(t); return DIAS[d.getUTCDay()] + ' ' + d.getUTCDate() + ' de ' + MESES[d.getUTCMonth()]; };
      var ico = function (n, t) { return '<svg class="ico" width="' + t + '" height="' + t + '" aria-hidden="true" focusable="false"><use href="#i-' + n + '" width="' + t + '" height="' + t + '"/></svg>'; };

      el.innerHTML =
        '<p class="cal__leido"><b>Ocupación real</b>, leída de su propia web el <time datetime="' + esc(O.leido) + '">' + leidoTxt + '</time>. Puede haber cambiado: te lo confirman al pedirlo.</p>' +
        '<div class="cal__filtros">' +
          '<fieldset><legend>Casa</legend><div class="seg" role="group" aria-label="Casa"><button type="button" data-casa="todas" aria-pressed="true">Las dos</button><button type="button" data-casa="villanueva" aria-pressed="false">Villanueva</button><button type="button" data-casa="proaza" aria-pressed="false">Proaza</button></div></fieldset>' +
          '<div><span class="eti" id="cal-pers-eti">Personas</span><div class="paso" role="group" aria-labelledby="cal-pers-eti"><button type="button" id="cal-menos" aria-label="Una persona menos">' + ico('menos', 20) + '</button><output id="cal-pers" aria-live="polite">2</output><button type="button" id="cal-mas" aria-label="Una persona más">' + ico('mas', 20) + '</button></div></div>' +
          '<label class="casilla"><input type="checkbox" id="cal-mascota"> Con mascota</label>' +
        '</div>' +
        '<div class="cal__aptos" role="radiogroup" aria-label="Apartamento" id="cal-aptos">' +
          '<button type="button" role="radio" data-apto="" aria-checked="true">Cualquiera</button>' +
          A.map(function (a) { return '<button type="button" role="radio" data-apto="' + a.id + '" aria-checked="false">' + dibujo(a, 26) + esc(a.nombre) + '</button>'; }).join('') +
        '</div>' +
        '<div class="cal__nav"><button type="button" id="cal-ant" aria-label="Mes anterior">' + '<svg class="ico" width="22" height="22" aria-hidden="true" style="transform:scaleX(-1)"><use href="#i-flecha" width="22" height="22"/></svg>' + '</button><p id="cal-pista" aria-live="polite"></p><button type="button" id="cal-sig" aria-label="Mes siguiente">' + ico('flecha', 22) + '</button></div>' +
        '<div class="cal__meses" id="cal-meses"></div>' +
        '<ul class="leyenda" aria-hidden="true"><li><i></i>Libre (el número: cuántos de los que encajan)</li><li><i class="ocu"></i>Ocupado</li><li><i class="alta"></i>Temporada alta</li></ul>' +
        '<div class="cal__resumen" id="cal-resumen" aria-live="polite"></div>';
      el.classList.add('es-montado');
      var meses = el.querySelector('#cal-meses'), resumen = el.querySelector('#cal-resumen'), pista = el.querySelector('#cal-pista');
      var ant = el.querySelector('#cal-ant'), sig = el.querySelector('#cal-sig');
      var foco = null;

      function mesHtml(t) {
        var d = new Date(t), anio = d.getUTCFullYear(), mes = d.getUTCMonth(), n = new Date(Date.UTC(anio, mes + 1, 0)).getUTCDate();
        var hueco = (d.getUTCDay() + 6) % 7, h = '<div class="mes"><h4>' + MESES[mes] + ' de ' + anio + '</h4><div class="mes__dias">';
        ['L', 'M', 'X', 'J', 'V', 'S', 'D'].forEach(function (x) { h += '<span aria-hidden="true">' + x + '</span>'; });
        for (var k = 0; k < hueco; k++) h += '<span></span>';
        var cand = candidatos();
        for (var dia = 1; dia <= n; dia++) {
          var tt = Date.UTC(anio, mes, dia), cl = 'dia', eti = fechaLarga(tt), marca = '';
          if (tt < hoy) { cl += ' es-pasado'; eti += ': ya pasó'; }
          else if (idx(tt) >= N) { cl += ' es-fuera'; eti += ': sin datos de su web'; }
          else {
            var libres = cand.filter(function (a) { return libre(a.id, tt); });
            if (esAlta(tt)) { cl += ' es-alta'; eti += ', temporada alta'; }
            if (!libres.length) {
              var sale = cand.some(function (a) { return libre(a.id, tt - DIA); });
              cl += ' es-ocupado' + (sale ? ' es-sale' : '');
              eti += sale ? ': noche ocupada (se puede salir ese día)' : ': ocupado';
            } else {
              eti += ': libre ' + lista(libres.map(function (a) { return a.nombre; }));
              if (!est.apto) marca = '<span class="dia__n" aria-hidden="true">' + libres.length + '</span>';
            }
          }
          if (est.llegada === tt) { cl += ' es-llegada'; eti += '. Llegada'; }
          if (est.salida === tt) { cl += ' es-salida'; eti += '. Salida'; }
          if (est.llegada && est.salida && tt > est.llegada && tt < est.salida) cl += ' es-entre';
          h += '<button type="button" class="' + cl + '" data-f="' + isoDe(tt) + '" tabindex="-1" aria-label="' + esc(eti) + '">' + dia + marca + '</button>';
        }
        return h + '</div></div>';
      }
      function pintar(conFoco) {
        // el apartamento elegido sale de la lista si deja de encajar
        if (est.apto && !encaja(porId[est.apto])) est.apto = null;
        meses.innerHTML = mesHtml(est.mes) + (masMes(est.mes, 1) <= ultimoMes() ? mesHtml(masMes(est.mes, 1)) : '');
        ant.disabled = est.mes <= primerMes();
        sig.disabled = masMes(est.mes, 1) > ultimoMes();
        var b = (foco && meses.querySelector('[data-f="' + foco + '"]')) || meses.querySelector('.dia:not(.es-pasado):not(.es-fuera):not(.es-ocupado)') || meses.querySelector('.dia');
        if (b) { b.tabIndex = 0; foco = b.getAttribute('data-f'); if (conFoco) b.focus({ preventScroll: true }); }
        el.querySelectorAll('[data-casa]').forEach(function (x) { x.setAttribute('aria-pressed', String(x.dataset.casa === est.casa)); });
        el.querySelectorAll('#cal-aptos [data-apto]').forEach(function (x) {
          var id = x.dataset.apto, ok = !id || encaja(porId[id]);
          x.disabled = !ok;
          x.setAttribute('aria-checked', String((id || null) === est.apto));
          x.title = ok ? '' : (est.mascota && !porId[id].mascotas ? 'En Villanueva no se admiten mascotas' : 'Caben como mucho ' + porId[id].personasMax);
        });
        el.querySelector('#cal-pers').textContent = est.personas;
        el.querySelector('#cal-menos').disabled = est.personas <= 1;
        el.querySelector('#cal-mas').disabled = est.personas >= 4;
        el.querySelector('#cal-mascota').checked = est.mascota;
        pista.textContent = !est.llegada ? 'Elige el día de llegada' : !est.salida ? 'Ahora, el día de salida' : '';
        pintarResumen();
      }
      function waMensaje(a, p) {
        var anio = new Date(est.salida).getUTCFullYear();
        var t = 'Hola. Querría reservar el apartamento ' + a.nombre + ' (' + D.casas[a.casa] + ') del ' + fechaLarga(est.llegada) + ' al ' + fechaLarga(est.salida) + ' de ' + anio + ': ' + p.n + (p.n === 1 ? ' noche' : ' noches') + ', ' + est.personas + (est.personas === 1 ? ' persona' : ' personas') +
          (est.mascota && a.mascotas ? ', con mascota' : '') + (est.cama ? ', con cama supletoria' : '') + '. Según la web, sale por unos ' + euros(p.total) + ' €. ¿Está libre? Gracias.';
        return t;
      }
      function pintarResumen() {
        var h = '';
        if (est.error) h += '<p class="cal__error">' + esc(est.error) + '</p>';
        if (est.llegada && est.salida) {
          var n = Math.round((est.salida - est.llegada) / DIA);
          var libres = candidatos().filter(function (a) { return libresNoches(a, est.llegada, est.salida); });
          h += '<p class="cal__grande"><span class="cifra">' + n + '</span> ' + (n === 1 ? 'noche' : 'noches') + ', del ' + fechaLarga(est.llegada) + ' al ' + fechaLarga(est.salida) + '</p>' +
            '<div class="oferta__extras"><label class="casilla"><input type="checkbox" id="cal-cama"' + (est.cama ? ' checked' : '') + '> Cama supletoria (5 €)</label></div>';
          if (!libres.length) h += '<p>Esas noches no queda libre ninguno de los que encajan. Prueba con otras fechas, o pregunta: <a class="cifra" href="tel:' + K.tel + '">' + K.telTxt + '</a>.</p>';
          h += '<div class="oferta">' + libres.map(function (a) {
            var p = precio(a, est.llegada, est.salida), msg = waMensaje(a, p);
            var desg = (p.nb ? p.nb + ' × ' + a.baja + ' €' : '') + (p.nb && p.na ? ' + ' : '') + (p.na ? p.na + ' × ' + a.alta + ' € (alta)' : '') + (p.cama ? ' + cama ' + euros(p.cama) + ' €' : '') + (p.masc ? ' + mascota ' + euros(p.masc) + ' €' : '') + (p.dto ? ' − 10 % (más de 7 noches) ' + euros(p.dto) + ' €' : '');
            return '<div class="oferta__apto" data-oferta="' + a.id + '">' + (dibujo(a, 54) || '<span></span>') +
              '<h4>' + esc(a.nombre) + ' <small>' + esc(D.casas[a.casa]) + ' · hasta ' + a.personasMax + ' personas</small></h4>' +
              '<p class="oferta__total"><span class="cifra">' + euros(p.total) + ' €</span><small>en total, orientativo</small></p>' +
              '<p class="oferta__desglose">' + desg + '.' + (p.cama || p.masc ? ' Cama y mascota se cuentan por noche (por confirmar).' : '') + '</p>' +
              '<p class="oferta__acc"><a class="btn btn--principal" data-wa="' + a.id + '" href="https://wa.me/' + K.wa + '?text=' + encodeURIComponent(msg) + '" target="_blank" rel="noopener">' + ico('whatsapp', 22) + 'Pedir por WhatsApp<span class="vh"> el ' + esc(a.nombre) + ' (se abre en otra pestaña)</span></a>' +
              '<a class="btn btn--linea" href="tel:' + K.tel + '">' + ico('tel', 20) + '<span class="vh">Llamar al </span>' + K.telTxt + '</a>' +
              '<a class="btn btn--linea" href="mailto:' + K.correo + '?subject=' + encodeURIComponent('Reserva: ' + a.nombre) + '&body=' + encodeURIComponent(msg) + '">' + ico('correo', 20) + 'Correo</a></p></div>';
          }).join('') + '</div>' +
            '<p class="fino">El anticipo es del 30 % del total. No se envía nada desde aquí: el mensaje se abre en tu WhatsApp para que lo mandes tú.</p>' +
            '<button type="button" class="cal__limpiar" id="cal-limpiar">Cambiar las fechas</button>';
        } else if (est.llegada) {
          h += '<p>Llegada el <b>' + fechaLarga(est.llegada) + '</b>. Elige el día de salida.</p><button type="button" class="cal__limpiar" id="cal-limpiar">Empezar de nuevo</button>';
        } else {
          var c = candidatos();
          h += '<p>' + (c.length ? 'Encajan ' + (c.length === 1 ? 'uno: ' : c.length + ': ') + '<b>' + esc(lista(c.map(function (a) { return a.nombre; }))) + '</b>.' : 'No hay ninguno para ' + est.personas + ' personas' + (est.mascota ? ' con mascota' : '') + (est.casa !== 'todas' ? ' en ' + D.casas[est.casa] : '') + '.') + ' El mínimo de noches está por confirmar.</p>';
        }
        resumen.innerHTML = h;
      }
      function tocar(t) {
        est.error = '';
        var cand = candidatos();
        if (!est.llegada || est.salida || t <= est.llegada) {
          if (!cand.some(function (a) { return libre(a.id, t); })) {
            est.error = t < hoy ? '' : 'Esa noche no hay libre ninguno de los que encajan: no se puede llegar ese día.';
            est.llegada = est.salida = null; pintar(true); return;
          }
          est.llegada = t; est.salida = null;
        } else {
          var n = Math.round((t - est.llegada) / DIA);
          if (n > 30) est.error = 'Para más de 30 noches, pregúntales directamente.';
          else if (!cand.some(function (a) { return libresNoches(a, est.llegada, t); })) est.error = 'Entre esas fechas hay noches ocupadas en todos los que encajan: prueba otra salida o quita filtros.';
          else est.salida = t;
        }
        pintar(true);
      }

      var quitar = [];
      var oir = function (tg, ev, fn) { tg.addEventListener(ev, fn); quitar.push(function () { tg.removeEventListener(ev, fn); }); };
      oir(el, 'click', function (e) {
        var d = e.target.closest('.dia');
        if (d) { foco = d.getAttribute('data-f'); if (d.classList.contains('es-pasado') || d.classList.contains('es-fuera')) return; tocar(utc(foco)); return; }
        var c = e.target.closest('[data-casa]'); if (c) { est.casa = c.dataset.casa; est.error = ''; pintar(); return; }
        var a = e.target.closest('#cal-aptos [data-apto]'); if (a && !a.disabled) { est.apto = a.dataset.apto || null; est.error = ''; pintar(); return; }
        if (e.target.closest('#cal-menos')) { est.personas = Math.max(1, est.personas - 1); pintar(); return; }
        if (e.target.closest('#cal-mas')) { est.personas = Math.min(4, est.personas + 1); pintar(); return; }
        if (e.target.closest('#cal-ant') && !ant.disabled) { est.mes = masMes(est.mes, -1); foco = null; pintar(); return; }
        if (e.target.closest('#cal-sig') && !sig.disabled) { est.mes = masMes(est.mes, 1); foco = null; pintar(); return; }
        if (e.target.closest('#cal-limpiar')) { est.llegada = est.salida = null; est.error = ''; pintar(true); }
      });
      oir(el, 'change', function (e) {
        if (e.target.id === 'cal-mascota') { est.mascota = e.target.checked; if (est.mascota && est.casa === 'villanueva') est.casa = 'todas'; pintar(); }
        if (e.target.id === 'cal-cama') { est.cama = e.target.checked; pintarResumen(); var c2 = el.querySelector('#cal-cama'); if (c2) c2.focus(); }
      });
      oir(meses, 'keydown', function (e) {
        var d = e.target.closest('.dia');
        if (!d) return;
        var paso = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
        if (!paso) return;
        e.preventDefault();
        var t = utc(d.getAttribute('data-f')) + paso * DIA;
        if (t < Math.max(hoy, t0) || t > ultimo) return;
        var iso = isoDe(t);
        if (!meses.querySelector('[data-f="' + iso + '"]')) {
          var otro = masMes(est.mes, paso > 0 ? 1 : -1);
          if (otro < primerMes() || otro > ultimoMes()) return;
          est.mes = otro;
        }
        d.tabIndex = -1; foco = iso; pintar(true);
      });

      var api = {
        apto: function (id) {
          var a = porId[id]; if (!a) return;
          est.casa = 'todas'; if (est.personas > a.personasMax) est.personas = a.personasMax; if (est.mascota && !a.mascotas) est.mascota = false;
          est.apto = id; est.error = '';
          if (est.llegada && est.salida && !libresNoches(a, est.llegada, est.salida)) est.llegada = est.salida = null;
          pintar();
        },
        estado: function () { return { casa: est.casa, personas: est.personas, mascota: est.mascota, apto: est.apto, llegada: est.llegada ? isoDe(est.llegada) : null, salida: est.salida ? isoDe(est.salida) : null, error: est.error, mes: isoDe(est.mes), candidatos: candidatos().map(function (a) { return a.id; }) }; },
        precio: function (id, a, b, ex) { var g = { cama: est.cama, mascota: est.mascota }; est.cama = !!(ex && ex.cama); est.mascota = !!(ex && ex.mascota); var p = precio(porId[id], utc(a), utc(b)); est.cama = g.cama; est.mascota = g.mascota; return p; },
        libre: function (id, iso) { return libre(id, utc(iso)); },
        destruir: function () { quitar.forEach(function (f) { f(); }); el.classList.remove('es-montado'); el.removeAttribute('data-montado'); el.innerHTML = respaldo; instancia = null; },
      };
      instancia = api;
      pintar();
      if (pendiente) { api.apto(pendiente); pendiente = null; }
      el.setAttribute('data-montado', '');
      return api;
    },
  };
})(window);
