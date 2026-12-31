# Spec 18 — Firma del usuario en los PDF

## Estado
Implementado (2026-12-31).

## Objetivo

Cada usuario carga, en **Mi cuenta**, la imagen de su firma. La firma se dibuja
sobre la línea **ELABORADO POR** de los PDF, junto con su nombre.

## Decisiones

| Tema | Decisión |
|---|---|
| Dónde se carga | Pestaña **Mi cuenta** (configuración del usuario). Cada usuario solo maneja la suya; cualquier rol con sesión. |
| Formato | PNG o JPG. El navegador la reduce a máx. 600×200 px y la sube como PNG (conserva la transparencia). El backend revisa los bytes reales (no solo el prefijo) y acepta hasta 200 KB. |
| Almacenamiento | En la base, `usuarios.firma_imagen` (base64, `select: false`: nunca viaja con el usuario), `firma_mime`, `firma_updated_at`. Es pequeña y sobrevive a los despliegues sin depender del disco. |
| Cotización | "Elaborado por" = **último usuario que la guardó** (crear o editar), columna `cotizaciones.elaborado_por` (FK `usuarios`, SET NULL). Las cotizaciones anteriores muestran "Luxury Horizon" hasta que alguien las vuelva a guardar. |
| Recibo de caja | "Elaborado por" = quien registró el pago / creó el enlace (`cotizacion_pagos.creado_por`, ya existente). Para pagos confirmados por el webhook, es quien creó el enlace. |
| Caché de PDF | La huella del PDF incluye el nombre y la huella (sha256) de la firma: cambiar o quitar la firma regenera el PDF la próxima vez que se pida. Se subió la versión de ambas plantillas. |
| Errores | Si la imagen guardada no se puede dibujar, el PDF sale igual, sin firma. |
| Exposición | La API de cotizaciones no carga la relación `elaboradoPor` (devolvería el usuario completo); el PDF busca nombre y firma aparte. |

## Endpoints

| Método | Ruta | Descripción |
|---|---|---|
| GET | `/usuarios/me/firma` | Imagen de la firma del usuario actual (`Cache-Control: private, no-store`). 404 si no tiene. |
| PUT | `/usuarios/me/firma` | `{ imagen: "data:image/png;base64,…" }` guarda; `{ imagen: null }` la quita. Devuelve el usuario público. 400 si no es PNG/JPG o pesa más de 200 KB. |

`UsuarioPublico` (y `/auth/me`) agrega `tieneFirma` y `firmaUpdatedAt`.

El límite del cuerpo JSON sube de 100 KB a 512 KB (`app.useBodyParser`), sin
afectar el cuerpo crudo que usa el webhook de Bold (spec 17).

## Migración

`1798677800000-AddFirmaUsuarios` (API de esquema de TypeORM): columnas de firma
en `usuarios` y `elaborado_por` + FK en `cotizaciones`. Verificada (up, down,
up) contra un Postgres `pgvector:pg16` desechable.

## Frontend

`Mi cuenta` → sección **Firma para los PDF**: elegir imagen, vista previa,
Guardar / Cancelar y Quitar firma. Lógica pura en `src/lib/firma.ts`
(tipo y tamaño del archivo, escalado, bytes del data URL).

## Pruebas

Unitarias con todo mockeado: validación de la imagen (tipo real, tamaño,
vacía), repositorio (guardar/quitar, columna oculta), servicio, controlador
(sin `@Roles`), autor en crear/editar cotización, PDF de cotización y recibo
(imagen dibujada, nombre, imagen corrupta, huella), migración y frontend
(`lib/firma`, `api/auth`). Prueba local de punta a punta con Postgres
desechable: subir firma de 150 KB (cuerpo > 100 KB), rechazar GIF, descargarla
idéntica, crear cotización y recibo con la firma en el PDF, quitarla y ver el
PDF regenerado sin imagen, y el webhook de Bold sigue validando la firma HMAC.
