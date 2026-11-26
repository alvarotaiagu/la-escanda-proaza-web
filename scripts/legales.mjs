/* Genera los *.src.html de las páginas legales y el 404 con una plantilla común (receta de Muniellos).
   Uso: node scripts/legales.mjs  (después, node construir.mjs)
   Titular: el de ref/DATOS-ESCANDA.md (data/escanda.json). Solo castellano; noindex en todas. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const D = JSON.parse(fs.readFileSync(path.join(RAIZ, 'data/escanda.json'), 'utf8'));
const T = D.titular, C = D.contacto;
const TEL = `<a href="tel:${C.telefono.tel}">${C.telefono.texto}</a>`;
const CORREO = `<a href="mailto:${C.correo}">${C.correo}</a>`;
const WEB = `<a href="${D.web}">laescanda.com</a>`;

const TITULAR = `<dl>
  <dt>Titular</dt><dd>${T.nombre}</dd>
  <dt>NIF</dt><dd>${T.nif}</dd>
  <dt>Domicilio</dt><dd>${T.domicilio}</dd>
  <dt>Nombre comercial</dt><dd>${D.nombre}</dd>
  <dt>Teléfono</dt><dd>${TEL}</dd>
  <dt>Correo</dt><dd>${CORREO}</dd>
  <dt>Registros de turismo</dt><dd>${D.casas.proaza.registro} (Proaza: Mesoria y Pisón) · ${D.casas.villanueva.registro} (Villanueva: Nuberu, Trasgu, Cuélebre y Xana)</dd>
</dl>
<p class="aviso">Por revisar con la casa antes de publicar: esta web es una propuesta que nadie ha encargado todavía; los datos del titular son los del aviso legal de su web actual.</p>`;

const paginas = {
  'aviso-legal': {
    titulo: 'Aviso legal',
    cuerpo: `
<p>En cumplimiento del artículo 10 de la Ley 34/2002, de Servicios de la Sociedad de la Información y de Comercio Electrónico (LSSI-CE), estos son los datos del titular de esta web:</p>
${TITULAR}
<h2>Uso de la web</h2>
<p>Esta web informa sobre ${D.nombre}: seis apartamentos rurales en dos casas del valle del Trubia (Asturias), en Proaza y en Villanueva de Santo Adriano.</p>
<p>${C.reservas} El calendario de «Elige fechas» enseña la ocupación que devolvió la web de la casa en la última lectura, con su fecha y su hora a la vista, y calcula un precio orientativo con las tarifas que publica la casa. No reserva nada: el botón «Pedir por WhatsApp» abre WhatsApp con un mensaje escrito para que lo envíes tú. La reserva existe cuando la casa la confirma.</p>
<h2>Propiedad intelectual</h2>
<p>Los textos entre comillas, las fotos, los dibujos de los cuatro seres y el logotipo son de ${D.nombre} y se toman de su web (${WEB}). Los seres y el logotipo están pasados a vector a partir de sus dibujos, sin cambiarlos.</p>
<p class="aviso">Por confirmar con la casa: el uso de sus fotos y dibujos, y pedirle las fotos originales.</p>
<p>El trazado de la Senda del Oso, los sitios y las rutas son de OpenStreetMap (© colaboradores de OpenStreetMap, ODbL, <a href="https://www.openstreetmap.org/copyright">openstreetmap.org/copyright</a>), con el enrutador OSRM. Las casas se han situado con la cartografía de la Dirección General del Catastro y la ortofoto del Instituto Geográfico Nacional; el relieve y las alturas son del Modelo Digital del Terreno del IGN («© Instituto Geográfico Nacional», CC BY 4.0). La historia del ferrocarril de la Senda, de la Fundación de los Ferrocarriles Españoles (viasverdes.com).</p>
<p>Las letras Dosis y Lexend se usan con su licencia libre (SIL Open Font License) y van alojadas en esta misma web. Los iconos son de Phosphor Icons (licencia MIT).</p>
<h2>Responsabilidad</h2>
<p>Los enlaces a otros servicios (WhatsApp, Google Maps, YouTube, su web actual) llevan a terceros con sus propias condiciones. Los tiempos por carretera son orientativos y el precio que calcula el calendario, también: el definitivo lo da la casa.</p>
<h2>Ley aplicable</h2>
<p>Estas condiciones se rigen por la ley española.</p>`,
  },
  privacidad: {
    titulo: 'Política de privacidad',
    cuerpo: `
<h2>Responsable</h2>
${TITULAR}
<h2>Qué datos tratamos y para qué</h2>
<p>Los que nos das al escribirnos, al llamarnos o al mandarnos un WhatsApp: nombre, teléfono, correo, las fechas, cuántos venís y lo que quieras contarnos. Los usamos para contestarte y gestionar tu reserva.</p>
<p>Al alojarte, la ley obliga a registrar los datos de los viajeros y comunicarlos a las autoridades (Real Decreto 933/2021).</p>
<h2>El calendario de la web</h2>
<p>El calendario no guarda ni envía nada: funciona en tu navegador con una copia de la ocupación. «Pedir por WhatsApp» abre WhatsApp con un mensaje escrito; solo nos llega si tú lo envías, y entonces WhatsApp lo trata con su propia política de privacidad.</p>
<h2>Base legal y plazos</h2>
<p>La base es tu consentimiento al escribirnos, la gestión de la reserva que pides y, para el registro de viajeros, una obligación legal. Los datos se guardan mientras dura la relación y, después, el tiempo que exige la ley.</p>
<h2>Con quién se comparten</h2>
<p>Con nadie, salvo lo que obliga la ley (el registro de viajeros).</p>
<h2>Tus derechos</h2>
<p>Puedes pedir el acceso, la rectificación, la supresión, la oposición, la limitación o la portabilidad de tus datos escribiendo a ${CORREO} o llamando al ${TEL}. Si crees que no se han respetado, puedes reclamar ante la Agencia Española de Protección de Datos (<a href="https://www.aepd.es">aepd.es</a>).</p>
<h2>Lo que guarda esta web en tu navegador</h2>
<p>Una sola cosa: <code>escanda-cookies</code> en el almacenamiento local, para recordar que ya has visto el aviso de cookies. Más detalles en <a href="cookies.html">cookies</a>.</p>`,
  },
  cookies: {
    titulo: 'Política de cookies',
    cuerpo: `
<p>Esta web no usa cookies propias de análisis ni de publicidad.</p>
<h2>Lo que se guarda en tu navegador</h2>
<ul>
  <li><b>escanda-cookies</b> (almacenamiento local): recuerda que has visto el aviso, para no enseñártelo en cada visita. Es técnica y no caduca sola; puedes borrarla desde tu navegador.</li>
</ul>
<h2>Servicios de terceros</h2>
<ul>
  <li><b>Google Maps</b>: el mapa de «Cómo llegar» solo se carga si pulsas «Ver el mapa con las dos casas». A partir de ese momento, Google puede poner sus cookies.</li>
  <li><b>YouTube</b>: su vídeo solo se carga si pulsas «Ver su vídeo», desde youtube-nocookie.com (el modo de privacidad mejorada de YouTube). Al reproducirlo, Google puede poner sus cookies.</li>
  <li><b>WhatsApp</b>: los enlaces abren WhatsApp en otra pestaña o en la aplicación; hasta que los pulsas, no se carga nada suyo.</li>
</ul>
<h2>Las letras, los dibujos, el calendario y el 3D</h2>
<p>Las letras, los seres, el candil de la portada, la rosa de minutos, el calendario y la escena de la Senda se sirven desde esta misma web y se dibujan en tu navegador: no ponen cookies.</p>
<p>Puedes volver a ver el aviso desde «Preferencias de cookies», en el pie de la página.</p>
<p class="aviso">Por revisar: si la escena en 3D de «De casa a casa por la Senda» pide datos a otro servicio, añadirlo aquí (ver LUGAR.md).</p>`,
  },
  accesibilidad: {
    titulo: 'Declaración de accesibilidad',
    cuerpo: `
<p>El titular se compromete a que esta web sea accesible conforme a la norma UNE-EN 301 549 (nivel AA de las WCAG 2.1).</p>
<h2>Situación de cumplimiento</h2>
<p class="aviso">Por completar tras la revisión de accesibilidad previa a la publicación.</p>
<p>La web se ha construido para poder usarse entera con el teclado y con lector de pantalla: contrastes de al menos 4,5:1 en el texto, foco visible, textos alternativos en las fotos, los cuatro seres de la portada como enlaces, el calendario con flechas y la lista de sitios de «Qué hay alrededor» como botones. El candil de la portada y la rosa de minutos son un apoyo: la información está también en el texto y en tablas. Si tu sistema pide reducir el movimiento, la portada enseña a los cuatro seres a la vez, quietos.</p>
<h2>Contenido de terceros</h2>
<p>El mapa de Google, el vídeo de YouTube y WhatsApp no dependen de esta web: su accesibilidad es la de sus servicios.</p>
<h2>Contacto</h2>
<p>Si encuentras una barrera, llama al ${TEL} o escribe a ${CORREO}. Te daremos la información en un formato accesible.</p>`,
  },
};

const cabeza = (titulo) => `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="robots" content="noindex, nofollow">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${titulo} · La Escanda</title>
<link rel="stylesheet" href="css/fuentes.css">
<link rel="stylesheet" href="css/base.css">
<link rel="stylesheet" href="css/legal.css">
<link rel="icon" href="marca/favicon.svg" type="image/svg+xml">
<link rel="icon" href="marca/favicon-32.png" sizes="32x32" type="image/png">
</head>`;
const MARCA = `<a class="legal-marca" href="./" aria-label="La Escanda, apartamentos rurales: a la portada"><!--marca--></a>`;

for (const [nombre, p] of Object.entries(paginas)) {
  fs.writeFileSync(path.join(RAIZ, `${nombre}.src.html`), `${cabeza(p.titulo)}
<body>
<!--sprite-->
<header class="legal-cab noche">
  <div class="env">
    ${MARCA}
    <a class="volver" href="./">Volver a la portada</a>
  </div>
</header>
<main class="legal">
  <div class="env">
    <h1>${p.titulo}</h1>
${p.cuerpo}
  </div>
</main>
<footer class="legal-pie">
  <div class="env">
    <a href="aviso-legal.html">Aviso legal</a>
    <a href="privacidad.html">Privacidad</a>
    <a href="cookies.html">Cookies</a>
    <a href="accesibilidad.html">Accesibilidad</a>
  </div>
</footer>
</body>
</html>
`);
  console.log(`${nombre}.src.html`);
}
// el 404: el valle de noche y el trasgu («el duende travieso», su frase), que ha cambiado la página de sitio
fs.writeFileSync(path.join(RAIZ, '404.src.html'), `${cabeza('Página no encontrada')}
<body class="no-hay noche">
<!--sprite-->
  <main class="no">
    <div class="no__dibujo"><svg viewBox="0 0 250 205" width="250" height="205" aria-hidden="true" focusable="false"><use href="#ser-trasgu" width="250" height="205"/></svg></div>
    <h1>Algún trasgu ha cambiado esta página de sitio</h1>
    <p>La página que buscas no existe o ya no está aquí. Las dos casas siguen en su sitio, en la Senda del Oso.</p>
    <p class="no__acc"><a class="btn btn--principal" href="./#reservar">Ver fechas</a><a class="btn btn--linea" href="./">Volver a la portada</a></p>
  </main>
</body>
</html>
`);
console.log('404.src.html');
