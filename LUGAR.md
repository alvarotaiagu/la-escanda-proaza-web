# Lugar 3D · «De casa a casa por la Senda»

La senda (`data/lugar-senda.json`) y el módulo `lugar` de la sección `#lugar` (agente Lugar 3D, 2026-11-26).
Ficheros: `js/lugar.js` (plan B, datos y arranque; con `defer`), `js/lugar/escena.js` (la escena, módulo ES que se pide
con `import()`), `css/lugar.css`, `data/lugar-senda.json`, `data/lugar-escena.json`, `img/lugar/`,
`vendor/three-0.160.0.module.min.js`, `scripts/lugar-*` y `ref/raw/lugar-cache/` (caché de descargas, **114 MB**; no viaja:
que `ref/` siga fuera del repo o en `.gitignore`).

**Nadie ha visto el 3D pintado.** No se prueba con Playwright (reglas del PC): lo tiene que mirar Álvaro en su Chrome
(ver «Qué mirar»). Lo comprobado, en «Pruebas».

## La senda (`data/lugar-senda.json`) · la usan «Dos casas, una senda», el mapa, las distancias y el 3D

| Dato | Valor | De dónde sale |
|---|---|---|
| Casa de Villanueva | **43,271878, −6,000860 · 171 m** | centro del edificio del Catastro `D00108700TN59F`; cota del MDT05 |
| Casa de Proaza | **43,249914, −6,018259 · 204 m** | centro del edificio del Catastro `2231802QH4923S`; cota del MDT05 |
| `kmTotal` | **3,42 km** (3.419 m) de puerta a puerta | suma de la geometría de OSM (la ruta adelgazada suma lo mismo al metro) |
| por la propia Senda | 2,94 km (86 %) | vías de la relación 3728481 «Vía Verde Senda del Oso» de OSM |
| `minutosAPie` / `minutosEnBici` | **46 / 14 min** | a velocidad declarada, 4,5 y 15 km/h (no son de OSRM; lo dice `fuente.minutos`) |
| `ruta` | 386 puntos `[lon, lat, cota, km]` | ver abajo; ningún tramo de más de 10 m |
| cotas | de 171 a 203 m (+56 / −25 m) | MDT05 del IGN suavizado ±25 m: casi llana, como corresponde a una vía de tren |

### Cómo se localizaron las casas (las coordenadas de miscasasrurales, 43,1662 −5,7372, son falsas)

Punto de partida: los dos marcadores del mapa de **su propia web** (`p_contacto.php`: Villanueva 43,27214 −6,001194;
Proaza 43,249567 −6,0183), puestos a mano por ellos. Solo sirven para buscar alrededor: los dos caen en la calle, a
unos 40 m de cada casa. Luego, Catastro (INSPIRE BU y direcciones AD, y la consulta descriptiva `Consulta_DNPRC`),
ortofoto PNOA a 0,15 m/px y sus fotos de fachada:

- **Villanueva = `D00108700TN59F`** («LG Villanueva 87», uso **Ocio y Hostelería**, 3 plantas de 108-111 m², 330 m²,
  planta de 9,0 × 12,6 m). El Catastro no tiene nombres de calle en Villanueva (todo es «LG Villanueva»): la «Plaza de
  Ángel Fernández» de su dirección es la explanada que tiene al norte. Lo confirman: es el único edificio de uso
  hotelero de la plaza; en la ortofoto, tejado a cuatro aguas con la terraza de mesas de piedra y los plátanos al
  suroeste (la terraza de su foto `villanueva`); la caja de madera sobre el soportal mira al **suroeste** (rumbo
  225°), con la carretera a su derecha y el edificio de ladrillo a la izquierda, como en `villanueva` y `trasgu03`.
- **Proaza = `2231802QH4923S`** («BO El Puente 14»: bajo de **Ocio y Hostelería** de 123 m² y planta primera de
  vivienda de 138 m²). Su dirección es «C/ El Puente s/n»; el Catastro le da el **número 14** (el portal de la
  dirección AD, `Entrance`, es la puerta de la ruta). Lo confirman: el jardín de las **sombrillas** que se ve en la
  ortofoto al noreste de la casa (el de sus fotos `proaza` y `pison01`) y la fachada a la calle (rumbo 140°, sureste)
  con el muro de piedra del jardín a la derecha, como en `laescanda03`. Encaja también con el café-bar del bajo que
  cita miscasasrurales (que sigue **sin publicarse**: ver `DATOS`).

### La ruta

El camino más corto por las vías de OSM entre las dos puertas, con las de la relación de la Senda favorecidas (las
demás pesan ×2,5): sale del soportal de Villanueva, recorre 164 m de calle, 81 m de pista y **100 m de la carretera de
Trubia a Proaza** hasta coger la Senda en el puente metálico sobre el Trubia; 2,78 km de Senda por la orilla este, bajo
los cortados; y en Proaza deja la Senda en el puente de Barrio El Puente y sube 80 m de calle hasta la puerta. **No
pasa por el Puente Romano de Villanueva** (la Senda oficial da esa vuelta por el pueblo; desde esta casa es más corto
salir por la carretera). Si se prefiere que el paseo cruce el Puente Romano, se cambia el peso en
`scripts/lugar-senda.py` (unos 300 m más).

### Hitos (todos con su elemento de OpenStreetMap)

| km | cota | hito | fuente |
|---|---|---|---|
| 0,00 | 171 | Casa de Villanueva | Catastro |
| 1,00 | 190 | Area Recreativa Buyera (así, sin tilde, en OSM) | way 48490855, a 65 m |
| 1,29 | 194 | **Mojón del km 5 de la Senda** (cuenta desde Tuñón) | node 13167418401 (`highway=milestone`, `distance=5`), a 0 m |
| 1,64 | 198 | Cercado Osero | relation 11048334, a 55 m |
| 1,84 | 199 | Arroyo Serandi (pasa por debajo, en alcantarilla) | way 797089245 |
| 2,06 | 198 | Casa del Oso (al otro lado del río, a 440 m) | node 1077046436 |
| 2,39 | 198 | Torreón medieval (al otro lado del río, a 520 m) | node 1077026423 |
| 2,39 | 198 | Palacio de los González Tuñón (al otro lado, a 480 m) | way 797044007 |
| 3,36 | 196 | Puente sobre el río Trubia (49 m) | way 449770007 (la calle «Barrio El Puente»); el río, way 12780652 |
| 3,42 | 204 | Casa de Proaza | Catastro |

- **No hay túneles** entre las dos casas (los 12 de la línea están en otros tramos: Peñas Juntas, Teverga…).
- Los tres de «enfrente» llevan `detalle` («Al otro lado del río Trubia, a … m») y `aMetros`; el km es el del punto
  de la Senda más cercano. «Torreón medieval» es como lo llama OSM (la Torre de Proaza).
- Ningún ser mitológico va colocado en un sitio: no hay fuente que los sitúe.

### El ferrocarril (con fuente)

**Ferrocarril minero de Trubia a Quirós**: «El primero, que data de 1874, enlazaba las minas de hierro y carbón del
Valle de Quirós con la estación de Trubia», 30 km de vía de «poco corriente ancho 0,75 m», 12 túneles; cerró en
octubre de 1963 (las minas siguieron hasta 1992). Desde Caranga de Abajo salía un ramal a las minas de Teverga (10 km
más), explotado por la Sociedad Anónima Fábrica de Mieres. Fuente: Fundación de los Ferrocarriles Españoles,
[viasverdes.com · Senda del Oso · Historia del ferrocarril](https://viasverdes.com/itinerarios/senda-del-oso/historia-del-ferrocarril.asp).
Va en `ferrocarril` del JSON. (Algunas guías dicen «mediados del siglo XIX» o dan otras fechas: manda esta.)

## Qué hace el 3D

Un paseo que avanza con el scroll (escenario `position: sticky` en una pista de 560 vh, 480 en el móvil; sin GSAP ni
secuestro del scroll; botón **«Saltar el paseo»**, lo primero que encuentra el teclado, y «Ver el mapa»).

| Scroll | Cámara |
|---|---|
| 0 – 12 % | **Villanueva**: empieza en la terraza de mesas de piedra, a 2,2 m del suelo y 19 m de la casa, mirando la caja de madera (como su foto `villanueva`); se retira, sube por encima del tejado y se da la vuelta valle abajo |
| 12 – 90 % | **Sobre la Senda real**, km 0 → 3,42: va 95 m por detrás del punto actual y entre 33 y 75 m sobre él, mirando 170 m por delante. Trayectoria suavizada y calculada para que el monte nunca tape el punto de la Senda en el que se está |
| 90 – 100 % | **Proaza**: baja a la calle delante de la casona amarilla, a 2,6 m del suelo, mirando la fachada de las galerías (como `laescanda03`) |

- **Relieve** a escala real: MDT05 a **5 m** en una caja de 2,5 × 3,5 km alrededor de la Senda, **10 m** en el valle
  (4,5 × 6 km; 20 m en el móvil) y MDT25 a 250 m en un anillo de 36 km (las sierras). Malla en teselas de 250 m: 5 m
  junto a la Senda, 10, 25 y 50 al alejarse (en el móvil, 10, 25 y 50).
- **Ortofoto PNOA**: una base (4,4 m/px) y, según avanza la cámara, 19 bloques de 750 m a 0,73 m/px (1,46 en el
  móvil), de dos en dos; y la de cada casa a 0,31 m/px con los tejados borrados (los edificios van en 3D).
- **Las casas** (sencillas pero reconocibles; planta y orientación del Catastro, alturas, huecos y colores **a ojo de
  sus fotos**):
  - Villanueva: planta baja de mampostería caliza con el **soportal** (pilares, puerta y banco), dos plantas de revoco
    **rosa**, la **caja forrada de tablas de madera rojiza** con sus ventanas de cuarterones en la cara del suroeste,
    balcones de forja al sureste, chimenea de ladrillo, tejado a cuatro aguas con **canecillos**; delante, la terraza
    de lajas con cuatro mesas de piedra y dos plátanos (puestos a ojo de la ortofoto).
  - Proaza: casona **amarilla** de dos plantas, zócalo de piedra, soportal de pilares con rejas, imposta y recercos
    **verdes**, la **galería oscura** grande de cuarterones blancos, el balcón, tejado de teja a cuatro aguas con
    canalón blanco; a la derecha, el **muro de piedra del jardín** con la cancela, la barandilla blanca y las dos
    **sombrillas**.
  - Los vecinos de los dos pueblos (465 edificios del Catastro a menos de 230 m): volúmenes con su altura por plantas
    y el color de tejado de la ortofoto. La casa vecina de Proaza (`2231801`) va como volumen genérico.
- **La Senda**: cinta apoyada en la malla, lo andado en **oro** (`--oro`), lo que queda en claro, una marca en el
  punto actual y, en cada hito de la Senda, **un mojón** (poste de piedra con la cabeza en oro). El contador de km, el
  hito, «Siguiente: …, a 230 m» y la **tira** (los hitos como botones que llevan a su km) salen de
  `lugar-senda.json`: el 3D y la página dicen las mismas cifras. **Rótulos** HTML sobre el relieve (4 a la vez como
  mucho, 2 en el móvil, y solo si el monte no los tapa); los de «enfrente», en su sitio real.
- **El sol de ahora** (`Escanda.ahora()`, con `?fecha=` y `?hora=`): fórmulas de la NOAA (las de Camín de Muniellos,
  validadas allí contra JPL Horizons), cielo según la altura del sol, sol y luna dibujados, estrellas de noche y las
  ventanas de las dos casas encendidas (halo dibujado). **La sombra del relieve** se calcula en el navegador (rejilla
  de 360 × 480, 12,5 m; 180 × 240 en el móvil) solo cuando cambia el sol; el valle es hondo y estrecho: por la
  mañana y en invierno la Senda va en sombra mucho rato, y se ve. El mapa de sombras normal (±45 m) va en la casa que
  tiene cerca la cámara.

### Plan B (en el mismo hueco)

**El mapa del valle**: foto aérea del PNOA con el relieve sombreado (`img/lugar/mapa-senda.webp`, 900 × 1050, norte
arriba), con la Senda dibujada encima (lo recorrido en oro), las dos casas, los 8 hitos numerados, escala de 500 m y
el norte. Al lado: cuatro cifras (3,4 km · 46 min a pie · 14 en bici · 171 → 204 m), la regla **«Recorre la Senda»**
(con teclado: «km 1,65 · 198 m · en el Cercado Osero»; «pasado el Palacio…, a 560 m del Puente sobre el río Trubia»),
la lista de hitos (cada uno, un botón que lleva la regla a su km), el perfil pequeño (exagerado, y lo dice) y la frase
del cielo de ahora.

| Caso | Qué se ve |
|---|---|
| Escritorio con WebGL2 | la pista del 3D desde el principio; mientras carga, un aviso; se enseña cuando han llegado la base, la casa y la primera sombra (o a los 8 s) |
| Móvil (≤ 820 px o puntero grueso) o ahorro de datos | plan B + botón **«Ver el paseo en 3D»** (Three.js, la escena y el relieve no se piden hasta pulsar) |
| `prefers-reduced-motion`, `movimiento: false`, `densidad: 'sobria'`, sin WebGL2, `?sin-webgl` | plan B, sin botón |
| `navigator.webdriver` (Playwright) | plan B siempre; `?lugar=3d` lo fuerza (no usarlo con WebGL de verdad en pruebas) |
| Si falla la carga o se pierde el contexto | vuelve solo al plan B |
| Si no llegan los JSON | se queda el respaldo de Web a la vista (no se pinta un mapa vacío) |

## Para Web

1. **Cargar**: `css/lugar.css` en el `<head>` (comprobar que el `<link>` está; en `index.src.html` solo vi el
   `<script>`) y `js/lugar.js` con `defer`, después de `js/ahora.js` (ya está así). **Three.js no lo cargas tú**:
   `lugar.js` pide con `import()` `vendor/three-0.160.0.module.min.js` (copia propia de Three.js r160, MIT, 655 KB) y
   `js/lugar/escena.js` solo cuando hace falta. Sin import map, sin CDN, nada de fuera.
2. **Montar**: `Escanda.lugar.montar(el, { movimiento, densidad, webgl })` → `{ destruir(), estado(), ver3d(),
   verPlano(), irA(km) }`. `irA(km)` lleva el paseo (o la regla del mapa) a ese km.
3. **Clases**: la raíz es `.lugar-mod` y todo lo mío lleva prefijo `lugar__`. Tus `.lugar`, `.lugar__cab`,
   `.lugar__respaldo` y `.lugar__hitos` no chocan. El contenido del div (tu respaldo) se guarda y se repone al
   destruir.
4. **A sangre**: el módulo ocupa todo el ancho; el plan B y las fuentes se alinean solos con tu titular
   (`max-width: var(--ancho)`, `padding-inline: var(--gutter)`).
5. **Sticky**: `top: var(--lugar-arriba)`, que por defecto es tu `var(--cabecera)` (68 px). Ningún antepasado de
   `[data-modulo="lugar"]` puede llevar `overflow` (salvo el `overflow-x: clip` de `html` y `body`) ni
   `transform`/`filter`.
6. **Variables que lee** (las de `#lugar`): `--fondo`, `--superficie`, `--texto`, `--texto-suave`, `--oro` (la
   Senda, lo andado, la marca; se puede cambiar solo aquí con `--lugar-trazo`), `--oro-texto`, `--sobre-boton` (la
   letra sobre el oro), `--linea`, `--foco`, `--gutter`, `--ancho`, `--cabecera`, `--letra-titular`, `--letra-texto`,
   `--letra-cifras`. **Dentro del escenario del 3D** el texto es claro con velos sobre la imagen (no depende de la
   paleta).
7. **Las cifras**: usa `data/lugar-senda.json` para todo (3,42 km; 46 min a pie; 14 en bici; las coordenadas de las
   casas para «Qué hay alrededor» y el mapa). Ya puedes quitar `data/senda-provisional.json`. El texto del
   ferrocarril, con su fuente, está en `ferrocarril` (para tu `<!--ferrocarril-->` del subtítulo, si lo quieres).
8. **Privacidad**: el módulo no pide nada fuera de la web. Créditos a la vista en su pie: IGN (CC BY 4.0),
   OpenStreetMap (ODbL) y Catastro. Conviene repetirlos en el aviso legal / créditos del pie.
9. **Caché**: los `fetch` y el `import()` de la escena llevan la misma `?v=` que le ponga `versionar.mjs` a
   `js/lugar.js`. Esa huella es la de `lugar.js`: si se rehacen solo los JSON, las imágenes o `escena.js`, tocar
   `lugar.js` (o versionar también esos) para que Pages no sirva lo viejo.
10. **Peso**: con `defer` y la carga diferida, nada entra en el LCP.

| Qué | Peso |
|---|---|
| Plan B (`lugar.js` 36 KB, `lugar.css` 16 KB, los dos JSON 201 KB, el mapa 145 KB) | **~400 KB** (solo al acercarse a la sección) |
| 3D escritorio, antes de enseñarse (Three.js, escena, relieve a 10 y 5 m, base, lejos y la casa de Villanueva) | **1,90 MB** |
| 3D escritorio, todo el paseo (más 19 bloques de ~170 KB y la casa de Proaza, según avanza) | **4,94 MB** |
| 3D móvil, todo el paseo | **2,30 MB** |
| `img/lugar/` entero (49 ficheros: las dos calidades y el mapa) | 5,3 MB |
| `js/lugar/escena.js`, sin minificar | 64 KB |

## Datos (cómo se rehacen)

```
python -I -X utf8 scripts/lugar-senda.py    # casas (Catastro), OSM (la Senda y los hitos), MDT → data/lugar-senda.json
python -I -X utf8 scripts/lugar-datos.py    # alturas, ortofotos, edificios, la cinta, el raíl y el mapa → img/lugar/, data/lugar-escena.json
node scripts/lugar-prueba.mjs               # pruebas (ver abajo); --sin-navegador: solo las de Node
```

`scripts/lugar-comun.py` es el utillaje (sale del de Camín de Muniellos). User-Agent genérico `datos-mapa-script/1.0
(uso puntual)`, sin datos personales. Coordenadas locales en metros desde el centro de la caja de la ruta (43,26028,
−6,00955): x al este, z al sur, y = cota del MDT. Alturas en PNG RGB: `(R·256 + G) / 10 − 100` m. Si se cambia la caja
hay que borrar `ref/raw/lugar-cache/pnoa-b*.png`, `pnoa-base.png` y `pnoa-lejos.png` (los mosaicos se guardan por
nombre).

| Fuente | Servicio | Uso |
|---|---|---|
| MDT05 / MDT25 IGN | WCS `servicios.idee.es/wcs-inspire/mdt` | cotas de la ruta y relieve |
| PNOA | WMTS `www.ign.es/wmts/pnoa-ma` (z11, z15, z17, z18, z19, z20) | suelo, mapa del plan B, localizar las casas |
| Catastro | INSPIRE `wfsBU` (edificios) y `wfsAD` (direcciones), `Consulta_DNPRC` (usos) | las casas y los vecinos |
| OSM | API 0.6 `/map` (el corredor) y `/relation/3728481/full` | la Senda, puentes, mojón, áreas, nombres |
| viasverdes.com | página de historia | el ferrocarril |

El día de hacerlo **Overpass daba 502/504 en todos los espejos** (overpass-api.de, kumi, mail.ru, private.coffee):
los datos de OSM salen de la API principal.

## Pruebas

`node scripts/lugar-prueba.mjs` (servidor propio en el **8986**, un solo Chromium **con WebGL desactivado**
(`--disable-3d-apis`), 1280×800 y 390×844, escala 1; se cierra en `finally`; se niega a arrancar si hay otra prueba
de Playwright en marcha). Página de prueba: `scripts/lugar-prueba.html`. Comprueba:

1. **Node**: el sol (21-jun a mediodía: 70,17°), la frase del cielo, la interpolación del raíl, el hito de cada km y
   la sombra del relieve con un muro inventado.
2. **Datos**: el contrato de `lugar-senda.json`, las dos casas (Catastro y sin las coordenadas falsas), km
   crecientes, la suma de la ruta, ningún tramo de más de 10 m, de puerta a puerta, los minutos a velocidad
   declarada, hitos en orden con su elemento de OSM, el mojón y el puente, el ferrocarril con fuente, cotas, el raíl,
   la orientación de las casas, `img/lugar` sin ficheros de más y los pesos.
3. **Plan B** (escritorio y móvil): sin lienzo y sin pedir Three.js ni la escena; el mapa con la Senda, las casas y
   los hitos; cifras; la regla (km 1,65 → «en el Cercado Osero»; 2,8 → «pasado el Palacio…, a 5x0 m del Puente…»;
   al final, «en la casa de Proaza»); la lista; el cielo de `?fecha&hora`; créditos; sin scroll horizontal; sin
   errores; `destruir()`; las cotas de las casas leídas de los PNG que usa el 3D; y sin datos, sin mapa vacío.
4. **Escena con un `WebGLRenderer` falso** (Three.js real, no pinta): monta sin NaN ni índices fuera de rango; las
   piezas de las casas y los vecinos; el contador, el hito, los rótulos y la marca en cinco km del paseo, en el 0 y
   en el 1; la cinta apoyada en la malla; la cámara entre la terraza, la Senda y la calle de Proaza; el mapa de
   sombras que cambia de casa; la sombra del relieve (21-jun 13:30, 21-dic 16:20 y de noche); «Saltar el paseo» con
   teclado; fuera de pantalla no pinta; «Ver el mapa»; `destruir()`; y el móvil (plan B con botón, sin pedir nada
   hasta pulsar; después, relieve a 20 m y ortofotos pequeñas).
5. **Three.js de verdad contra un contexto WebGL de pega** (sin GPU y sin pintar): el `WebGLRenderer` auténtico
   recorre la escena de noche sin errores ni avisos, y se guarda el texto final de cada shader en
   `ref/raw/lugar-cache/shaders/` (cabecera, llaves, `#if`, la sombra del relieve en las dos luces direccionales).

Última pasada (2026-11-26, con el código final): **87 bien, 0 mal**. Datos de esa pasada: 494.000 triángulos y 92
llamadas en escritorio (237.000 en el móvil); 410 piezas en las dos casas y 465 vecinos; sobre la Senda la cámara va
entre 37 y 105 m del suelo; el 21-dic a las 16:20 (sol a 11,9°) el relieve deja al sol el 52 % de la escena; con el
WebGLRenderer de verdad contra el contexto de pega, 13 programas y 24 shaders distintos, sin avisos.

**No comprobado**: nada se ha pintado con WebGL. Los shaders están revisados como texto pero **no compilados**; ni las
casas vistas, ni las sombras en la escena, ni los colores, ni los fps.

## Rendimiento

Sin `transmission`, sin `RectAreaLight`, sin bloom (halos dibujados), colores en sRGB (`'#hex'`), **sin
`ShaderMaterial` propio** (el cielo es una cúpula con el degradado en los vértices; el único GLSL añadido son unas
líneas en el Lambert de Three.js), DPR ≤ 1,5 (1,25 en el móvil) con bajada automática (DPR 1; luego sin mapa de sombras
y DPR 0,8 si los fotogramas pasan de 30 ms), mapa de sombras solo junto a la casa que se tiene cerca y recalculado
solo si cambia el sol o la casa, **se pinta solo cuando algo cambia** y nada fuera de pantalla. Lo más caro: la malla
a 5 m junto a la Senda (si va justo, cambiar `PASOS` en `js/lugar/escena.js`) y la sombra del relieve, que ocupa el
hilo principal en tandas de 9 ms cada vez que cambia el minuto.

## Qué mirar (Álvaro, en su Chrome)

Servidor en la carpeta de la web (`python -m http.server 8986`) y abrir
**`http://localhost:8986/scripts/lugar-prueba.html?fps`** (solo el módulo) o la página de Web. Lo primero:

1. **Que se pinte** y la consola sin `Shader Error`. Con `?fps`: fps, calidad, DPR, altura de la cámara, triángulos,
   bloques cargados y el sol. Si la calidad baja sola a 1 o 2, va justo.
2. **Villanueva** (primer 12 % del scroll): desde la terraza, la caja de madera sobre el soportal de piedra, el rosa a
   la derecha con los balcones, las mesas de piedra y el plátano a la izquierda. Si sale al revés (la madera en otra
   cara) o algo no se parece, decirlo con una captura.
3. **El paseo**: que la cámara siga la Senda sin marearse ni meterse en el monte, que la cinta no se hunda ni flote,
   que los rótulos caigan en su sitio y que los mojones se vean (son pequeños: 1,6 m).
4. **Proaza** (último 10 %): la casona amarilla con la galería oscura, el verde, el muro del jardín y las sombrillas.
5. **La luz**: `?fecha=2026-12-21&hora=16:20` (el valle casi todo en sombra), `?hora=09:00` (la Senda a la sombra de
   los cortados), `?hora=13:00` y de noche `?hora=23:00` (estrellas, luna, ventanas encendidas).
6. **Móvil real**: el plan B, el botón «Ver el paseo en 3D», que el scroll no se trabe y que los botones no tapen el
   contador.
7. Si va a menos de 5 fps: Chrome sin aceleración por hardware (`chrome://settings/system`).

## Pendiente

- Que Álvaro lo vea pintado (nadie lo ha visto).
- Las alturas, huecos y colores de las casas, los plátanos y las sombrillas son a ojo de las fotos y de la ortofoto.
- La dirección de Proaza: ellos dan «C/ El Puente s/n» y el Catastro, «BO El Puente 14». Para la web no cambia nada.
- Decidir si el paseo debe cruzar el Puente Romano de Villanueva (la vuelta de la Senda oficial; ver «La ruta»).
