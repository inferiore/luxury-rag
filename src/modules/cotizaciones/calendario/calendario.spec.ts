import type { Cotizacion } from '../entities/cotizacion.entity';
import type { CotizacionItem } from '../entities/cotizacion-item.entity';
import {
  bogotaAUtc,
  calendarioFilename,
  construirEventos,
  DURACION_POR_DEFECTO_MIN,
  enlaceGoogleCalendar,
  fechaIcs,
  generarCalendario,
  GOOGLE_DETAILS_MAX,
  nombreCalendario,
  uidLinea,
} from './calendario';

const item = (over: Partial<CotizacionItem> = {}): CotizacionItem =>
  ({
    id: 'i1',
    orden: 0,
    nombre: 'City Tour',
    descripcion: null,
    fechaServicio: '2027-01-10',
    horaInicio: null,
    horaFin: null,
    cantidad: 2,
    precioUnitario: 180000,
    subtotal: 360000,
    producto: null,
    ...over,
  }) as CotizacionItem;

const cotizacion = (items: CotizacionItem[], over: Partial<Cotizacion> = {}) =>
  ({
    id: 'q-123',
    numero: 7,
    tipo: 'itinerario',
    items,
    ...over,
  }) as Cotizacion;

describe('bogotaAUtc / fechaIcs', () => {
  it('suma 5 horas (Bogotá UTC−5, sin horario de verano)', () => {
    expect(bogotaAUtc('2027-01-10', '08:00').toISOString()).toBe(
      '2027-01-10T13:00:00.000Z',
    );
    expect(bogotaAUtc('2027-07-10', '08:00').toISOString()).toBe(
      '2027-07-10T13:00:00.000Z',
    );
  });

  it('cruza al día siguiente: 21:00 → 02:00Z', () => {
    expect(bogotaAUtc('2027-01-10', '21:00').toISOString()).toBe(
      '2027-01-11T02:00:00.000Z',
    );
    expect(bogotaAUtc('2027-12-31', '22:30').toISOString()).toBe(
      '2028-01-01T03:30:00.000Z',
    );
  });

  it('fechaIcs formatea y suma días (fin de mes y de año)', () => {
    expect(fechaIcs('2027-01-10')).toBe('20270110');
    expect(fechaIcs('2027-01-31', 1)).toBe('20270201');
    expect(fechaIcs('2027-12-31', 1)).toBe('20280101');
  });
});

describe('uidLinea', () => {
  it('es estable por cotización y posición, y distinto entre líneas', () => {
    const a = uidLinea('q-123', 0);
    expect(a).toBe(uidLinea('q-123', 0));
    expect(a).toMatch(/^[0-9a-f]{32}@luxuryhorizon\.lat$/);
    expect(uidLinea('q-123', 1)).not.toBe(a);
    expect(uidLinea('q-999', 0)).not.toBe(a);
  });
});

describe('nombres', () => {
  it('archivo itinerario-007.ics y nombre del calendario según el tipo', () => {
    expect(calendarioFilename({ numero: 7 })).toBe('itinerario-007.ics');
    expect(nombreCalendario({ tipo: 'itinerario', numero: 7 })).toBe(
      'Luxury Horizon — Itinerario N.º 007',
    );
    expect(nombreCalendario({ tipo: 'cotizacion', numero: 12 })).toBe(
      'Luxury Horizon — Cotización N.º 012',
    );
  });
});

describe('construirEventos', () => {
  it('con inicio y fin: UTC desde Bogotá y alarmas de 1 día y 2 horas', () => {
    const [e] = construirEventos(
      cotizacion([item({ horaInicio: '08:00', horaFin: '12:00' })]),
    );
    expect(e).toMatchObject({
      todoElDia: false,
      inicio: '20270110T130000Z',
      fin: '20270110T170000Z',
      horario: '8:00–12:00',
      titulo: '🌴 City Tour — Luxury Horizon',
    });
    expect(e.alarmas.map((a) => a.trigger)).toEqual(['-P1D', '-PT2H']);
  });

  it(`sin hora de fin dura ${DURACION_POR_DEFECTO_MIN / 60} horas`, () => {
    const [e] = construirEventos(cotizacion([item({ horaInicio: '21:00' })]));
    expect(e.inicio).toBe('20270111T020000Z');
    expect(e.fin).toBe('20270111T060000Z');
    expect(e.horario).toBe('desde 21:00');
  });

  it('sin hora es de día completo con solo la alarma de 1 día', () => {
    const [e] = construirEventos(cotizacion([item()]));
    expect(e).toMatchObject({
      todoElDia: true,
      inicio: '20270110',
      fin: '20270111',
      horario: null,
    });
    expect(e.alarmas.map((a) => a.trigger)).toEqual(['-P1D']);
  });

  it('omite líneas sin fecha y ordena por fecha, hora y orden', () => {
    const eventos = construirEventos(
      cotizacion([
        item({ orden: 0, nombre: 'C', fechaServicio: '2027-01-12' }),
        item({ orden: 1, nombre: 'Sin fecha', fechaServicio: null }),
        item({ orden: 2, nombre: 'B', horaInicio: '13:00' }),
        item({ orden: 3, nombre: 'A', horaInicio: '08:00' }),
      ]),
    );
    expect(eventos.map((e) => e.nombre)).toEqual(['A', 'B', 'C']);
  });

  it('agrega el horario al título si otra línea tiene el mismo nombre', () => {
    const eventos = construirEventos(
      cotizacion([
        item({ orden: 0, horaInicio: '08:00', horaFin: '12:00' }),
        item({
          orden: 1,
          nombre: 'city tour ',
          fechaServicio: '2027-01-11',
          horaInicio: '13:00',
          horaFin: '17:00',
        }),
        item({ orden: 2, nombre: 'Pao Pao', horaInicio: '09:00' }),
      ]),
    );
    expect(eventos.map((e) => e.titulo)).toEqual([
      '🌴 City Tour · 8:00–12:00 — Luxury Horizon',
      '🌴 Pao Pao — Luxury Horizon',
      '🌴 city tour  · 13:00–17:00 — Luxury Horizon',
    ]);
  });

  it('descripción con documento, horario, embarque, incluye, nota y WhatsApp; LOCATION = embarque', () => {
    const [e] = construirEventos(
      cotizacion([
        item({
          horaInicio: '08:00',
          horaFin: '12:00',
          descripcion: 'Llevar bloqueador',
          producto: {
            lugarEmbarque: 'Torre del Reloj',
            metadata: { includes: { es: ['Guía', 'Hidratación'], en: [] } },
          } as CotizacionItem['producto'],
        }),
      ]),
    );
    expect(e.ubicacion).toBe('Torre del Reloj');
    expect(e.descripcion).toBe(
      [
        'Itinerario N.º 007 — Luxury Horizon',
        'Horario: 8:00–12:00',
        'Embarque: Torre del Reloj',
        '',
        'Incluye:',
        '• Guía',
        '• Hidratación',
        '',
        'Nota: Llevar bloqueador',
        '',
        'Dudas o cambios: WhatsApp +57 312 632 2306',
      ].join('\n'),
    );
  });
});

describe('enlaceGoogleCalendar', () => {
  it('arma la URL TEMPLATE con fechas, detalles, lugar y zona horaria', () => {
    const [e] = construirEventos(
      cotizacion([
        item({
          horaInicio: '08:00',
          horaFin: '12:00',
          producto: {
            lugarEmbarque: 'Muelle #3',
          } as CotizacionItem['producto'],
        }),
      ]),
    );
    const url = new URL(enlaceGoogleCalendar(e));
    expect(url.origin + url.pathname).toBe(
      'https://calendar.google.com/calendar/render',
    );
    expect(url.searchParams.get('action')).toBe('TEMPLATE');
    expect(url.searchParams.get('text')).toBe('🌴 City Tour — Luxury Horizon');
    expect(url.searchParams.get('dates')).toBe(
      '20270110T130000Z/20270110T170000Z',
    );
    expect(url.searchParams.get('location')).toBe('Muelle #3');
    expect(url.searchParams.get('ctz')).toBe('America/Bogota');
    expect(url.searchParams.get('details')).toContain('Itinerario N.º 007');
  });

  it('día completo usa fechas YYYYMMDD/YYYYMMDD y recorta detalles largos', () => {
    const [e] = construirEventos(
      cotizacion([item({ descripcion: 'x'.repeat(3000) })]),
    );
    const url = new URL(enlaceGoogleCalendar(e));
    expect(url.searchParams.get('dates')).toBe('20270110/20270111');
    expect(url.searchParams.get('details')!.length).toBe(GOOGLE_DETAILS_MAX);
    expect(url.searchParams.get('location')).toBe('');
  });
});

describe('generarCalendario', () => {
  it('null si ninguna línea tiene fecha', () => {
    expect(
      generarCalendario(cotizacion([item({ fechaServicio: null })])),
    ).toBeNull();
    expect(generarCalendario(cotizacion([]))).toBeNull();
  });

  it('devuelve el .ics en UTF-8 con un VEVENT por línea con fecha', () => {
    const cal = generarCalendario(
      cotizacion([item(), item({ orden: 1, nombre: 'Pao Pao' })]),
      new Date('2026-12-31T15:00:00Z'),
    )!;
    expect(cal.filename).toBe('itinerario-007.ics');
    const texto = cal.content.toString('utf8');
    expect(texto.match(/BEGIN:VEVENT/g)).toHaveLength(2);
    expect(texto).toContain('DTSTAMP:20261231T150000Z');
    expect(cal.eventos).toHaveLength(2);
  });
});
