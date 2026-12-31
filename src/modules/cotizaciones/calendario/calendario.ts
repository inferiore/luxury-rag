import { createHash } from 'crypto';
import { textoHorario } from '../../productos/horario';
import type { Cotizacion } from '../entities/cotizacion.entity';
import type { CotizacionItem } from '../entities/cotizacion-item.entity';
import {
  formatoFechaHoraUtc,
  IcsAlarma,
  IcsEvento,
  serializarIcs,
} from './ics';

/**
 * Recordatorios de calendario del itinerario (spec 16): un evento por línea
 * con fecha de servicio, exportable como .ics (Google Calendar, Outlook,
 * Apple) y como enlaces "Agregar a Google Calendar".
 */

/** Bogotá es UTC−5 todo el año (Colombia no tiene horario de verano). */
export const OFFSET_BOGOTA_HORAS = 5;
/** Duración si la línea tiene hora de inicio pero no de fin: 4 horas. */
export const DURACION_POR_DEFECTO_MIN = 4 * 60;
export const UID_DOMINIO = 'luxuryhorizon.lat';
export const WHATSAPP_AGENCIA_TEXTO = '+57 312 632 2306';
export const GOOGLE_CALENDAR_URL =
  'https://calendar.google.com/calendar/render';
/** Los enlaces de Google viajan en la URL: se recorta la descripción. */
export const GOOGLE_DETAILS_MAX = 1500;

export interface EventoItinerario extends IcsEvento {
  /** Datos para mostrar en el email (nombre sin horario: va aparte). */
  fecha: string;
  nombre: string;
  horario: string | null;
}

export interface CalendarioGenerado {
  filename: string;
  content: Buffer;
  eventos: EventoItinerario[];
}

type CotizacionCalendario = Pick<
  Cotizacion,
  'id' | 'numero' | 'tipo' | 'items'
>;

function numero3(numero: number): string {
  return String(numero).padStart(3, '0');
}

function etiquetaDocumento(cotizacion: Pick<Cotizacion, 'tipo' | 'numero'>) {
  const tipo = cotizacion.tipo === 'itinerario' ? 'Itinerario' : 'Cotización';
  return `${tipo} N.º ${numero3(cotizacion.numero)}`;
}

/** `itinerario-007.ics` */
export function calendarioFilename(cotizacion: Pick<Cotizacion, 'numero'>) {
  return `itinerario-${numero3(cotizacion.numero)}.ics`;
}

/** Nombre del calendario (X-WR-CALNAME). */
export function nombreCalendario(
  cotizacion: Pick<Cotizacion, 'tipo' | 'numero'>,
): string {
  return `Luxury Horizon — ${etiquetaDocumento(cotizacion)}`;
}

/** 'YYYY-MM-DD' + 'HH:MM' en hora de Bogotá → instante UTC. */
export function bogotaAUtc(fecha: string, hora: string): Date {
  const [y, m, d] = fecha.split('-').map(Number);
  const [h, min] = hora.split(':').map(Number);
  return new Date(Date.UTC(y, m - 1, d, h + OFFSET_BOGOTA_HORAS, min));
}

/** 'YYYY-MM-DD' → 'YYYYMMDD' del mismo día o `dias` después. */
export function fechaIcs(fecha: string, dias = 0): string {
  const [y, m, d] = fecha.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + dias))
    .toISOString()
    .slice(0, 10)
    .replace(/-/g, '');
}

/**
 * UID estable por línea: los ids de las líneas cambian en cada guardado
 * (se reemplazan), así que se usa cotización + posición de la línea. Volver
 * a importar el .ics actualiza los eventos en lugar de duplicarlos.
 */
export function uidLinea(cotizacionId: string, orden: number): string {
  const hash = createHash('sha256')
    .update(`${cotizacionId}:${orden}`)
    .digest('hex')
    .slice(0, 32);
  return `${hash}@${UID_DOMINIO}`;
}

function normalizarNombre(nombre: string): string {
  return nombre.trim().toLocaleLowerCase('es');
}

function descripcionEvento(
  item: CotizacionItem,
  cotizacion: Pick<Cotizacion, 'tipo' | 'numero'>,
  horario: string | null,
): string {
  const lineas = [`${etiquetaDocumento(cotizacion)} — Luxury Horizon`];
  if (horario) lineas.push(`Horario: ${horario}`);
  const embarque = item.producto?.lugarEmbarque;
  if (embarque) lineas.push(`Embarque: ${embarque}`);
  const incluye = item.producto?.metadata?.includes?.es ?? [];
  if (incluye.length) {
    lineas.push('', 'Incluye:', ...incluye.map((i) => `• ${i}`));
  }
  if (item.descripcion) lineas.push('', `Nota: ${item.descripcion}`);
  lineas.push('', `Dudas o cambios: WhatsApp ${WHATSAPP_AGENCIA_TEXTO}`);
  return lineas.join('\n');
}

/**
 * Un evento por línea con fecha de servicio, ordenados por fecha, hora y
 * orden. El título lleva el horario cuando otra línea con fecha tiene el
 * mismo nombre (p. ej. City Tour mañana y City Tour tarde).
 */
export function construirEventos(
  cotizacion: CotizacionCalendario,
): EventoItinerario[] {
  const conFecha = (cotizacion.items ?? []).filter(
    (i): i is CotizacionItem & { fechaServicio: string } =>
      Boolean(i.fechaServicio),
  );
  const repetidos = new Map<string, number>();
  for (const item of conFecha) {
    const clave = normalizarNombre(item.nombre);
    repetidos.set(clave, (repetidos.get(clave) ?? 0) + 1);
  }

  return [...conFecha]
    .sort(
      (a, b) =>
        a.fechaServicio.localeCompare(b.fechaServicio) ||
        (a.horaInicio ?? '').localeCompare(b.horaInicio ?? '') ||
        a.orden - b.orden,
    )
    .map((item) => {
      const horario = textoHorario(item.horaInicio, item.horaFin);
      const distinguir =
        Boolean(horario) &&
        (repetidos.get(normalizarNombre(item.nombre)) ?? 0) > 1;
      const nombre = distinguir ? `${item.nombre} · ${horario}` : item.nombre;

      let todoElDia = true;
      let inicio = fechaIcs(item.fechaServicio);
      let fin = fechaIcs(item.fechaServicio, 1);
      const alarmas: IcsAlarma[] = [
        { trigger: '-P1D', descripcion: `Mañana: ${item.nombre}` },
      ];
      if (item.horaInicio) {
        todoElDia = false;
        const desde = bogotaAUtc(item.fechaServicio, item.horaInicio);
        const hasta = item.horaFin
          ? bogotaAUtc(item.fechaServicio, item.horaFin)
          : new Date(desde.getTime() + DURACION_POR_DEFECTO_MIN * 60_000);
        inicio = formatoFechaHoraUtc(desde);
        fin = formatoFechaHoraUtc(hasta);
        alarmas.push({
          trigger: '-PT2H',
          descripcion: `En 2 horas: ${item.nombre}`,
        });
      }

      return {
        uid: uidLinea(cotizacion.id, item.orden),
        titulo: `🌴 ${nombre} — Luxury Horizon`,
        descripcion: descripcionEvento(item, cotizacion, horario),
        ubicacion: item.producto?.lugarEmbarque ?? null,
        todoElDia,
        inicio,
        fin,
        alarmas,
        fecha: item.fechaServicio,
        nombre: item.nombre,
        horario,
      };
    });
}

/** Enlace "Agregar a Google Calendar" con el evento prellenado. */
export function enlaceGoogleCalendar(evento: IcsEvento): string {
  const detalles =
    evento.descripcion.length > GOOGLE_DETAILS_MAX
      ? `${evento.descripcion.slice(0, GOOGLE_DETAILS_MAX - 1)}…`
      : evento.descripcion;
  const params: [string, string][] = [
    ['action', 'TEMPLATE'],
    ['text', evento.titulo],
    ['dates', `${evento.inicio}/${evento.fin}`],
    ['details', detalles],
    ['location', evento.ubicacion ?? ''],
    ['ctz', 'America/Bogota'],
  ];
  const query = params
    .map(([k, v]) => `${k}=${encodeURIComponent(v)}`)
    .join('&');
  return `${GOOGLE_CALENDAR_URL}?${query}`;
}

/**
 * .ics del itinerario; null si ninguna línea tiene fecha de servicio (no hay
 * nada que agendar).
 */
export function generarCalendario(
  cotizacion: CotizacionCalendario,
  ahora: Date = new Date(),
): CalendarioGenerado | null {
  const eventos = construirEventos(cotizacion);
  if (!eventos.length) return null;
  const ics = serializarIcs({
    nombre: nombreCalendario(cotizacion),
    generadoEn: ahora,
    eventos,
  });
  return {
    filename: calendarioFilename(cotizacion),
    content: Buffer.from(ics, 'utf8'),
    eventos,
  };
}
