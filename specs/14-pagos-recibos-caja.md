# Spec 14 — Enlaces de pago Bold y recibos de caja

## Estado
Implementado (2026-12-31)

## Objetivo

Una cotización (o itinerario) de spec 12 puede tener **varios pagos**: enlaces
de pago de Bold (anticipo, saldo, uno nuevo si cambió el monto) y pagos
registrados a mano (efectivo, transferencia, otro). Cada pago confirmado
genera un **recibo de caja** en PDF, con el diseño de
`website/recibo-pago.html` (repo del sitio), guardado en el disco del
servidor, descargable y enviable por email.

El enlace es un dato del pago, no de la cotización: la cotización puede
cambiar y se genera otro enlace.

## Decisiones (confirmadas por Eder)

| Tema | Decisión |
|---|---|
| Monto del enlace | Editable; por defecto el **saldo pendiente** = total − Σ pagos `pagado`. Se rechazan montos ≤ 0 y por encima del saldo (un sobrepago generaría un recibo por más de lo que se debe). Los enlaces `pendiente` no descuentan saldo: pueden vencer sin pagarse. |
| Confirmación | Webhook de Bold desde la spec 17 (`17-webhook-bold.md`). Además, botón **Verificar pago** que consulta a Bold (`GET /online/link/v1/{payment_link}`) + **registro manual** de pagos recibidos por otros medios. |
| Tope por enlace | `BOLD_MAX_AMOUNT_COP` = **30.000.000** (antes 5.000.000). Mínimo 1.000 y vencimiento 24 h sin cambios. Bold solo acepta pesos enteros. |
| Anulación | Solo admin. El pago no se borra: pasa a `anulado`. Si tenía recibo, el recibo queda con `anulado_at`; su PDF se regenera con sello **ANULADO** y aviso, y ya no se puede enviar por email (sí descargar). Un enlace Bold anulado **sigue activo en Bold** hasta que vence (Bold no expone cómo cancelarlo): la UI lo advierte. Un pago anulado no se puede verificar. |
| Numeración | Recibos con consecutivo propio (`recibos_caja.numero`, único) igual que las cotizaciones: `MAX + 1` con reintento si choca. Se muestra con 3 dígitos (`N° 012`). |
| Foto de montos | El recibo guarda `total_cotizacion` y `saldo_pendiente` al emitirse: si después se edita la cotización, el recibo no cambia. |

## Estados de Bold

Documentados en https://developers.bold.co/pagos-en-linea/api-integration
(consulta de un link de pago):

| Bold | Pago |
|---|---|
| `PAID` | `pagado` → se emite el recibo |
| `EXPIRED` | `vencido` |
| `ACTIVE` (sin pago o con intento fallido) | sigue `pendiente` |
| `PROCESSING` (pago en curso) | sigue `pendiente` |
| cualquier otro | sigue `pendiente` (nunca se da por pagado algo que Bold no reporte como `PAID`) |

El mapeo vive aislado en `mapBoldLinkStatus` (`src/modules/pagos/pagos-calculos.ts`).
La documentación muestra la respuesta de la consulta **sin** el envoltorio
`{ payload, errors }` que usa la creación; `BoldPaymentsService.getPaymentLinkStatus`
acepta ambas formas. De la respuesta se guarda como referencia
`payment_method · transaction_id` (p. ej. `PSE · TX_123`).

## Modelo de datos (migración portable `CreatePagosRecibos1798677300000`)

### `cotizacion_pagos`
id, cotizacion_id (FK `cotizaciones`, CASCADE), metodo (`bold`/`efectivo`/`transferencia`/`otro`),
estado (`pendiente`/`pagado`/`vencido`/`anulado`, default `pendiente`), monto decimal(14,2),
descripcion (≤ 300), bold_payment_link (≤ 100), bold_url (≤ 500), expires_at, pagado_at,
referencia (≤ 200), creado_por (FK `usuarios`, SET NULL), created_at, updated_at.
Índice por cotizacion_id.

### `recibos_caja`
id, numero (int, único), pago_id (FK `cotizacion_pagos`, CASCADE, **único**: un recibo por pago),
cotizacion_id (FK `cotizaciones`, CASCADE), monto, total_cotizacion, saldo_pendiente (decimal 14,2),
concepto (≤ 300), fecha (date), pdf_path, pdf_hash, pdf_generated_at, enviado_at,
enviado_a (≤ 500, destinatarios separados por coma), anulado_at, created_at.

Diferencias con el planteamiento inicial, deliberadas: `total_cotizacion` y
`saldo_pendiente` (foto de montos para el PDF) y `anulado_at` (estado del recibo
anulado).

## API (sesión requerida; asesor y admin, salvo anular)

Todas las mutaciones devuelven el estado completo de pagos de la cotización:
`{ cotizacionId, resumen: { total, pagado, saldo }, pagos: PagoPublico[], estadoBold? }`,
donde cada pago trae su `recibo` (o null) y `creadoPor: { id, nombre }` (nunca
el resto del usuario).

| Método | Ruta | Notas |
|---|---|---|
| GET | `/cotizaciones/:id/pagos` | Resumen + pagos (más recientes primero) con recibos. |
| POST | `/cotizaciones/:id/pagos/enlace` | `{ monto, descripcion? }`. `monto` entero dentro de [min, max] de Bold y ≤ saldo. Descripción por defecto `Cotización N.º 007 — <cliente>`, recortada a 100 caracteres (límite de Bold: 2–100). Queda `pendiente` con `expires_at`. 503 si falta `BOLD_API_KEY`; 502 si Bold falla (no se guarda nada). |
| POST | `/cotizaciones/:id/pagos/manual` | `{ monto, metodo: efectivo\|transferencia\|otro, referencia?, descripcion?, fecha? }`. Fecha `YYYY-MM-DD` no futura (por defecto hoy en Colombia; se guarda a mediodía de Bogotá). Nace `pagado` y emite su recibo. |
| POST | `/pagos/:id/verificar` | Consulta a Bold. Idempotente: si ya está `pagado` no consulta ni crea otro recibo (lo emite si faltara). Concurrencia: el cambio de estado es condicional (`WHERE estado IN …`) y `pago_id` único en recibos. Si ESTA llamada pasa el pago a `pagado`, **envía el recibo automáticamente** al cliente (ver abajo). |
| POST | `/pagos/:id/anular` | **Solo admin** (`@Roles('admin')`). |
| GET | `/recibos/:id/pdf` | Descarga `Recibo-012.pdf`. |
| POST | `/recibos/:id/enviar` | `{ to?, cc?, incluirCalendario? }`; por defecto al email del cliente. Con `incluirCalendario` adjunta el `.ics` del itinerario (spec 16; el frontend la marca por defecto). Adjunta el PDF; registra `enviado_at`/`enviado_a`. Si el PDF o el email fallan no se marca enviado. |

### Envío automático al verificar (2026-12-31)

Cuando "Verificar pago" es la llamada que pasa el pago de pendiente/vencido a
`pagado` (el cambio de estado condicional), el recibo se envía al email del
cliente con el PDF y el `.ics` (si hay líneas con fecha), con la misma lógica
que el webhook (`PagosService.enviarReciboAutomatico`, spec 17), pero de forma
síncrona:

- Sin email del cliente → no se envía; el recibo queda "sin enviar".
- Fallo de Resend → el pago sigue `pagado` y el recibo sin `enviado_at`; la
  petición no falla.
- Nunca se reenvía un recibo que ya tiene `enviado_at`.
- Verificación repetida (ya estaba `pagado`), Bold sin `PAID`, vencido o
  confirmado por otro proceso → no se envía nada.

La respuesta conserva su forma y, solo en ese caso, agrega
`reciboEnviado: boolean` y `envioRecibo` (motivo legible: `"enviado a x@y.com"`,
`"el cliente no tiene email"`, `"no se pudo enviar: …"`, `"ya se había enviado
a …"`, `"el recibo está anulado"`). El panel lo muestra en el mensaje de estado
tras "Verificar pago". Los pagos **manuales** siguen sin envío automático.

`GET /cotizaciones` (listado) agrega `pagado` y `saldo` por cotización.

## Recibo en PDF

- `src/modules/pagos/recibo/recibo-pdf.renderer.ts` (pdfkit, sin navegador).
  Banda azul medianoche con logo y datos de la agencia (compartida con el PDF
  de cotizaciones en `cotizaciones/pdf/pdf-common.ts`), título **RECIBO DE
  CAJA**, número y fecha; sello girado **PAGADO** (verde) o **ANULADO** (rojo);
  datos del cliente; "Recibimos de … la suma de" con el **valor en letras**
  (`numeroALetras`: 2.038.000 → `DOS MILLONES TREINTA Y OCHO MIL PESOS M/CTE`;
  millones exactos llevan "DE PESOS"; centavos como `CON 50/100`); detalle
  (concepto, fecha, referencia, valor); totales (valor total, pagado
  anteriormente, TOTAL PAGADO, saldo pendiente); píldoras de método de pago;
  firmas (cliente / quien registró el pago) y pie "válido como comprobante".
- **Anexo "Servicios / Itinerario"** (2027-01-01, `RECIBO_TEMPLATE_VERSION` = 3):
  desde la página 2, con encabezado compacto ("RECIBO DE CAJA N° 012 ·
  continuación", más "· ANULADO" si aplica) y la línea "Anexo al recibo de caja
  N.º 012 · Itinerario N.º 007". Tabla con **fecha y horario** de la línea
  ("dom, 10 ene 2027  8:00–12:00", "desde 7:30"; "Sin fecha" si no tiene),
  **tour** (nombre y, si el producto lo tiene, "Embarque: …") y **cantidad**.
  **Sin precios unitarios ni subtotales**: el recibo es de un pago, no una
  factura; concepto y bloque de valores no cambian. Orden: fecha (sin fecha al
  final), hora de inicio y orden de la cotización (`serviciosRecibo`, sobre
  `ordenarItems`). Ninguna fila se corta: si no cabe, sigue en otra página con
  el encabezado de la tabla repetido; con más de una página el pie numera
  "Página N de M". Sin líneas en la cotización no se agrega el anexo. Los
  recibos anulados también lo llevan.
  - *Por qué en la página 2*: con la página 1 llena (cliente, valor en letras,
    detalle, totales, método y firmas) no cabía ni una fila sin mover las
    firmas a otra página; así la página 1 sigue siendo el recibo completo y
    firmado de siempre.
  - *Decisión de datos*: los **montos** del recibo son la foto del momento de
    emisión (`total_cotizacion`, `saldo_pendiente`, `monto`), pero los **tours
    se leen de la cotización actual** (líneas con su producto). Si se edita el
    itinerario (fechas, horarios, tours), el anexo del recibo lo refleja: las
    líneas entran en la huella y el PDF se regenera en la próxima
    descarga/envío.
- Almacenamiento: mismo `PDF_STORAGE_DIR` y volumen que las cotizaciones,
  `<cotizacionId>/Recibo-012.pdf`. Huella sha256 de todo lo dibujado +
  `RECIBO_TEMPLATE_VERSION`: si cambia (p. ej. se anula, cambia el cliente)
  se regenera en la siguiente descarga/envío.

## Frontend

- Panel **4. Pagos** en la cotización guardada (`PagosPanel.tsx`): resumen
  total/pagado/saldo; "Generar enlace de pago" con el monto prellenado con el
  saldo (editable) y descripción opcional; "Registrar pago manual"; lista de
  pagos con badge de estado. Enlaces pendientes: URL, Copiar, Abrir, WhatsApp
  (`https://wa.me/?text=` con mensaje y URL) y Verificar pago. Por recibo:
  Descargar recibo y Enviar por email (destinatario + CC). Admin: Anular.
- "Cotizaciones guardadas": columna **Pago** con `Saldo $ …` o `Pagada`.
- Lógica pura en `src/lib/pagos.ts`, llamadas en `src/api/pagos.ts`.

## Configuración

`BOLD_API_KEY` (ya existente, spec 11) y `BOLD_MAX_AMOUNT_COP=30000000`
(secret de GitHub; el workflow lo escribe en el `.env` del servidor).

## Pruebas

Unitarias con todo mockeado: `numeroALetras`, cálculos de saldo y
validaciones, mapeo de estados Bold, servicio (crear enlace, verificar
pagado/pendiente/vencido e idempotencia, pago manual, anulación, envío),
repositorio (numeración con reintento, recibo único por pago), controlador
(anular solo admin), renderer (`%PDF`, textos clave, anulado; anexo de
servicios: orden, horarios, sin fecha, paginación sin cortar filas, huella),
servicio de PDF (reutiliza/regenera, también si cambian los tours), plantilla de email, DTOs, migración; frontend: API,
`lib/pagos` y descargas con `fetch` mockeado. La migración se verificó contra
SQLite (sql.js): FKs, únicos, cascada, SET NULL y `down`.

## Pendiente / mejoras futuras

- ~~Webhook de Bold para confirmar pagos sin pulsar "Verificar".~~ Implementado en `17-webhook-bold.md` (2026-12-31).
- Cancelar en Bold un enlace anulado, si Bold lo expone.
