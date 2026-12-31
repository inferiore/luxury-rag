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
| Margen | El formulario muestra `precio al público − neto − costo del muelle` (y % sobre el precio) cuando hay precio y neto. No se guarda. |

## API

| Método | Ruta | Acceso |
|---|---|---|
| GET | `/productos/admin/listado?search=&destino=&activo=&page=1&limit=20` | sesión. Incluye inactivos; `search` en nombre y slug; `destino` exacto sin distinguir mayúsculas; `activo` = `true`/`false`/ausente (todos); `limit` máx. 100. Responde `{ items, total, page, limit, totalPages }` |
| GET | `/productos/destinos` | sesión. Destinos distintos ordenados |
| POST | `/productos` | admin. `{ nombre*, destino*, precioPublico*, slug?, neto?, costoMuelle?, precioDolar?, moneda?, descripcion?, lugarEmbarque?, activo?, metadata? }` → 201 |
| PATCH | `/productos/:id` | admin. Los mismos campos (sin `slug`), todos opcionales |

Las rutas fijas se declaran antes de `/:id`.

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
- `lib/tours.ts`: estado del formulario, `parseMonto`, validación, payload,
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
