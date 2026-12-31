# Spec 16 — Horario en las líneas y recordatorios de calendario

## Estado
Implementado (2026-12-31)

## Objetivo

1. Las líneas de una cotización/itinerario (spec 12) guardan el **horario**
   del tour, para que dos tours con el mismo nombre (City Tour 08:00–12:00 y
   13:00–17:00, spec 15) se distingan en la tabla, el PDF y el email.
2. El cliente puede recibir, de forma **opcional** (pensado para después del
   pago), **recordatorios de calendario** con el itinerario: un archivo `.ics`
   (Google Calendar, Outlook, Apple) y botones "+ Google Calendar" en el email.

## Decisiones

| Tema | Decisión |
|---|---|
| Horario de la línea | Columnas `cotizacion_items.hora_inicio` / `hora_fin` (varchar(5), "HH:MM" 24 h, nullable), copiadas del producto al agregarlo y editables por línea. Misma regex que spec 15 y fin > inicio (400 `La línea N: la hora de fin debe ser posterior…`). En el `PUT/POST` un `horaInicio`/`horaFin` **ausente** (clientes anteriores) se copia del producto; `null` o `""` = sin hora. |
| Dónde se ve | Tabla de líneas (dos `<input type="time">` bajo la fecha), PDF (bajo la fecha, en dorado: "8:00–12:00", "desde 7:30"), email (bajo la fecha y en el texto plano). La huella del PDF incluye las horas y `PDF_TEMPLATE_VERSION` = 2 (los PDF guardados se regeneran en la siguiente descarga). |
| Eventos | Un `VEVENT` por línea **con fecha de servicio**; las líneas sin fecha no generan evento. Orden: fecha, hora de inicio, orden. |
| Zona horaria | `DTSTART`/`DTEND` en UTC desde hora de Bogotá (UTC−5 fijo, Colombia no tiene horario de verano). 21:00 del 10 → `20270111T020000Z`. No se usa `VTIMEZONE`. |
| Duración por defecto | Con hora de inicio y sin hora de fin: **4 horas** (`DURACION_POR_DEFECTO_MIN`). Sin hora: evento de **día completo** (`DTSTART;VALUE=DATE` / `DTEND;VALUE=DATE` = día siguiente). |
| Título | `🌴 <Tour> — Luxury Horizon`. Lleva el horario (`🌴 City Tour · 8:00–12:00 — Luxury Horizon`) cuando **otra línea con fecha tiene el mismo nombre** (sin distinguir mayúsculas ni espacios), en el mismo día o en otro. Si el nombre es único el horario ya se ve en el calendario y va en la descripción. |
| Descripción | `Itinerario N.º 007 — Luxury Horizon` (o `Cotización N.º …` según el tipo), `Horario:`, `Embarque:`, `Incluye:` con viñetas (`metadata.includes.es`), `Nota:` (nota de la línea) y `Dudas o cambios: WhatsApp +57 312 632 2306`. `LOCATION` = lugar de embarque del producto. |
| Alarmas | `VALARM` `ACTION:DISPLAY`: `-P1D` siempre ("Mañana: City Tour"); `-PT2H` solo en eventos con hora ("En 2 horas: City Tour"). |
| UID | `sha256(cotizacionId:orden)` truncado a 32 hex `@luxuryhorizon.lat`. No se usa el id de la línea porque `PUT` reemplaza las líneas (ids nuevos en cada guardado); así reimportar el `.ics` actualiza en lugar de duplicar mientras no se reordenen las líneas. |
| Formato | RFC 5545: `VERSION:2.0`, `PRODID:-//Luxury Horizon//Itinerarios//ES`, `CALSCALE:GREGORIAN`, `METHOD:PUBLISH`, `X-WR-CALNAME:Luxury Horizon — Itinerario N.º 007`, `X-WR-TIMEZONE:America/Bogota`, `DTSTAMP` = instante de generación, `STATUS:CONFIRMED`. Escapado de `\ ; , \n`; plegado a 75 octetos UTF-8 sin cortar caracteres multibyte (tildes, emoji); CRLF. Archivo `itinerario-007.ics`. |
| Google Calendar | `https://calendar.google.com/calendar/render?action=TEMPLATE&text=&dates=<inicio>/<fin>&details=&location=&ctz=America/Bogota` con las mismas fechas del `.ics` (UTC o `YYYYMMDD`). La descripción se recorta a 1.500 caracteres (va en la URL). |
| Envío opcional | Casilla **"Incluir recordatorios de calendario"**: **desmarcada** por defecto en "Guardar y enviar por email" de la cotización; **marcada** por defecto en "Enviar recibo por email" (es después del pago). Solo aparece si alguna línea tiene fecha. Si se marca: se adjunta el `.ics` (`content_type: text/calendar; charset=utf-8; method=PUBLISH`) y el email agrega la sección "📅 Recordatorios de calendario" con un botón "+ Google Calendar" por evento. Si se pide pero ninguna línea tiene fecha, el email sale igual sin calendario. |

## Datos

Migración portable `AddHorarioToCotizacionItems1798677600000` (`addColumns`
/ `dropColumn`). Las líneas existentes quedan sin horario (no se adivina: al
editar una cotización vieja el asesor puede completarlo; al agregar un
producto se copia).

## API

| Método | Ruta | Notas |
|---|---|---|
| GET | `/cotizaciones/:id/calendario.ics` | Sesión, cualquier rol (sin API key). `text/calendar; charset=utf-8; method=PUBLISH`, `Content-Disposition: attachment; filename="itinerario-007.ics"`. 400 si ninguna línea tiene fecha; 404 si no existe; 401 sin sesión. Se genera al vuelo (no se guarda en disco). |
| POST/PUT | `/cotizaciones` | Cada item acepta `horaInicio?`, `horaFin?` ("HH:MM", `""`/`null` = sin hora). Las respuestas incluyen `horaInicio`/`horaFin` por item. |
| POST | `/cotizaciones/:id/enviar` | `{ to?, cc?, incluirCalendario?: boolean }` (por defecto `false`). |
| POST | `/recibos/:id/enviar` | `{ to?, cc?, incluirCalendario?: boolean }` (por defecto `false` en la API; el frontend la envía marcada). |

## Código

- `src/modules/cotizaciones/calendario/ics.ts`: `escaparTexto`, `plegarLinea`,
  `formatoFechaHoraUtc`, `serializarIcs` (puro).
- `calendario/calendario.ts`: `bogotaAUtc`, `fechaIcs`, `uidLinea`,
  `construirEventos`, `enlaceGoogleCalendar`, `generarCalendario`.
- `calendario/calendario-email.ts`: `seccionCalendario` (HTML + texto) y
  `calendarioParaEmail` (adjunto + sección). Las plantillas de email de
  cotización y recibo reciben una `SeccionEmail` opcional (`extra`).
- `productos/horario.ts`: `horaCorta`, `textoHorario` (mismo formato que el frontend).
- `ResendMailer`: los adjuntos aceptan `contentType` → `content_type`.
- Frontend: `lib/cotizacion.ts` (`horaInicio`/`horaFin` en `LineaDraft`,
  `validarHorarioLinea`, `tieneLineasConFecha`, `payloadEnviarCotizacion`),
  `lib/pagos.ts` (`nuevoEnvioRecibo`, `payloadEnviarRecibo`),
  `api/cotizaciones.ts` (`descargarCalendarioIcs`), `lib/descargas.ts`
  (`descargarYGuardarCalendario`). Botón **Descargar calendario (.ics)** en
  la cotización guardada (solo con alguna línea con fecha; guarda antes si
  hay cambios, como el PDF).

## Pruebas

Unitarias con todo mockeado: conversión Bogotá→UTC (incluye cruce de día y de
año), día completo, duración por defecto, alarmas, escapado, plegado con
tildes/emoji (ninguna línea > 75 octetos), UID estable, título con horario
solo si hay nombres repetidos, enlaces de Google, endpoint (cabeceras, ruta,
sin `@Public`/`@AllowApiKey`), envíos con/sin calendario (cotización y
recibo), mailer `content_type`, horario en PDF/huella/email, DTOs, migración.
Frontend: API (`.ics`, payloads), `lib/cotizacion`, `lib/pagos`, descargas y
store con `fetch` mockeado. Un `.ics` generado se validó con `ical.js` y
`node-ical`.

## Pendiente / mejoras futuras

- Tours con varios horarios como tabla `producto_horarios` (ver spec 15).
- Si se reordenan las líneas, los UID cambian: reimportar crearía eventos
  nuevos (los anteriores quedan en el calendario del cliente).
