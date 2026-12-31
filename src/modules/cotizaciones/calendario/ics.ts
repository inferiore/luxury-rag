/**
 * Serialización iCalendar (RFC 5545) mínima para los recordatorios de
 * itinerario (spec 16). Funciones puras: sin dependencias ni zona horaria
 * del servidor.
 */

export const ICS_PRODID = '-//Luxury Horizon//Itinerarios//ES';
/** RFC 5545 §3.1: las líneas no deben superar 75 octetos (sin el CRLF). */
export const ICS_MAX_OCTETOS = 75;
const CRLF = '\r\n';

export interface IcsAlarma {
  /** Duración negativa RFC 5545, p. ej. `-P1D` o `-PT2H`. */
  trigger: string;
  descripcion: string;
}

export interface IcsEvento {
  uid: string;
  titulo: string;
  descripcion: string;
  ubicacion: string | null;
  /**
   * true → `DTSTART;VALUE=DATE:YYYYMMDD` (día completo, fin exclusivo = día
   * siguiente). false → fecha-hora UTC `YYYYMMDDTHHMMSSZ`.
   */
  todoElDia: boolean;
  inicio: string;
  fin: string;
  alarmas: IcsAlarma[];
}

export interface IcsCalendario {
  nombre: string;
  /** Instante de generación (DTSTAMP), UTC. */
  generadoEn: Date;
  eventos: IcsEvento[];
}

/** TEXT de RFC 5545 §3.3.11: escapa `\`, `;`, `,` y saltos de línea. */
export function escaparTexto(valor: string): string {
  return valor
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r\n|\r|\n/g, '\\n');
}

/**
 * Pliega una línea de contenido a 75 octetos UTF-8 (RFC 5545 §3.1): las
 * continuaciones empiezan con un espacio, que cuenta dentro de los 75. Nunca
 * corta un carácter multibyte (tildes, emoji) a la mitad.
 */
export function plegarLinea(linea: string): string {
  const partes: string[] = [];
  let actual = '';
  let octetos = 0;
  for (const caracter of linea) {
    const tam = Buffer.byteLength(caracter, 'utf8');
    if (octetos + tam > ICS_MAX_OCTETOS) {
      partes.push(actual);
      actual = ' ';
      octetos = 1;
    }
    actual += caracter;
    octetos += tam;
  }
  partes.push(actual);
  return partes.join(CRLF);
}

/** Date → `YYYYMMDDTHHMMSSZ` (UTC). */
export function formatoFechaHoraUtc(fecha: Date): string {
  return fecha
    .toISOString()
    .replace(/\.\d{3}Z$/, 'Z')
    .replace(/[-:]/g, '');
}

function propiedadesEvento(evento: IcsEvento, dtstamp: string): string[] {
  const fechas = evento.todoElDia
    ? [`DTSTART;VALUE=DATE:${evento.inicio}`, `DTEND;VALUE=DATE:${evento.fin}`]
    : [`DTSTART:${evento.inicio}`, `DTEND:${evento.fin}`];
  return [
    'BEGIN:VEVENT',
    `UID:${evento.uid}`,
    `DTSTAMP:${dtstamp}`,
    ...fechas,
    `SUMMARY:${escaparTexto(evento.titulo)}`,
    ...(evento.ubicacion ? [`LOCATION:${escaparTexto(evento.ubicacion)}`] : []),
    `DESCRIPTION:${escaparTexto(evento.descripcion)}`,
    'STATUS:CONFIRMED',
    'TRANSP:OPAQUE',
    ...evento.alarmas.flatMap((alarma) => [
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      `DESCRIPTION:${escaparTexto(alarma.descripcion)}`,
      `TRIGGER:${alarma.trigger}`,
      'END:VALARM',
    ]),
    'END:VEVENT',
  ];
}

/** VCALENDAR completo con CRLF y líneas plegadas (termina en CRLF). */
export function serializarIcs(calendario: IcsCalendario): string {
  const dtstamp = formatoFechaHoraUtc(calendario.generadoEn);
  const lineas = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    `PRODID:${ICS_PRODID}`,
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${escaparTexto(calendario.nombre)}`,
    'X-WR-TIMEZONE:America/Bogota',
    ...calendario.eventos.flatMap((e) => propiedadesEvento(e, dtstamp)),
    'END:VCALENDAR',
  ];
  return lineas.map(plegarLinea).join(CRLF) + CRLF;
}
