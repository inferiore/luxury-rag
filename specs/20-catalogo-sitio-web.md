# Spec 20 — Catálogo del sitio web desde el administrador de tours

## Estado
Implementado (2027-01-01). Entrega cambiada a archivo compartido en la VM
(2027-01-02): ya no hay commit en GitHub ni token.

## Objetivo

Que los tours del administrador (spec 15, tabla `productos`) sean la fuente
del catálogo público del sitio: la app genera `catalogo.json` (el JSON que ya
existía en `website/catalogo.json`, con la misma estructura) y lo publica en
una carpeta de la VM que el nginx del sitio sirve como `/website/catalogo.json`. Las páginas `website/cartagena.html`,
`website/medellin.html` y `website/catalogo.html` se generan desde ese JSON en
el navegador, conservando su diseño y la impresión a PDF.

## Decisiones (de Eder)

| Tema | Decisión |
|---|---|
| Fuente | Solo tours **activos**. Lista blanca de campos: nunca salen neto, costo del muelle, operador/proveedor ni claves internas de la metadata (`catalog_id`…). |
| Formato | El `website/catalogo.json` existente (meta + destinations[] con products[]). Se agregan solo dos campos opcionales (ver abajo). |
| Entrega | **Archivo compartido en la VM** (no commit en GitHub): la app y el sitio corren en la misma VM, así que no hace falta un Personal Access Token que crear y mantener. La app escribe `catalogo.json` en `/srv/luxury/catalogo/` y el sitio lo muestra al instante, sin deploy. |
| Respaldo | El `website/catalogo.json` del repo del sitio queda como respaldo inicial / fallback (nginx lo sirve mientras no haya nada publicado) y como fuente del seed de rag (`catalogo.snapshot.ts`). No se sincroniza con lo publicado. |
| Historial | Tabla `catalogo_publicaciones` (fecha, quién, sha256, tamaño, tours); no guarda el JSON. |
| Alcance en el sitio | Páginas de catálogo de Cartagena, Medellín y el hub de destinos. |

## Formato del JSON

Igual al existente. Por producto, en este orden: `id` (= slug), `name`,
`price_cop`, `price_unit` (metadata, default `COP / persona`), `price_options?`,
`description {es,en}`, `highlights`, `includes`, `not_includes` (`{es[],en[]}`;
listas vacías en vez de `null`), `embarkation? {es,en}` (se omite si no hay),
`upsell?`, `images` (las del propio sitio como ruta relativa a `website/`,
p. ej. `images/catalogo/pao-pao-1.webp`; las externas tal cual).

Campos nuevos, opcionales (no rompen al seed `scripts/generate-catalogo-snapshot.ts`
ni a `catalogToProductoRows`):

- `price_usd` (número): `productos.precio_dolar` si no es null.
- `schedules` (`[{ start: "HH:MM", end?: "HH:MM" }]`): horario del tour. Los
  tours duplicados por horario (spec 15: mismo destino, nombre y precio, p. ej.
  `citytour` y `citytour-tarde`) salen como **un solo producto** con varios
  horarios (el `id` es el del primero).

Orden: destinos y productos en el orden del JSON actual (snapshot
`src/database/seeds/catalogo.snapshot.ts`); tours nuevos al final de su destino
(por fecha de creación y slug); destinos nuevos al final con
`catalog_page: null`, `images_dir: null`. `meta.source` = "Administrador de
tours (rag.luxuryhorizon.lat)". El archivo se serializa con 2 espacios y salto
de línea final.

Verificado con los 29 productos de producción (lectura): el resultado es igual
al `catalogo.json` original salvo `meta.source` y los `schedules`.

## Backend

- `productos/catalogo/productos-a-catalogo.ts`: `productosACatalogo(productos)`
  (pura), `productoACatalogProduct`, `toCatalogImage`, `serializarCatalogo`.
- `productos/catalogo/catalogo-archivo.publisher.ts`: `verificarCarpeta()`
  (existe, es carpeta, R/W), `leerActual()` y `publicar(contenido)`. Compara el
  JSON parseado con el `catalogo.json` actual: si es igual → `sin-cambios` (no
  escribe ni registra). Si cambió, escritura **atómica**: archivo temporal
  `.catalogo.json.<pid>.<rand>.tmp` en la MISMA carpeta (modo 0644, `fsync`) +
  `rename` sobre `catalogo.json`; nginx nunca ve un archivo a medias. Si algo
  falla se borra el temporal y responde 503. **No crea la carpeta**: si falta
  el montaje, 503 en vez de escribir dentro del contenedor.
- `productos/catalogo/catalogo-publicacion.entity.ts` +
  `catalogo-publicaciones.repository.ts` (`registrar`, `findUltima` con el
  usuario).
- `productos/catalogo/catalogo.service.ts`: `generar()`, `estado()`,
  `publicar(usuario)`. Si el archivo se escribió pero falla el registro en la
  tabla, igual responde `publicado` (con `publicacion: null`) y lo anota en el
  log: el sitio ya muestra la versión nueva.
- `ProductosRepository.findActivos()`.

| Método | Ruta | Acceso | Respuesta |
|---|---|---|---|
| GET | `/productos/catalogo.json` | admin | El catálogo (vista previa / descarga) |
| GET | `/productos/catalogo/estado` | admin | `{ disponible, motivo, ultimaPublicacion }` |
| POST | `/productos/catalogo/publicar` | admin | 200 `{ estado: 'publicado' \| 'sin-cambios', productos, publicacion }`; 503 si la carpeta no existe o no se puede escribir (mensaje claro) |

`ultimaPublicacion` / `publicacion`: `{ publicadoAt, publicadoPor: { id, nombre } | null, tours, bytes, hash }`
(en `sin-cambios`, `publicacion` es la última registrada).
Las rutas fijas se declaran antes de `/:id`.

### Tabla `catalogo_publicaciones`

Migración portable `1798678000000-CreateCatalogoPublicaciones` (API de esquema
de TypeORM): `id` uuid, `publicado_at` (timestamptz/timestamp, default now),
`publicado_por` uuid nullable → `usuarios.id` **ON DELETE SET NULL**, `hash`
varchar(64) (sha256 hex), `tamano_bytes` int, `cantidad_tours` int. Índice por
`publicado_at`. Verificada en SQLite (sql.js) y Postgres 16.

### Carpeta compartida (VM `web-luxury`)

| Dónde | Ruta | Modo |
|---|---|---|
| Host | `/srv/luxury/catalogo/` (root:root, 0755; el archivo queda 0644) | — |
| `rag-app` | `/app/catalogo-publicado` (`docker-compose.vm.yml`) | lectura/escritura (rag corre como root) |
| Sitio (`luxuryhorizon-website-1`) | `/srv/catalogo-publicado` (`docker-compose.yml` del sitio) | solo lectura |

Se monta la **carpeta**, no el archivo: el `rename` cambia el inodo y un
montaje de archivo suelto seguiría viendo la versión vieja.

### Variables

| Variable | Default | Uso |
|---|---|---|
| `CATALOG_PUBLISH_DIR` | dev: `rag/storage/catalogo-publicado` (en `.gitignore`; créala para probar). Docker: `/app/catalogo-publicado` | Carpeta donde se escribe `catalogo.json`. Si no existe o no se puede escribir → botón deshabilitado con la explicación y `POST` 503. |

Sin secrets de GitHub: se quitaron `GITHUB_CATALOG_TOKEN`, `CATALOG_REPO` y
`CATALOG_PATH` (config, validación, compose, `.env.example` y `deploy.yml`).

## Frontend (app)

Pestaña Tours, solo admin: "Ver JSON del catálogo" (abre la vista previa) y
"Publicar catálogo en el sitio" (confirmación → `POST`; publica al instante y
muestra "Publicado: el sitio ya muestra la versión nueva" o "Sin cambios").
Debajo, "Última publicación: dd/mm/aaaa hh:mm por <nombre> (N tours)" (hora de
Colombia) o, si nunca se ha publicado, que el sitio muestra el JSON del repo.
Si la carpeta no está disponible el botón queda deshabilitado con el motivo.
`api/productos.ts`: `getCatalogoEstado`, `publicarCatalogo`, `catalogoJsonUrl`;
`lib/tours.ts`: `mensajePublicacion`, `motivoSinPublicar`,
`fechaHoraColombia`, `textoUltimaPublicacion`.

## Sitio (repo luxuryhorizon)

nginx sirve `/website/catalogo.json` (y `/catalogo.json` en
`catalogo.luxuryhorizon.lat`, cuyo root es `website/`) desde
`/srv/catalogo-publicado/catalogo.json` si existe; si no, cae al
`website/catalogo.json` de la imagen (location nombrada). Ese archivo lleva
`Cache-Control: no-cache` (ubicación exacta: no le aplica la caché de
`.js/.css`). `catalogo-render.js` no cambió: sigue pidiendo `catalogo.json`
relativo a la página.

`website/catalogo-render.js` (sin dependencias, sin paso de build) hidrata el
HTML hecho a mano con el JSON (`fetch('catalogo.json', { cache: 'no-cache' })`):

- Tour ausente del JSON (inactivo) → se ocultan su página y su entrada del índice.
- Nombre, precio (y el índice), USD si viene `price_usd` (si cambia el precio
  COP sin `price_usd` se quita el USD desactualizado), "Qué incluye", "No
  incluye" (conserva la etiqueta en negrita, p. ej. "Notas:"), punto de
  encuentro, destacados (`data-hl`) e imágenes.
- Si el texto del JSON es igual al del HTML se conserva el marcado original.
  Un campo vacío en el JSON conserva lo del diseño. Actualiza también el
  diccionario es/en de cada página.
- Tour nuevo sin página → página estándar (diseño de Pao Pao) antes de la
  contraportada; no se agrega al índice (el índice tiene un diseño fijo A4).
- La descripción (page-label), el upsell y las opciones de precio de las
  páginas existentes son parte del diseño y no se tocan.
- Sin JSON (archivo local, error) → la página queda tal cual.

Por qué en el navegador y no un generador en el build: el sitio es estático en
nginx sobre una e2-micro (no hay Node en la imagen del sitio), el botón solo
publica un archivo y nginx lo sirve al instante sin deploy; el HTML del repo
sigue siendo la fuente del diseño y la impresión (Cmd+P) usa el DOM ya
hidratado.

## Pruebas

Backend (Jest, todo mockeado): mapper (round-trip de los 29 productos contra el
snapshot, lista blanca, agrupación por horario, inactivos, orden de nuevos y
destinos nuevos), publicador de archivo sobre un directorio temporal (escritura
atómica con inodo nuevo y sin temporales, modo 0644, sin cambios, JSON actual
inválido, carpeta sin configurar / inexistente / no escribible → 503, fallo del
rename → 503 y temporal borrado), servicio (registro con usuario, sin cambios,
fallo del historial), repositorio de publicaciones, migración, controlador
(roles, usuario actual, orden de rutas), configuración y validación de env.
Frontend (Vitest): `api/productos` y `lib/tours`.
Sitio: `node --test tests/*.test.js` (funciones puras de `catalogo-render.js`)
y revisión visual antes/después con puppeteer.
