import type { Cotizacion } from '../entities/cotizacion.entity';
import type { CotizacionItem } from '../entities/cotizacion-item.entity';
import { construirEventos } from './calendario';
import {
  calendarioParaEmail,
  ICS_CONTENT_TYPE,
  seccionCalendario,
} from './calendario-email';

const cotizacion = (items: Partial<CotizacionItem>[]) =>
  ({
    id: 'q1',
    numero: 7,
    tipo: 'itinerario',
    items: items.map((i, orden) => ({
      orden,
      nombre: 'City Tour',
      descripcion: null,
      fechaServicio: '2027-01-10',
      horaInicio: null,
      horaFin: null,
      producto: null,
      ...i,
    })),
  }) as unknown as Cotizacion;

describe('seccionCalendario', () => {
  it('un botón "+ Google Calendar" por evento con fecha y horario', () => {
    const eventos = construirEventos(
      cotizacion([
        { horaInicio: '08:00', horaFin: '12:00' },
        { nombre: 'Pao <VIP>', fechaServicio: '2027-01-11' },
      ]),
    );
    const { html, text } = seccionCalendario(eventos, 'itinerario-007.ics');
    expect(html.match(/\+ Google Calendar/g)).toHaveLength(2);
    expect(html).toContain('itinerario-007.ics');
    expect(html).toContain('8:00–12:00');
    expect(html).toContain('Pao &lt;VIP&gt;');
    expect(html).toContain(
      'href="https://calendar.google.com/calendar/render?action=TEMPLATE&amp;text=',
    );
    expect(text).toEqual(
      expect.arrayContaining(['Recordatorios de calendario']),
    );
    expect(text.filter((l) => l.startsWith('- '))).toHaveLength(2);
  });
});

describe('calendarioParaEmail', () => {
  it('adjunto text/calendar + sección cuando hay líneas con fecha', () => {
    const r = calendarioParaEmail(cotizacion([{}]))!;
    expect(r.adjunto.filename).toBe('itinerario-007.ics');
    expect(r.adjunto.contentType).toBe(ICS_CONTENT_TYPE);
    expect(r.adjunto.content.toString('utf8')).toContain('BEGIN:VEVENT');
    expect(r.seccion.html).toContain('Google Calendar');
  });

  it('null sin líneas con fecha', () => {
    expect(
      calendarioParaEmail(cotizacion([{ fechaServicio: null }])),
    ).toBeNull();
  });
});
