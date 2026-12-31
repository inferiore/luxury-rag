# Spec 17 — Webhook de Bold: confirmación de pagos y envío automático del recibo

## Estado
Implementado (2026-12-31).

## Contexto y objetivo

Hasta la spec 14 un enlace de Bold solo se daba por pagado cuando alguien
pulsaba **Verificar pago**. Ahora Bold notifica cada venta a
`POST /webhooks/bold`; la app reconsulta el enlace, lo marca pagado, emite el
recibo de caja y **se lo envía al cliente** por email.

## Decisiones (confirmadas por el usuario)

| Tema | Decisión |
|---|---|
| Ruta | `POST /webhooks/bold`, pública (`@Public()`): la llama Bold, sin sesión. |
| Autenticación | Firma `x-bold-signature`. Si no coincide → **401**. Sin `BOLD_WEBHOOK_SECRET` → se rechaza todo (401) y se loguea como error. |
| Confianza | El payload **nunca** marca pagado: solo identifica el pago. La app reconsulta a Bold (`GET /online/link/v1/{payment_link}`) con la misma lógica que "Verificar pago". Solo `PAID` marca pagado. |
| Idempotencia | Se deduplica por el `id` del evento (columna única). Cambio de estado condicional + `pago_id` único en recibos (spec 14). Nunca se reenvía un recibo con `enviado_at`. |
| Respuesta | 200 en cuanto la firma es válida y el evento queda registrado. La reconsulta, el recibo y el email siguen **en segundo plano** (Bold exige respuesta en ≤ 2 s). |
| Envío automático | Solo cuando la notificación es la que pasa el pago a `pagado`: al email del cliente, PDF + `.ics` (si hay líneas con fecha). |
| Verificar pago (manual) | Desde el 2026-12-31 también envía el recibo automáticamente cuando esa verificación pasa el pago a `pagado` (mismas reglas, síncrono; ver spec 14 «Envío automático al verificar»). Los pagos manuales no envían. |

## Firma (confirmada en https://developers.bold.co/webhook)

1. Se toma el **cuerpo crudo** de la petición (bytes, `req.rawBody`; `main.ts`
   crea la app con `rawBody: true`).
2. Se codifica en **base64**.
3. Se calcula **HMAC-SHA256** de ese texto con la **llave secreta** de la cuenta.
4. El resultado va en **hexadecimal**, y se compara con `timingSafeEqual`
   (sin distinguir mayúsculas, sin espacios).

Vive aislado en `src/modules/pagos/webhook/bold-signature.ts`
(`calcularFirmaBold` / `verificarFirmaBold`), con pruebas. Pendiente de validar
con la primera notificación real (si fallara, el evento queda registrado con
"Firma inválida" y se ve en el panel).

En modo pruebas Bold firma con llave **vacía**: esas notificaciones se rechazan
(nunca se acepta una firma calculable por cualquiera). El botón "Probar
webhook" del panel de Bold, si firma así, aparece como "Firma inválida".

## Notificación de Bold

Formato CloudEvents: `id` (uuid del evento), `type`, `subject` (id de la
transacción), `time`, `data`. Tipos: `SALE_APPROVED`, `SALE_REJECTED`,
`VOID_APPROVED`, `VOID_REJECTED`.

**Correlación:** en los links de pago creados por API, `data.metadata.reference`
es el `payment_link` (`LNK_…`) = `cotizacion_pagos.bold_payment_link`.

Bold reintenta hasta 5 veces (15 min, 1 h, 4 h, 8 h, 24 h) si no recibe 200, y
las notificaciones pueden llegar repetidas o tardar hasta 10 minutos.

## Procesamiento

| Caso | Acción |
|---|---|
| Firma inválida / ausente / sin secreto / sin cuerpo crudo | 401. Se registra con `firma_valida=false`, `evento_id` nulo (una falsificación no ocupa el id del evento real) y payload recortado a 2.000 caracteres. |
| `id` ya registrado | 200 sin reprocesar; si el intento anterior terminó en `error`, se reprocesa sobre el mismo registro (es idempotente). |
| Sin `metadata.reference` o sin pago con ese enlace | `ignorado`. |
| `VOID_APPROVED` | `ignorado` con aviso: revisar y anular a mano si corresponde (nunca se reabre ni se anula solo). |
| Resto (`SALE_APPROVED`, `SALE_REJECTED`, `VOID_REJECTED`…) | Reconsulta a Bold: `PAID` → pagado + recibo (+ envío automático si esta notificación hizo el cambio); `EXPIRED` → vencido; otro → sin cambios. Un pago `pagado` nunca se reabre; uno `anulado` no se toca. |
| Fallo de Bold, de la BD o del PDF | `error` con el mensaje (se puede usar "Verificar pago"). |
| Cliente sin email | Pago confirmado, recibo sin `enviado_at`; el detalle lo indica y el panel muestra "sin enviar". |
| Fallo de Resend | Pago confirmado, recibo sin `enviado_at`; evento en `error` con el mensaje. |

`PagosService.confirmarDesdeWebhook` y `enviarReciboAutomatico` comparten con
`verificar` / `enviarRecibo` el núcleo `sincronizarConBold` / `enviar`.

## Modelo de datos — `bold_webhook_eventos`

Migración `1798677700000-CreateBoldWebhookEventos` (API de esquema de TypeORM):
id uuid, `recibido_at`, `tipo` (≤ 50), `evento_id` (≤ 100, único, nulo),
`payment_link` (≤ 100), `firma_valida` boolean, `resultado`
(`pendiente`/`procesado`/`ignorado`/`error`), `detalle` (≤ 500), `pago_id`
(FK `cotizacion_pagos`, SET NULL), `payload` json/jsonb (≤ 20.000 caracteres;
si es mayor se guarda `{ truncado, inicio }`).

## Endpoints

| Método | Ruta | Acceso | Descripción |
|---|---|---|---|
| POST | `/webhooks/bold` | Público + firma | 200 `{ ok: true, duplicado }` o 401. |
| GET | `/webhooks/bold/eventos?page=&limit=&pagoId=` | Admin | Paginado (más recientes primero), con payload. |

## Frontend

- Panel de pagos: en cada pago Bold, solo admin, desplegable **Notificaciones
  de Bold** (carga al abrir: tipo, fecha, resultado, detalle).
- El recibo muestra "sin enviar" cuando no tiene `enviado_at`.
- Mientras haya enlaces Bold pendientes, el panel se refresca cada 30 s para
  mostrar lo que confirme el webhook.

## Configuración

`BOLD_WEBHOOK_SECRET` (opcional en `env.validation`; vacía → se rechaza todo).
En producción es un secret de GitHub que el deploy escribe en el `.env`; también
está en `docker-compose.yml` y `.env.example`.

## Pruebas

Unitarias con todo mockeado: firma (válida, inválida, ausente, sin secreto,
cuerpo crudo vs re-serializado, llave vacía), deduplicación (repetido,
reproceso tras error, carrera de inserción), correlación, reconsulta
(PAID/ACTIVE/EXPIRED/error), VOID_APPROVED, envío automático (con email, sin
email, fallo de Resend, ya enviado, anulado), registro del evento, endpoint
admin y permisos.

Prueba local de punta a punta (2026-12-31): backend compilado contra un
Postgres `pgvector:pg16` desechable (migración aplicada, revertida y
re-aplicada), Bold y Resend falsos por una precarga de `fetch` que bloquea
cualquier salida a internet, y notificaciones firmadas con HMAC. Resultados:
firma inválida y sin firma → 401 registradas; `PROCESSING` → sigue pendiente;
`PAID` → pagado + recibo + email con `Recibo-001.pdf` e `itinerario-901.ics`
(respuesta en ~0,5 s, procesamiento después); 3 entregas concurrentes (mismo id
y otro id) → un solo recibo y un solo email; cliente sin email → recibo sin
enviar; fallo de Resend → evento en error, recibo sin `enviado_at`, y el
reintento no reenvía; enlace desconocido y `VOID_APPROVED` → ignorados.

## Fuera de alcance

- Programar reintentos propios cuando Bold aún reporta `PROCESSING`.
- Anular automáticamente un pago ante `VOID_APPROVED`.
- Consultar el endpoint de respaldo de notificaciones de Bold.
