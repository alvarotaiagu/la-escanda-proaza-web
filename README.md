# La Escanda · «Los seres del valle»

Propuesta de web para **Apartamentos Rurales La Escanda**: seis apartamentos en dos casas del valle del Trubia
(Asturias) unidas por la Senda del Oso. En **Villanueva** (Santo Adriano), Nuberu, Trasgu, Cuélebre y Xana, con nombre
de ser mitológico; en **Proaza**, Mesoria y Pisón, con nombre de la cultura de la escanda. No la han encargado. Una sola
página (`index.html`) más legales y 404. **En local, sin publicar y sin commits.** `noindex, nofollow` en todas las
páginas. Solo castellano.

Encargo: `ENCARGO.md`. Datos: `ref/DATOS-ESCANDA.md` → `data/escanda.json` (lo que no está ahí, en `PENDIENTES.md`).
El 3D («De casa a casa por la Senda») y `data/lugar-senda.json` son del agente Lugar 3D: sus notas, en
[`LUGAR.md`](LUGAR.md).

## El concepto

**Los seres del valle.** Su web dice que «hubo un tiempo en que los habitantes del concejo no solo eran humanos». La
portada lo hace literal: la foto real del valle, en penumbra de pizarra (el fondo de sus dibujos), y un **candil** que
alumbra donde pones el ratón o el dedo. Con la luz aparecen, en oro, **los cuatro seres de sus dibujos**, escondidos
en el paisaje: el Nuberu en el cielo entre las cumbres, el Cuélebre en la peña, el Trasgu en el prado junto a la casa y
la Xana abajo, en la ribera del río. Cada uno dice su frase (la de su dibujo) y lleva a su apartamento.

- **Los seres y el logo están calcados** de sus PNG (`scripts/seres.py`: ×4, color más cercano de los tres de la marca,
  potrace), no redibujados: oro sobre pizarra, blanco en ojos y dientes. Comprobación lado a lado en
  `ref/raw/seres-comprobacion.png` y `ref/raw/logo-comprobacion.png`.
- **El candil se repite donde significa algo**: en «Qué hay alrededor» la misma luz crece con los minutos de coche que
  tienes y enciende lo que alcanza.
- **El pie cierra el objeto**: el tejado del logo cobija a los cuatro seres y a las dos espigas (Mesoria y Pisón llevan
  cada uno una espiga del logo): los seis apartamentos bajo el mismo techo.

Lectura de diseño (`design-taste-frontend`): página de alojamiento para quien decide y reserva, con lenguaje de cuento
de marca (oro sobre pizarra) y de dato (personas, euros, minutos, noches libres reales). Diales 7 / 6 / 4. **Dos
superficies de un solo sistema** (decisión del encargo): la **noche del cuento** (portada, Villanueva, la Senda y el
pie) y el **día del grano** (las casas, Proaza, alrededor, reservar y contacto). Una sola escala de esquinas: 10 px,
como el canto de sus tarjetas.

### Las letras (autoalojadas en `fuentes/`, SIL OFL; `scripts/fuentes.py`)

- **Dosis** (600-800): redondeada y estrecha como «LA ESCANDA» de su logo. Titulares, nombres y cifras.
- **Lexend** (300-500): texto. Ancha y muy legible, contrapeso de la Dosis.

Las dos tienen €, ñ, tildes, ¡ ¿ y « ». Ninguna estaba en la cartera (lo comprueba `verificar.mjs`). Dos letras, no tres.

### Los colores (`css/base.css`; `node scripts/paleta.mjs`: todas las parejas llegan a su mínimo)

| Uso | Color |
|---|---|
| Marca: pizarra y oro, **medidos en sus PNG** | `#2E343E` (46, 52, 62) · `#C28D2C` (194, 141, 44) |
| Día: fondo / tramo alterno / cajas | `#EFEADD` (harina y paja de escanda) · `#E5DECB` · `#F7F4EB` |
| Día: texto / secundario | `#2E343E` (la pizarra como tinta, 10,4:1) · `#575C64` |
| Oro como texto sobre claro | `#7A5410` (5,6:1; el de la marca da 2,45:1 y no sirve para texto) |
| Botón del día | pizarra con letra clara (11,4:1) |
| Noche: fondo / texto / secundario | `#2E343E` · `#F2EDE1` · `#BFC2C6` |
| Oro como texto sobre pizarra | `#DDAA4A` (5,9:1; el de la marca da 4,26:1) |
| Botón de la noche | el oro de la marca con letra `#1F242B`: 5,3:1 WCAG, pero APCA Lc 45, justo: va en seminegrita. El blanco sobre el oro da mejor APCA pero no llega a 4,5:1 |

Ningún texto se apaga con opacidad: se apaga con color. La portada lleva un velo de pizarra a la izquierda, bajo el
texto: con la penumbra más floja encima, el titular aguanta 6:1 aunque detrás haya cielo blanco.

## La foto de portada (medida, no a ojo)

`scripts/nitidez.py` mide las 36 `img_backgrounds_*` (detalle a escala completa frente a la mitad; ≲ 0,5 = ampliada):
`ref/raw/nitidez.json`. Las de paisaje: actividades_entorno 0,77 · contacto 0,72 · **laescanda01 0,70** (zonas
0,69-0,83: el detalle es parejo en toda la foto) · nuberu01 0,68 · mesoria04 0,65.

**Va `laescanda01`**: es la foto de portada de su propia web, nítida en toda su superficie y tiene lo que piden los
seres: cielo entre dos cumbres, peñas de caliza, un prado con casas y la ribera arbolada del fondo del valle.

- `actividades_entorno` (embalse con piraguas) es más nítida y tiene agua, pero **no se ha podido comprobar que sea de
  la zona** (parece Valdemurio; no hay foto con la que compararla): fuera, como pide el encargo. A PENDIENTES.
- **Ninguna foto nítida suya enseña el río**: la Xana va en la ribera arbolada del fondo, donde corre el Trubia.
- En el móvil la foto se recorta (`--fx: .466`) y cada ser tiene su sitio para ese recorte, también sobre algo real
  (el Cuélebre pasa a la peña de la izquierda): `PORTADA` en `construir.mjs`, `xm/ym/hm`.

## Las secciones

1. **Portada** (`js/candil.js`, `Escanda.candil`). Titular «Hubo un tiempo en que en este valle no solo vivían
   humanos», una frase, «Ver fechas» y «Los apartamentos», y el **cuaderno**: los cuatro, en gris hasta que los
   encuentras («Has encontrado 2 de 4…»; con los cuatro: «Los cuatro viven en Villanueva: elige el tuyo»).
   **Gesto**: con ratón, la luz sigue al puntero; con el dedo, se agarra la llama y se arrastra, un toque en la foto
   lleva la luz allí y un barrido horizontal la mueve (`touch-action: pan-y` en la foto, `none` solo en la llama: el
   scroll vertical sigue siendo de la página). Sin puntero, la luz **deambula de ser en ser**, y vuelve a hacerlo tras
   15 s quieto. Con teclado, cada ser es un enlace: al enfocarlo la luz va a él. **Con movimiento reducido o sin JS**:
   los cuatro a la vista, quietos, y la foto con un velo ligero.
2. **Dos casas, una senda**: las dos fachadas grandes; entre ellas, el **trazado real** de la Senda de puerta a puerta
   (de `lugar-senda.json`), que se dibuja al llegar, con 3,42 km, 46 min a pie y 14 en bici (a velocidad declarada,
   y se dice), y su frase «Nosotros solo nos hemos ocupado de puertas adentro…». Su vídeo, solo al pulsar.
3. **El cuento, en Villanueva** (noche): cuatro pestañas con los seres; la ficha de cada uno con su dibujo y su frase,
   **cifras grandes** (personas, dormitorios, baños, desde X €), servicios con icono propio (adaptado en el Nuberu,
   baño propio en la Xana, hidromasaje, terraza), «Qué tiene dentro», su foto grande y la **galería por estancias**
   (índice que marca la que se ve). Sin JS, las cuatro fichas seguidas.
4. **El grano, en Proaza** (día): Mesoria y Pisón lado a lado, cada uno con una espiga del logo; mirador, balcón,
   bañera de hidromasaje, jardín común y **mascotas admitidas** (5 €). Qué es un pisón, con su fuente (Universidad de
   Oviedo). La mesoria no se explica: no hay fuente buena (PENDIENTES).
5. **De casa a casa por la Senda** (`#lugar`): el 3D de Lugar. Respaldo de la Web: el perfil de la senda (cotas del MDT)
   con sus 10 hitos y el ferrocarril minero de Trubia a Quirós (1874-1963, viasverdes.com).
6. **Qué hay alrededor** (`js/rosa.js`, `Escanda.rosa`): la **rosa de minutos**. La casa de la que sales en el centro;
   cada sitio en su **rumbo real** (norte arriba) y a la distancia de sus **minutos de coche** (OSRM, escala de raíz
   cuadrada). «Desde Villanueva / Desde Proaza» recoloca todo; el deslizador (o «10 min», «Media hora», «Una hora»)
   hace crecer la luz y enciende lo que alcanza en el dibujo y en la lista. Al elegir un sitio: minutos y km desde las
   dos casas, carreteras y «Cómo ir» en Google Maps. La Senda del Oso y el Desfiladero de las Xanas, destacados (las
   xanas dan nombre al desfiladero y al apartamento; nada más inventado). Sin JS, la tabla con las dos casas.
   No se parece a Muniellos (mapa con relieve y regla), ni a Alba ni a Carloto.
7. **Elige fechas** (`js/reserva.js`, `Escanda.reserva`): **ocupación real** de los seis, leída de su web, con la
   fecha y la hora de la lectura a la vista. Filtros (casa, personas, mascota); sin apartamento elegido, cada día dice
   cuántos de los que encajan están libres. Al elegir llegada y salida: los libres esas noches, cada uno con su
   **precio** con sus tarifas (temporada noche a noche, Semana Santa calculada, cama supletoria, mascota, −10 % con más
   de 7 noches) y **«Pedir por WhatsApp»** con el mensaje escrito (apartamento, casa, fechas, noches, personas, extras y
   el precio), más teléfono y correo. Al lado, sus condiciones reales y lo que está por confirmar.
8. **Cómo llegar y contacto**: las dos casas con su registro, teléfono, WhatsApp y correo, y el mapa de Google con las
   dos casas (la ruta a pie entre ellas) solo al pulsar.
9. **Pie** (noche): el tejado del logo con los cuatro seres y las dos espigas, que se encienden uno a uno al llegar;
   registros AT AS 146 y AT AS 384, créditos y legales.

Legales (`scripts/legales.mjs`) con el titular de DATOS. 404: «Algún trasgu ha cambiado esta página de sitio», con el
Trasgu.

## Datos (cómo se rehacen)

```
python -I -X utf8 scripts/nitidez.py   # nitidez de las 36 fotos de fondo → ref/raw/nitidez.json
python -I -X utf8 scripts/seres.py     # los cuatro seres y el logo, calcados → partes/seres.svg, partes/logo.svg
python -I -X utf8 scripts/fotos.py     # img/fotos/ (WebP y JPG, nunca amplía) + img/og.jpg
python -I -X utf8 scripts/fuentes.py   # fuentes/ + css/fuentes.css
python -I -X utf8 scripts/marca.py     # favicons y manifest
node scripts/iconos.mjs                # Phosphor «light» (MIT) → partes/iconos.html
node scripts/ocupacion.mjs             # ocupación REAL de su web → data/ocupacion.json (58 peticiones, 1,5 s entre cada una)
node scripts/distancias-rutas.mjs      # sitios (OSM por id) y rutas OSRM desde las dos casas → data/distancias.json
node scripts/legales.mjs               # *.src.html de las legales y el 404
node scripts/paleta.mjs                # contraste (sale con 1 si algo no llega)
node construir.mjs                     # partes + datos → *.html; versionar.mjs pone ?v=<huella>
node verificar.mjs                     # Playwright, puerto 8985 (o PUERTO=…)
```

- **Ocupación** (`scripts/ocupacion.mjs`): el mismo POST de su página de reservas (`comprova_dates.php`, solo lectura),
  en 53 ventanas de 7 noches, con UA de navegador genérico y sin datos de nadie. Antes, prueba qué significa
  «Ocupado»: noche a noche y con una ventana más ancha; sale «todas las noches» (si no, el script no escribe nada).
  «Parcialmente ocupado» trae la lista de noches y se reconstruye noche a noche.
- **La senda y las casas**: `data/lugar-senda.json` (Lugar 3D; casas sobre el Catastro). De ahí salen los km de «Dos
  casas», el dibujo, el respaldo de `#lugar`, el km de la Casa del Oso y la Torre desde la Senda y el origen de las rutas
  de «Qué hay alrededor»: no puede haber dos cifras para la misma senda.
- **Distancias: solo OSRM**, desde las dos casas. Sitios comprobados en OSM (2026-11-26): Área recreativa Las Xanas,
  Santo Adriano de Tuñón, Casa del Oso, Torreón de Proaza, Bandujo (su iglesia), Museo Etnográfico de Quirós, Colegiata
  de San Pedro de Teverga, Parque de la Prehistoria, Cueva Huerta, Pola de Somiedo, Oviedo, Gijón, Cudillero y el
  aeropuerto. El Ecomuséu de La Ponte no está en OSM: fuera (PENDIENTES).

## Fotos (regla dura del encargo)

- **Suyas** (`ref/origen/web/`): `laescanda01` (portada), `trasgu03` y `laescanda03` (las fachadas), y una de ambiente
  por apartamento (`nuberu04`, `trasgu02`, `cuelebre01`, `xana01`, `mesoria03`, `pison02`). Las que van a 1600 px o más
  tienen nitidez ≥ 0,68.
- **Galerías por estancia**: sus miniaturas de 513×264, a ese tamaño (nunca ampliadas). `data/fotos.json` queda listo
  para los originales.
- **Fuera**: las `img_actividades_*` (de terceros) y la del embalse (sin comprobar). Ninguna foto con personas.
- Sin fotos de Wikimedia: no ha hecho falta (el paisaje de la Senda lo pone el 3D).

## Módulos y contrato

| Módulo | Agente | Hueco | Ficheros |
|---|---|---|---|
| `candil` | Web | `#escena` (respaldo: los cuatro a la vista) | `js/candil.js` |
| `lugar` | Lugar 3D | `#lugar [data-modulo="lugar"]` (respaldo: el perfil de la senda) | `js/lugar.js`, `js/lugar/`, `css/lugar.css`, `img/lugar/`, `data/lugar*.json`, `vendor/` |
| `rosa` | Web | `[data-modulo="rosa"]` (respaldo: la tabla) | `js/rosa.js` |
| `reserva` | Web | `[data-modulo="reserva"]` (respaldo: WhatsApp y teléfono) | `js/reserva.js` |

`Escanda.<mod>.montar(el, { movimiento, densidad, webgl })` → `{ destruir() }`. `main.js` monta el candil al cargar y
el resto al acercarse (900 px); si un módulo falla, vuelve su respaldo. `js/ahora.js` va el primero:
`Escanda.ahora()` con `?fecha=` y `?hora=`. Eventos: `escanda:resize` (resizes de verdad, no la barra del móvil) y
`escanda:densidad`. La Web no carga Three.js. Sin GSAP ni Lenis. `versionar.mjs` mete en la huella de `js/lugar.js`
sus JSON, sus imágenes y `js/lugar/` (LUGAR.md, «Para Web» 9).

## Mando de densidades (solo con `?revision`)

`index.html?revision` enseña «Versión: **Candil** / **Sobria**» abajo a la izquierda (se aparta mientras está el aviso
de cookies). Sin `?revision` no existe.

- **Candil** (cargada): la portada con la penumbra y el juego, los seres en las fichas y en las pestañas.
- **Sobria**: la portada con los cuatro a la vista y sin juego, las fichas con las cifras en grande en lugar del
  dibujo, y **añade** la tabla «Los seis, de un vistazo» (casa, personas, dormitorios, baños, tarifas, mascotas).

### Receta de borrado (antes de enseñársela a la casa como web suya)

1. `partes/cabeza.html`: borrar desde `// MANDO DE MAQUETA` hasta `// fin del MANDO DE MAQUETA`.
2. `partes/pie.html`: borrar desde `<!-- MANDO DE MAQUETA` hasta `<!-- fin del MANDO DE MAQUETA -->`.
3. `js/main.js`: borrar el bloque `/* ============ 12. MANDO DE MAQUETA` … `/* fin del MANDO DE MAQUETA */`.
4. `css/estilos.css`: borrar desde `/* MANDO DE MAQUETA` hasta `/* fin del MANDO DE MAQUETA */`.
5. `node construir.mjs && node verificar.mjs` (el bloque 1 comprueba esta receta sobre copias en memoria).

## Nivel (§5 bis) y «no repetir» (§3 bis)

- **Fórmula rota**: sin cortina, sin pila sticky, sin marquesina, sin cursor propio, sin letra a letra, sin botones
  magnéticos y sin GSAP ni Lenis. **Pieza propia**: el candil que descubre a los seres calcados de sus dibujos (y su
  luz, repetida en la rosa de minutos).
- **Gesto táctil del hero**: agarrar la llama y arrastrarla; tocar para llevar la luz; barrer en horizontal.
- **El objeto se completa en el pie**: el tejado del logo reúne a los cuatro seres y a las dos espigas.
- **Foco con forma propia**: el tejado del logo, a dos aguas, sobre un marco alrededor de lo enfocado.
- **Menú §5 bis**: inactividad (a los 15 s quieto, la luz vuelve a deambular de ser en ser) y dato real más allá del
  horario (la ocupación leída de su web).

`node ../plantillas-negocios-web/scripts/repeticion.mjs ../la-escanda-proaza-web` (2026-11-26): en las últimas diez
webs no domina ninguna pieza (serif editorial 2/10). «la-escanda-proaza-web usa: ninguna del kit (crema + acento
chillón: crema #EFEADD, acento tranquilo)» → **Repite 0 de las dominantes (tope 2)**.

## Rendimiento

Medido el 2026-11-26 en `verificar.mjs` (bloque 13: 412×915, escala 1, CPU ×4, 4G lenta 1,6 Mb/s y 150 ms, movimiento
reducido, 3D servido vacío): **LCP 3,56 s** (la foto del valle, `valle-1280.webp`, 229 KB) y **una tarea larga al
cargar, de 75 ms**; 672 KB transferidos al cargar. **INP sin medir.** En un móvil de verdad (DPR 2-3) se pide la de
1920 (438 KB). La parte de la Web no tiene canvas ni WebGL: el candil es un degradado CSS que se mueve con un rAF solo
mientras la luz se desplaza, se para fuera de pantalla y, si los cuadros pasan de 40 ms, pinta uno sí y uno no. El 3D
tiene su presupuesto en `LUGAR.md`. `index.html` pesa ~200 KB (65 KB de los seres y 24 KB del logo, en vector).

## Verificación

`node verificar.mjs` (2026-11-26, puerto 8985). **Primera pasada completa: 171 bien, 3 mal** (antes, otra de 154 bien
que destapó el fallo gordo: el enlace de cada ser en la portada llevaba el mismo id que su `<symbol>`, `ser-nuberu`, y
el `<use>` no pintaba nada; ahora es `hallar-nuberu`). Los tres fallos que quedaban eran de la web: un selector del
foco nombraba `.mando` fuera de su bloque (la receta de borrado dejaba rastro) y, en el móvil, la Xana pisaba el
arranque del texto. Arreglados y **repetidos los bloques afectados (1, 2, 9, 11 y 12): 115 bien, 0 mal**. Cuatro
comprobaciones mal escritas se corrigieron en la propia prueba (entre ellas, el precio esperado de la Xana a caballo de
temporada: dos noches en baja y una en alta, 375 €).
Catorce bloques: archivos, textos, fotos, datos y contrato; portada quieta a cinco tamaños; dos casas y vídeo;
Villanueva (pestañas, fichas, galerías, «Ver fechas»); Proaza y el hueco del 3D; la rosa de minutos; reservar
(ocupación real, temporadas, precios, filtros, WhatsApp); contacto, mapa y cookies; móvil; sin JS, legales y 404; foco
y contraste medido en la página; el mando; rendimiento; y, con movimiento, el candil con ratón, dedo (toques reales por
CDP) y teclado, y el pie.

## Qué mirar en Chrome

**Nadie ha visto la web pintada**: las pruebas miden comportamiento, no aspecto (sin capturas, por las reglas del PC). Que
pasen no dice que se vea bien. Lo único mirado a ojo: la comparación de los calcos con sus PNG.

1. **La portada**: que cada ser quede bien puesto (el Nuberu en el cielo entre las cumbres, el Cuélebre en la peña de
   la derecha, el Trasgu en el prado, la Xana en la ribera) y que la penumbra no se coma la foto. Mover el ratón despacio
   y probar en el móvil (agarrar la llama).
2. **El velo de la izquierda** bajo el titular: que no se note como una mancha.
3. **Las pestañas de Villanueva**: que el oro apagado de las no elegidas no parezca un error.
4. **Las galerías por estancia**: las fotos son pequeñas (513 px); que no desentonen al lado de la foto grande.
5. **La rosa de minutos**: que los nombres cercanos (Las Xanas, Tuñón, la Casa del Oso, la Torre) no se monten.
6. **El calendario**: elegir fechas en el Pisón, marcar cama y ver el mensaje de WhatsApp.
7. **El pie**: el tejado con los seis debajo.
8. `?revision` → **Sobria**. Y el **foco** con Tab (el tejadito sobre lo enfocado).

## Las pruebas y el PC

Antes de cada pasada se comprobó que no hubiera otro `chrome-headless-shell` en marcha. **La primera pasada se lanzó
con otra prueba de otra sesión corriendo** (la orden contaba los procesos pero no esperaba al resultado: dio 4 y
la prueba arrancó igual; fallo mío): una vez y sin WebGL. Las siguientes esperaron a que no hubiera ninguna.

## Decisiones tomadas (y por qué)

- **Portada con `laescanda01`** y no la del embalse: ver «La foto de portada».
- **La foto empieza bajo la cabecera** (no por detrás): el Nuberu está en la cumbre, arriba del todo.
- **Los seres van en una capa propia**, con la misma geometría que la foto, por encima del velo y de la penumbra: la luz
  los enciende con su opacidad y el velo del texto no los apaga.
- **Botón de la noche en el oro de la marca** con letra de pizarra (no un oro oscurecido con letra blanca): es como van
  sus tarjetas. Pasa WCAG; APCA justo, por eso en seminegrita.
- **WhatsApp** con el +34 667 029 814 de su web; **cama supletoria y mascota, por noche** (dicho en el desglose).
- **Sin opiniones, sin confitería, sin explicar la mesoria, sin el Ecomuséu**: no hay dato comprobado.
- **Sin control de paleta ni modo oscuro del sistema**: ver PENDIENTES.
