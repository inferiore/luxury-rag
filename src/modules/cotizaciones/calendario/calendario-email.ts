import {
  escapeHtml,
  formatFecha,
  type SeccionEmail,
} from '../cotizacion-email.template';
import type { MailAttachment } from '../../mail/resend.mailer';
import type { Cotizacion } from '../entities/cotizacion.entity';
import {
  enlaceGoogleCalendar,
  generarCalendario,
  type EventoItinerario,
} from './calendario';

/** Content-Type del .ics (descarga y adjunto). */
export const ICS_CONTENT_TYPE = 'text/calendar; charset=utf-8; method=PUBLISH';

const C = {
  midnight: '#0A1A32',
  golden: '#B79A49',
  muted: '#6b7280',
  cream: '#faf8f2',
  border: '#e5e0d0',
};

function cuando(evento: EventoItinerario): string {
  const fecha = formatFecha(evento.fecha);
  return evento.horario ? `${fecha} · ${evento.horario}` : fecha;
}

/** Igual que `cuando`, sin partir el horario en dos líneas en móvil. */
function cuandoHtml(evento: EventoItinerario): string {
  const fecha = escapeHtml(formatFecha(evento.fecha));
  return evento.horario
    ? `${fecha} · <span style="white-space:nowrap;">${escapeHtml(evento.horario)}</span>`
    : fecha;
}

/**
 * Sección "Recordatorios de calendario" del email (spec 16): explica el .ics
 * adjunto y ofrece un botón "+ Google Calendar" por evento.
 */
export function seccionCalendario(
  eventos: EventoItinerario[],
  filename: string,
): SeccionEmail {
  const filas = eventos
    .map(
      (e) => `
            <tr>
              <td style="padding:10px 0;border-top:1px solid ${C.border};vertical-align:middle;">
                <div style="font-weight:600;color:${C.midnight};font-size:14px;">${escapeHtml(e.nombre)}</div>
                <div style="color:${C.muted};font-size:12px;margin-top:2px;">${cuandoHtml(e)}</div>
              </td>
              <td style="padding:10px 0 10px 12px;border-top:1px solid ${C.border};text-align:right;vertical-align:middle;white-space:nowrap;">
                <a href="${escapeHtml(enlaceGoogleCalendar(e))}" style="display:inline-block;border:1px solid ${C.golden};color:${C.midnight};text-decoration:none;padding:7px 12px;border-radius:999px;font-size:12px;font-weight:600;">+ Google Calendar</a>
              </td>
            </tr>`,
    )
    .join('');

  const html = `
          <div style="margin-top:24px;padding:16px 18px;background:${C.cream};border-left:3px solid ${C.golden};">
            <div style="font-weight:700;color:${C.midnight};font-size:14px;">📅 Recordatorios de calendario</div>
            <p style="margin:6px 0 10px;font-size:13px;line-height:1.5;">Abre el archivo adjunto <strong>${escapeHtml(filename)}</strong> para agregar los tours a tu calendario (Google Calendar, Outlook o Apple) con recordatorios un día antes (y 2 horas antes en los que tienen hora). También puedes agregarlos uno a uno a Google Calendar:</p>
            <table role="presentation" width="100%" cellspacing="0" cellpadding="0">${filas}
            </table>
          </div>`;

  const text = [
    '',
    'Recordatorios de calendario',
    `Abre el adjunto ${filename} para agregar los tours a tu calendario (Google, Outlook o Apple).`,
    ...eventos.map(
      (e) => `- ${cuando(e)} · ${e.nombre}: ${enlaceGoogleCalendar(e)}`,
    ),
  ];

  return { html, text };
}

/**
 * Adjunto .ics + sección del email para una cotización; null si ninguna
 * línea tiene fecha (el email se envía igual, sin calendario).
 */
export function calendarioParaEmail(
  cotizacion: Pick<Cotizacion, 'id' | 'numero' | 'tipo' | 'items'>,
  ahora: Date = new Date(),
): { adjunto: MailAttachment; seccion: SeccionEmail } | null {
  const calendario = generarCalendario(cotizacion, ahora);
  if (!calendario) return null;
  return {
    adjunto: {
      filename: calendario.filename,
      content: calendario.content,
      contentType: ICS_CONTENT_TYPE,
    },
    seccion: seccionCalendario(calendario.eventos, calendario.filename),
  };
}
