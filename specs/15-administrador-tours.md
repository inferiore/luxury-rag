# Spec 15 — Administrador de tours

## Estado
Implementado (2026-12-31)

## Objetivo

Pestaña **Tours** (`#tours`) para administrar los productos/tours de spec 12
(tabla `productos`) sin tocar la base a mano: listar, filtrar, crear, editar
todo su contenido de catálogo y activar/desactivar.

## Decisiones

| Tema | Decisión |
|---|---|
| Permisos | Leer (listado, destinos, detalle): cualquier usuario con sesión. Crear y editar: solo `admin` (`@Roles('admin')`). Sin API key. El asesor ve la pestaña en solo lectura (detalle con campos deshabilitados, botón "Ver"). |
| Borrado | No hay borrado físico: "eliminar" = `activo=false`. Las líneas de cotización referencian productos (FK SET NULL) y se conserva el histórico. Los inactivos no salen en el buscador de Cotizaciones (`GET /productos`, ya filtra) pero sí en el administrador. |
| Slug | Si no se envía: se genera del nombre (minúsculas, sin tildes, ñ → n, `[a-z0-9]` separados por guiones, máx. 80) y, si choca, se agrega `-2`, `-3`… (recortando la base para no pasar de 80). Si el nombre no deja caracteres válidos → `tour`. Un slug **explícito** ocupado responde **409** (fue una elección del usuario). Un choque concurrente en el insert (clave única) también es 409. El slug no se edita después (lo usa el catálogo web). |
| Metadata | `PATCH` valida la forma con DTOs anidados y **fusiona** con la guardada: solo se reemplazan las claves enviadas; las desconocidas (`catalog_id`…) se conservan. Los textos en inglés vacíos se guardan como `null`. |
| Montos | ≥ 0, máx. 2 decimales, tope 999.999.999.999 (decimal 14,2). Moneda: 3 letras, default `COP`. En el formulario se aceptan `390000`, `390.000` y `1.250.000,50`. |
| Horario | Columnas `productos.hora_inicio` / `hora_fin` (varchar(5), "HH:MM" 24 h, nullable; regex `^([01]\d\|2[0-3]):[0-5]\d$`). Si están las dos, fin > inicio (no se admiten tours que crucen la medianoche); en `PATCH` se valida con el horario resultante (400 si no). |
| Tours con varios horarios | Decisión de Eder: **por ahora se duplica el producto**, uno por horario (City Tour 08:00–12:00 y City Tour 13:00–17:00, slug `citytour-tarde`). En listas y buscadores se diferencian con `etiquetaHorario` → "City Tour · 8:00–12:00" ("· desde 7:30" si solo hay inicio). A futuro podría modelarse como una tabla `producto_horarios` (1:N) y elegir el horario en la línea de cotización. |
| Margen | El formulario muestra `precio al público − neto − costo del muelle` (y % sobre el precio) cuando hay precio y neto. No se guarda. |

## Datos

- Migración de esquema `AddHorarioToProductos1798677400000` (portable, `addColumns`).
- Migración de datos `SeedHorariosProductos1798677500000` (idempotente, SQL
  parametrizado del driver, helpers en `src/database/seeds/horarios-productos.ts`):
  `citytour` → 08:00–12:00; crea `citytour-tarde` (copia de nombre, destino,
  precios, moneda, descripción, embarque, activo y metadata) con 13:00–17:00
  si no existe; al resto con `hora_inicio` NULL le prellena la primera hora
  del texto de `lugar_embarque` con `parseHoraDeTexto` ("7:30 a.m." → 07:30,
  "4:40 p.m." → 16:40, "8:00–11:00 a.m." → 08:00, "12:15 a. m." → 00:15).
  `hora_fin` no se adivina. `down`: pone en NULL el `producto_id` de las
  líneas de cotización que apunten a `citytour-tarde` (conservan nombre y
  precio copiados), lo borra y limpia las horas.
- Verificada contra SQLite (sql.js) y Postgres 16 desechable: 29 productos,
  18 con hora de inicio, metadata jsonb copiada como objeto.

## API

| Método | Ruta | Acceso |
|---|---|---|
| GET | `/productos/admin/listado?search=&destino=&activo=&page=1&limit=20` | sesión. Incluye inactivos; `search` en nombre y slug; `destino` exacto sin distinguir mayúsculas; `activo` = `true`/`false`/ausente (todos); `limit` máx. 100. Responde `{ items, total, page, limit, totalPages }` |
| GET | `/productos/destinos` | sesión. Destinos distintos ordenados |
| POST | `/productos` | admin. `{ nombre*, destino*, precioPublico*, slug?, neto?, costoMuelle?, precioDolar?, moneda?, descripcion?, lugarEmbarque?, activo?, metadata? }` → 201 |
| PATCH | `/productos/:id` | admin. Los mismos campos (sin `slug`), todos opcionales |

Las rutas fijas se declaran antes de `/:id`.

Todos los productos (`GET /productos`, `GET /productos/:id`, listado) incluyen
`horaInicio` y `horaFin`; `POST`/`PATCH` los aceptan (`""` o `null` = sin hora).

`metadata` editable: `highlights`, `includes`, `not_includes` (`{ es: string[], en: string[] }`,
ítems no vacíos, máx. 50 de 500 caracteres), `images` (URLs `https`, máx. 30),
`price_options` (`[{ price_cop, label_es*, label_en }]`, máx. 20), `upsell`
(`{ es, en }`), `price_unit` (≤ 40), `description_en`, `embarkation_en`.

## Frontend

- `components/tours/ToursView.tsx`: filtros (búsqueda con debounce 300 ms,
  destino, estado), tabla paginada (miniatura = primera imagen, nombre + slug,
  destino, precio público, neto, badge de estado, acciones) que pasa a
  tarjetas en móvil. Admin: "Nuevo tour", "Editar", "Activar/Desactivar" con
  confirmación.
- `components/tours/TourForm.tsx`: secciones Datos básicos (destino con
  sugerencias vía `datalist`), Precios (con margen y opciones de precio
  agregar/quitar/reordenar), Contenido (listas es/en editables y
  reordenables, upsell, textos en inglés), Imágenes (URLs con vista previa).
- Horario: campos "Hora de inicio/fin" (`<input type="time">`) en Datos
  básicos, badge de horario junto al nombre en el listado y etiqueta
  "City Tour · 8:00–12:00" en el buscador de productos de Cotizaciones. Las
  líneas de cotización copian el horario al agregar el producto (spec 16).
- Spec 19: campo "Operador" (select de proveedores activos) en Datos básicos;
  se copia a cada línea de cotización y allí es editable.
- Spec 20: botones "Ver JSON del catálogo" y "Publicar catálogo en el sitio"
  (admin) que generan/publican el `catalogo.json` del sitio con los tours
  activos (archivo compartido en la VM, ver spec 20).
- `lib/tours.ts`: estado del formulario, `etiquetaHorario`/`textoHorario`, `parseMonto`, validación, payload,
  margen, `moverItem`, `primeraImagen`. `api/productos.ts`:
  `listProductosAdmin`, `listDestinos`, `createProducto`, `updateProducto`.
- Al guardar o cambiar el estado se invalida `['productos']`, que cubre el
  listado, los destinos y el buscador de Cotizaciones.

## Pruebas

Unitarias con todo mockeado: `slug.spec.ts` (tildes, ñ, choques, longitud),
DTOs (incluida metadata anidada), repositorio (query builder mockeado),
servicio (slug, 409, merge de metadata), controlador (roles con `Reflector`,
orden de rutas). Frontend: Vitest de `api/productos` y `lib/tours` con `fetch`
mockeado.
