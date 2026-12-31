# Spec 12 — Clientes, productos y módulo de cotización/itinerario

## Objetivo

Herramienta interna para armar cotizaciones/itinerarios:

1. Buscar un **cliente** por nombre o número de identificación (desplegable con búsqueda).
2. Buscar **productos/tours** por nombre; al seleccionarlo se carga su información y precio.
3. Editar por línea **cantidad, fecha y precio unitario**; los totales se recalculan.
4. Guardar la cotización y **enviarla por email** (Resend).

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

Más `id`, `slug` (único, = `id` del JSON), `moneda` (`COP`), `activo`, timestamps.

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
`enviada_at`, `enviada_a`.

`cotizacion_items`: `cotizacion_id` (FK cascade), `producto_id` (FK set null,
opcional), `orden`, `nombre` (copia del nombre del producto), `descripcion`,
`fecha_servicio`, `cantidad`, `precio_unitario`, `subtotal`.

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
| GET | `/productos/:id` | Detalle con metadata |
| PATCH | `/productos/:id` | Completar neto, costo muelle, precio dólar, etc. |
| GET | `/cotizaciones?search=` | Últimas 50 (por cliente o número) |
| GET | `/cotizaciones/:id` | Detalle con cliente e items |
| POST | `/cotizaciones` | Crear con items |
| PUT | `/cotizaciones/:id` | Reemplazar cabecera e items |
| POST | `/cotizaciones/:id/enviar` | `{ to?, cc? }` envía por email (default: email del cliente) |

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

El HTML del email usa la paleta corporativa (midnight/golden). En modo
`itinerario` cada línea incluye lugar de embarque y lista de "incluye" del
producto.

## Pruebas

Unitarias con todo mockeado (repositorios, `fetch`, servicios) — sin base de
datos ni API reales. Frontend: Vitest sobre funciones de `api/`, `lib/` y el
store, con `fetch` mockeado. E2E solo cuando se pida explícitamente.
