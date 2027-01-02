# Spec 20 — Catálogo del sitio web desde el administrador de tours

## Estado
Implementado (2027-01-01)

## Objetivo

Que los tours del administrador (spec 15, tabla `productos`) sean la fuente
del catálogo público del sitio: la app genera `website/catalogo.json` (el JSON
que ya existía, con la misma estructura) y lo publica en el repo del sitio
(`inferiore/luxuryhorizon`). Las páginas `website/cartagena.html`,
`website/medellin.html` y `website/catalogo.html` se generan desde ese JSON en
el navegador, conservando su diseño y la impresión a PDF.

## Decisiones (de Eder)

| Tema | Decisión |
|---|---|
| Fuente | Solo tours **activos**. Lista blanca de campos: nunca salen neto, costo del muelle, operador/proveedor ni claves internas de la metadata (`catalog_id`…). |
| Formato | El `website/catalogo.json` existente (meta + destinations[] con products[]). Se agregan solo dos campos opcionales (ver abajo). |
| Entrega | La app hace commit del archivo en `main` del repo del sitio (API de contenidos de GitHub) solo si el contenido cambió; el deploy del sitio (push a main) lo lleva a producción. |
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
- `productos/catalogo/github-catalog.publisher.ts`: `GET /repos/{repo}/contents/{path}?ref=main`
  (sha + contenido) y `PUT` con `{ message: "chore: actualizar catálogo desde el administrador de tours", content (base64), branch: "main", sha }`.
  Compara el JSON parseado: si es igual responde `sin-cambios` sin commit.
  404 en el GET = se crea el archivo. Errores: sin token → 503; 401/403 → 502
  con explicación del permiso; 409/422 (sha cambió) → 409; otros / red → 502.
  Timeout 15 s.
- `productos/catalogo/catalogo.service.ts`: `generar()`, `estado()`, `publicar()`.
- `ProductosRepository.findActivos()`.

| Método | Ruta | Acceso | Respuesta |
|---|---|---|---|
| GET | `/productos/catalogo.json` | admin | El catálogo (vista previa / descarga) |
| GET | `/productos/catalogo/estado` | admin | `{ configurado, repo, path }` |
| POST | `/productos/catalogo/publicar` | admin | 200 `{ estado: 'publicado' \| 'sin-cambios', repo, path, commitUrl?, productos }` |

Las rutas fijas se declaran antes de `/:id`.

### Variables

| Variable | Default | Uso |
|---|---|---|
| `GITHUB_CATALOG_TOKEN` | vacío | Fine-grained PAT con **Contents: read/write** solo sobre el repo del sitio. Vacío → botón deshabilitado y `POST` 503. |
| `CATALOG_REPO` | `inferiore/luxuryhorizon` | `owner/nombre` (validado). |
| `CATALOG_PATH` | `website/catalogo.json` | Ruta del archivo en el repo. |

Opcionales en `env.validation`, en `docker-compose.yml`, `.env.example` y como
secrets de GitHub en `deploy.yml` (se escriben en el `.env` del servidor).

## Frontend (app)

Pestaña Tours, solo admin: "Ver JSON del catálogo" (abre la vista previa) y
"Publicar catálogo en el sitio" (confirmación → `POST`; muestra "publicado" o
"ya está al día"). Sin token el botón queda deshabilitado con la explicación.
`api/productos.ts`: `getCatalogoEstado`, `publicarCatalogo`, `catalogoJsonUrl`;
`lib/tours.ts`: `mensajePublicacion`, `motivoSinPublicar`.

## Sitio (repo luxuryhorizon)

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
publica un archivo y el deploy del sitio (`git pull && docker compose up -d
--build`) lo refleja sin pasos extra; el HTML del repo sigue siendo la fuente
del diseño y la impresión (Cmd+P) usa el DOM ya hidratado.

## Pruebas

Backend (Jest, todo mockeado): mapper (round-trip de los 29 productos contra el
snapshot, lista blanca, agrupación por horario, inactivos, orden de nuevos y
destinos nuevos), publicador con `fetch` mockeado (archivo existente, sin
cambios, 404, conflicto de sha, permisos, red), servicio, controlador (roles,
orden de rutas), repositorio, configuración y validación de env.
Frontend (Vitest): `api/productos` y `lib/tours`.
Sitio: `node --test tests/*.test.js` (funciones puras de `catalogo-render.js`)
y revisión visual antes/después con puppeteer.
