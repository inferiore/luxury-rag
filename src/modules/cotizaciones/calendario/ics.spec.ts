import {
  escaparTexto,
  formatoFechaHoraUtc,
  ICS_MAX_OCTETOS,
  IcsEvento,
  plegarLinea,
  serializarIcs,
} from './ics';

const evento = (over: Partial<IcsEvento> = {}): IcsEvento => ({
  uid: 'abc@luxuryhorizon.lat',
  titulo: '🌴 City Tour — Luxury Horizon',
  descripcion: 'Línea 1\nLínea 2',
  ubicacion: 'Muelle, Puerta #3',
  todoElDia: false,
  inicio: '20270110T130000Z',
  fin: '20270110T170000Z',
  alarmas: [{ trigger: '-P1D', descripcion: 'Mañana: City Tour' }],
  ...over,
});

const desplegar = (ics: string) => ics.replace(/\r\n /g, '');

describe('escaparTexto', () => {
  it('escapa barra invertida, punto y coma, coma y saltos de línea', () => {
    expect(escaparTexto('a\\b;c,d\ne\r\nf')).toBe('a\\\\b\\;c\\,d\\ne\\nf');
  });
});

describe('plegarLinea', () => {
  it('no toca líneas cortas', () => {
    expect(plegarLinea('SUMMARY:Hola')).toBe('SUMMARY:Hola');
  });

  it('pliega a 75 octetos con tildes y emoji sin cortar caracteres', () => {
    const linea = `DESCRIPTION:${'Información del día 🌴 ñandú '.repeat(12)}`;
    const plegada = plegarLinea(linea);
    const partes = plegada.split('\r\n');
    expect(partes.length).toBeGreaterThan(1);
    for (const parte of partes) {
      expect(Buffer.byteLength(parte, 'utf8')).toBeLessThanOrEqual(
        ICS_MAX_OCTETOS,
      );
      // ningún carácter de reemplazo: no se partió un multibyte
      expect(Buffer.from(parte, 'utf8').toString('utf8')).toBe(parte);
      expect(parte).not.toMatch(/[\uD800-\uDBFF]$/);
    }
    partes.slice(1).forEach((p) => expect(p.startsWith(' ')).toBe(true));
    expect(plegada.replace(/\r\n /g, '')).toBe(linea);
  });

  it('una línea de exactamente 75 octetos no se pliega', () => {
    const linea = 'X'.repeat(75);
    expect(plegarLinea(linea)).toBe(linea);
    expect(plegarLinea(`${linea}Y`)).toBe(`${linea}\r\n Y`);
  });
});

describe('formatoFechaHoraUtc', () => {
  it('formatea en UTC básico', () => {
    expect(formatoFechaHoraUtc(new Date('2027-01-10T13:05:09.123Z'))).toBe(
      '20270110T130509Z',
    );
  });
});

describe('serializarIcs', () => {
  const generadoEn = new Date('2026-12-31T15:00:00Z');

  it('arma un VCALENDAR PUBLISH con CRLF y un VEVENT con hora', () => {
    const ics = serializarIcs({
      nombre: 'Luxury Horizon — Itinerario N.º 007',
      generadoEn,
      eventos: [evento()],
    });
    expect(ics.endsWith('\r\n')).toBe(true);
    expect(ics.replace(/\r\n/g, '')).not.toMatch(/[\r\n]/);
    const lineas = desplegar(ics).split('\r\n');
    expect(lineas).toEqual(
      expect.arrayContaining([
        'BEGIN:VCALENDAR',
        'VERSION:2.0',
        'PRODID:-//Luxury Horizon//Itinerarios//ES',
        'METHOD:PUBLISH',
        'X-WR-CALNAME:Luxury Horizon — Itinerario N.º 007',
        'BEGIN:VEVENT',
        'UID:abc@luxuryhorizon.lat',
        'DTSTAMP:20261231T150000Z',
        'DTSTART:20270110T130000Z',
        'DTEND:20270110T170000Z',
        'SUMMARY:🌴 City Tour — Luxury Horizon',
        'LOCATION:Muelle\\, Puerta #3',
        'DESCRIPTION:Línea 1\\nLínea 2',
        'BEGIN:VALARM',
        'ACTION:DISPLAY',
        'TRIGGER:-P1D',
        'END:VALARM',
        'END:VEVENT',
        'END:VCALENDAR',
      ]),
    );
    expect(lineas[0]).toBe('BEGIN:VCALENDAR');
    expect(lineas.at(-2)).toBe('END:VCALENDAR');
  });

  it('eventos de día completo usan VALUE=DATE y omiten LOCATION vacía', () => {
    const ics = serializarIcs({
      nombre: 'x',
      generadoEn,
      eventos: [
        evento({
          todoElDia: true,
          inicio: '20270110',
          fin: '20270111',
          ubicacion: null,
        }),
      ],
    });
    expect(ics).toContain('DTSTART;VALUE=DATE:20270110\r\n');
    expect(ics).toContain('DTEND;VALUE=DATE:20270111\r\n');
    expect(ics).not.toContain('LOCATION');
  });

  it('ninguna línea supera 75 octetos', () => {
    const ics = serializarIcs({
      nombre: 'Luxury Horizon — Itinerario N.º 007 con un nombre largo ñ',
      generadoEn,
      eventos: [
        evento({
          descripcion: `Incluye:\n${'• Almuerzo típico, bebidas; música en vivo 🎶\n'.repeat(10)}`,
        }),
      ],
    });
    for (const linea of ics.split('\r\n')) {
      expect(Buffer.byteLength(linea, 'utf8')).toBeLessThanOrEqual(75);
    }
  });
});
