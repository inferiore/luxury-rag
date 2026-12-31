# Spec 12 — Clientes, productos y módulo de cotización/itinerario

## Objetivo

Herramienta interna para armar cotizaciones/itinerarios:

1. Buscar un **cliente** por nombre o número de identificación (desplegable con búsqueda).
2. Buscar **productos/tours** por nombre; al seleccionarlo se carga su información y precio.
3. Editar por línea **cantidad, fecha y precio unitario**; los totales se recalculan.
4. Guardar la cotización y **enviarla por email** (Resend) con el **PDF
   adjunto**, o descargar ese PDF desde la app.

## Modelo de datos

Las migraciones usan la API de esquema de TypeORM (`Table`, `TableColumn`,
`TableForeignKey`, `TableIndex`) en lugar de SQL crudo, para que el esquema sea
portable entre motores (Postgres/Supabase, MySQL, SQLite…). La única diferencia
por motor es el tipo de `metadata` (`jsonb` en Postgres, `json` en el resto).
Para quien prefiera un cliente SQL (DBeaver, psql, el editor de Supabase) existe
el equivalente en `db/sql/12-cotizaciones.sql`.

### `clientes`

| Columna | Tipo | Notas |
|---|---|---|
| id | uuid PK | |
| nombres_apellidos | varchar(200) | requerido, indexado |
| telefono | varchar(30) | requerido, formato `+<indicativo> <número>` (ej. `+57 3001234567`) |
| email | varchar(200) | opcional |
| ciudad | varchar(120) | opcional |
| tipo_identificacion | varchar(20) | `CC`, `CE`, `TI`, `PASAPORTE`, `NIT`, `PPT`, `DNI`, `OTRO` |
| numero_identificacion | varchar(30) | requerido, indexado |
| created_at / updated_at | timestamp | |

Único: (`tipo_identificacion`, `numero_identificacion`).

### `productos`

Columnas relacionales = columnas de la hoja "Servicios" del Excel:

| Excel | Columna | Origen en `catalogo.json` |
|---|---|---|
| Club de playa | `nombre` | `name` |
| Neto | `neto` | — (null, se completa a mano) |
| Costo del muelle | `costo_muelle` | — (null) |
| Precio al público | `precio_publico` | `price_cop` |
| Precio Dollar | `precio_dolar` | — (null) |
| Descripción | `descripcion` | `description.es` |
| Lugar de embarque | `lugar_embarque` | `embarkation.es` |
| Lugar | `destino` | `destinations[].name` |

Más `id`, `slug` (único, = `id` del JSON), `moneda` (`COP`), `activo`, timestamps,
y `hora_inicio` / `hora_fin` ("HH:MM", ver spec 15: un tour con varios
horarios se duplica, p. ej. `citytour` y `citytour-tarde`).

**`metadata` (json)** — contenido de catálogo que no se usa para filtrar ni calcular:
`catalog_id`, `price_unit`, `description_en`, `embarkation_en`, `highlights`
(es/en), `includes` (es/en), `not_includes` (es/en), `images` (URLs absolutas),
`price_options`, `upsell`.

La carga inicial sale de `src/database/seeds/catalogo.snapshot.ts` (copia de
`website/catalogo.json`; se regenera con `npm run catalogo:snapshot`).

### `cotizaciones` / `cotizacion_items`

`cotizaciones`: `numero` (int único, consecutivo), `tipo` (`cotizacion` |
`itinerario`), `estado` (`borrador` | `enviada`), `cliente_id` (FK), `moneda`,
`fecha_emision`, `subtotal`, `descuento`, `total`, `observaciones`,
`enviada_at`, `enviada_a`, `pdf_path`, `pdf_hash`, `pdf_generated_at`
(referencia al último PDF, ver "PDF").

`cotizacion_items`: `cotizacion_id` (FK cascade), `producto_id` (FK set null,
opcional), `orden`, `nombre` (copia del nombre del producto), `descripcion`,
`fecha_servicio`, `hora_inicio`, `hora_fin` (copia editable del horario del
producto, spec 16), `cantidad`, `precio_unitario`, `subtotal`.

El nombre y el precio se **copian** en la línea: cambiar el precio del producto
después no altera cotizaciones ya emitidas.

Totales siempre calculados en el backend: `subtotal línea = cantidad × precio`,
`total = max(0, Σ subtotales − descuento)`.

## Seguridad

Los datos de clientes son personales. Las rutas `/clientes`, `/productos` y
`/cotizaciones` exigen el scope `quotes` (decorador `@RequireScope('quotes')`,
`ScopeGuard`). `api_clients` gana la columna `scopes`; el seed crea el cliente
`cotizaciones-admin` con ese scope. La key de `demo-frontend` (pública en el
bundle) **no** tiene acceso. El frontend pide la key de cotizaciones al usuario
y la guarda en `localStorage` del navegador; nunca va en el bundle.

## API

| Método | Ruta | Descripción |
|---|---|---|
| GET | `/clientes?search=` | Hasta 20 clientes por nombre o nº de identificación |
| GET | `/clientes/listado?search=&ciudad=&tipoIdentificacion=&page=1&limit=20` | Listado paginado del módulo Clientes (`search` en nombre, identificación, email y teléfono; `ciudad` parcial; `limit` máx. 100). Responde `{ items, total, page, limit, totalPages }` |
| GET | `/clientes/:id` | Detalle |
| POST | `/clientes` | Crear |
| PATCH | `/clientes/:id` | Actualizar |
| GET | `/productos?search=&destino=` | Hasta 20 productos activos |
| GET | `/productos/admin/listado` · `/productos/destinos` | Administrador de tours (spec 15) |
| GET | `/productos/:id` | Detalle con metadata |
| POST | `/productos` | Crear tour (admin, spec 15) |
| PATCH | `/productos/:id` | Editar todos los campos y la metadata (admin, spec 15) |
| GET | `/cotizaciones?search=` | Últimas 50 (por cliente o número) |
| GET | `/cotizaciones/:id` | Detalle con cliente e items |
| POST | `/cotizaciones` | Crear con items |
| PUT | `/cotizaciones/:id` | Reemplazar cabecera e items |
| GET | `/cotizaciones/:id/pdf` | Descarga el PDF (`application/pdf`, `Content-Disposition: attachment; filename="Cotizacion-007.pdf"`). Sesión, cualquier rol |
| GET | `/cotizaciones/:id/calendario.ics` | Recordatorios del itinerario (spec 16) |
| POST | `/cotizaciones/:id/enviar` | `{ to?, cc?, incluirCalendario? }` envía por email con el PDF adjunto (default: email del cliente); con `incluirCalendario` adjunta también el `.ics` (spec 16) |

### Teléfono con indicativo

`POST`/`PATCH /clientes` normalizan el teléfono (`"+57 300 123-4567"` →
`"+57 3001234567"`: un espacio tras el indicativo, sin otros separadores) y
lo validan con `^\+\d{1,4} \d{4,15}$`. Los teléfonos ya guardados sin
indicativo no se migran: al editarlos, el formulario los muestra como Colombia
(+57) para que el asesor los confirme.

## Frontend — módulo Clientes

- Pestaña **Clientes** (`#clientes`), visible para admin y asesor: filtros
  (búsqueda con debounce de 300 ms, ciudad, tipo de identificación), tabla
  paginada (tarjetas apiladas en móvil), "Nuevo cliente" y edición al hacer
  clic en una fila.
- `ClienteForm` (crear/editar) se reutiliza en Cotizaciones.
- `PhoneInput`: selector de país con bandera (emoji, sin imágenes externas) e
  indicativo fijo fuera del input, buscador por nombre o indicativo (↑ ↓ Enter
  Esc) e input solo de dígitos (máx. 15). Datos en `frontend/src/lib/paises.ts`:
  todos los países ISO 3166 con nombre en español (`Intl.DisplayNames`),
  Colombia primero y luego los frecuentes. En indicativos compartidos el país
  elegido se recuerda en el formulario, pero al leer un teléfono guardado se
  asume el principal (`+1` → EE. UU., `+7` → Rusia, `+44` → Reino Unido…).

## Email (Resend)

Variables: `RESEND_API_KEY`, `QUOTES_EMAIL_FROM` (dominio verificado en Resend,
ej. `Luxury Horizon <cotizaciones@luxuryhorizon.lat>`), `QUOTES_EMAIL_REPLY_TO`
y `QUOTES_EMAIL_BCC` (copia interna). Las dos últimas admiten una lista
separada por comas (`a@x.com, b@y.com`): se recortan espacios, se descartan
vacíos y se envían a Resend como arreglos (`reply_to`, `bcc`); si quedan
vacías se omiten. Sin `RESEND_API_KEY` el endpoint responde
503 y el resto del módulo funciona. Si el envío falla la cotización queda en
`borrador`; si sale bien pasa a `enviada` con `enviada_at` / `enviada_a`.

El HTML del email usa la paleta corporativa (midnight/golden) y lleva el PDF
como adjunto (`attachments: [{ filename, content: <base64> }]` en Resend). En modo
`itinerario` cada línea incluye lugar de embarque y lista de "incluye" del
producto.

## PDF

Generado en el backend con **pdfkit** (sin navegador: Puppeteer/Chromium no
cabe en el contenedor de 512 MB de la e2-micro). `pdfkit` se fija en `^0.20`:
0.21 depende de fontkit 3 (solo ESM), que Jest no carga y que Node 20 solo
admite vía `require(esm)`.

- Diseño: réplica de `website/cotizacion.html` (repo del sitio) — banda
  `--midnight` con logo y datos de la agencia (NIT, RNT), tipo y número,
  fecha de emisión; badge de vigencia 48 h (cotización) o fechas del viaje
  (itinerario); grilla de datos del cliente; tabla Fecha / Tour / Cant. /
  Valor unit. / Subtotal (itinerario: ordenada por fecha, con embarque e
  "incluye"); subtotal, descuento y total destacado; observaciones; firmas
  (cliente y agencia); pie con condiciones y "Página X de Y".
- Paginación: una fila nunca se corta; si no cabe pasa a la página siguiente,
  que repite una banda compacta y el encabezado de la tabla.
- Assets en `src/modules/cotizaciones/pdf/assets/` (copiados a `dist` por
  `nest-cli.json` → `assets`): Cormorant Garamond (600/700) y Jost
  (400/500/600) estáticas, instanciadas de las variables de google/fonts y
  reducidas a latino; licencia OFL junto a ellas; logo recortado 360×360.
- Montos `formatMoney` (es-CO), fechas sin corrimiento de zona horaria.
- Nombre: `Cotizacion-007.pdf` / `Itinerario-007.pdf`.

### Almacenamiento en disco

Por ahora (sin S3/Blob) los PDFs se guardan en `PDF_STORAGE_DIR`
(opcional; default `storage/cotizaciones` bajo el cwd → en el contenedor
`/app/storage/cotizaciones`, dentro del volumen nombrado `rag_pdfs` montado en
`/app/storage`, que sobrevive a los deploys; en dev `rag/storage/`, en
`.gitignore`). Ruta: `<cotizacionId>/<Cotizacion|Itinerario>-<numero>.pdf`.

- La referencia vive en columnas de `cotizaciones` (`pdf_path` relativo a
  `PDF_STORAGE_DIR`, `pdf_hash`, `pdf_generated_at`) y no en una tabla de
  historial: solo interesa el PDF vigente, que se sobrescribe.
- Vigencia por **huella de contenido** (`pdf_hash` = sha256 de todo lo que se
  dibuja + `PDF_TEMPLATE_VERSION`), no por `updated_at`: detecta también
  cambios del cliente o del embarque/"incluye" de un producto, y no
  regenera por cambios que no afectan el PDF (p. ej. marcar como enviada).
  Guardar la referencia conserva `updated_at`.
- `GET /cotizaciones/:id/pdf` y `enviar` usan el mismo flujo: si `pdf_path` y
  `pdf_hash` coinciden y el archivo existe se sirve desde disco; si no, se
  genera, se escribe de forma atómica (temporal + rename), se actualiza la
  referencia y, si cambió el nombre (tipo), se borra el archivo anterior.
- Toda ruta se resuelve dentro de `PDF_STORAGE_DIR`; `..`, rutas absolutas o
  bytes nulos se rechazan (sin path traversal).
- `enviar`: si el PDF no se puede generar no se envía el email ni se marca
  como enviada.

### Frontend

- Vista de la cotización: botón **Descargar PDF** cuando ya está guardada.
  Si hay cambios sin guardar (comparando `firmaDraft` del borrador con la
  firma de la última versión cargada/guardada en el store) guarda primero.
- Lista "Cotizaciones guardadas": botón **PDF** por fila.
- La descarga usa `fetch` con la cookie de sesión y un `<a download>`
  temporal (`lib/descargas.ts`); el nombre sale de `Content-Disposition`.

## Horario y recordatorios de calendario

El horario de cada línea y el `.ics` con los recordatorios del itinerario
están en `16-recordatorios-calendario.md`.

## Pagos y recibos

Los enlaces de pago Bold, pagos manuales y recibos de caja de una cotización están en `14-pagos-recibos-caja.md`. El listado `GET /cotizaciones` incluye `pagado` y `saldo`.

## Pruebas

Unitarias con todo mockeado (repositorios, `fetch`, servicios) — sin base de
datos ni API reales. Frontend: Vitest sobre funciones de `api/`, `lib/` y el
store, con `fetch` mockeado. E2E solo cuando se pida explícitamente.
