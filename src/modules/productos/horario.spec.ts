import {
  horaCorta,
  textoHorario,
  HORA_REGEX,
  horarioValido,
  minutosDelDia,
  parseHoraDeTexto,
} from './horario';

describe('HORA_REGEX', () => {
  it('acepta HH:MM 24 h y rechaza el resto', () => {
    for (const ok of ['00:00', '08:00', '13:45', '23:59']) {
      expect(HORA_REGEX.test(ok)).toBe(true);
    }
    for (const bad of ['8:00', '24:00', '12:60', '08:00 am', '0800', '']) {
      expect(HORA_REGEX.test(bad)).toBe(false);
    }
  });
});

describe('minutosDelDia / horarioValido', () => {
  it('convierte a minutos', () => {
    expect(minutosDelDia('00:00')).toBe(0);
    expect(minutosDelDia('13:05')).toBe(785);
  });

  it('exige fin posterior al inicio solo si hay ambas horas', () => {
    expect(horarioValido('08:00', '12:00')).toBe(true);
    expect(horarioValido('12:00', '12:00')).toBe(false);
    expect(horarioValido('13:00', '08:00')).toBe(false);
    expect(horarioValido('08:00', null)).toBe(true);
    expect(horarioValido(undefined, '12:00')).toBe(true);
  });
});

describe('parseHoraDeTexto', () => {
  it('a.m. y p.m. con puntos', () => {
    expect(
      parseHoraDeTexto('Muelle La Bodeguita — Puerta #3 · 7:30 a.m.'),
    ).toBe('07:30');
    expect(
      parseHoraDeTexto(
        'Muelle de madera · Puerta #6 · Torre del Reloj · 4:40 p.m.',
      ),
    ).toBe('16:40');
  });

  it('sin puntos, con espacios, mayúsculas y "a. m."', () => {
    expect(parseHoraDeTexto('Salida 7:15 am')).toBe('07:15');
    expect(parseHoraDeTexto('Salida 5:00PM')).toBe('17:00');
    expect(parseHoraDeTexto('Salida 9:05 a. m.')).toBe('09:05');
    expect(parseHoraDeTexto('Salida 3:30 p. m.')).toBe('15:30');
  });

  it('12:xx: a. m. es medianoche y p. m. es mediodía', () => {
    expect(parseHoraDeTexto('12:15 a.m.')).toBe('00:15');
    expect(parseHoraDeTexto('12:30 p.m.')).toBe('12:30');
  });

  it('en un rango toma la primera hora con el meridiano del rango', () => {
    expect(parseHoraDeTexto('Detrás del Hospital · 8:00–11:00 a.m.')).toBe(
      '08:00',
    );
    expect(parseHoraDeTexto('1:00 - 5:00 p.m.')).toBe('13:00');
  });

  it('toma la primera hora aunque haya regreso', () => {
    expect(
      parseHoraDeTexto(
        'Muelle La Bodeguita — Puerta #1 · 8:00 a.m. — Regreso: 3:00 p.m.',
      ),
    ).toBe('08:00');
    expect(
      parseHoraDeTexto('Marina Todomar · 7:20 a.m. — Regreso: 3:00 p.m.'),
    ).toBe('07:20');
  });

  it('hora 24 h sin meridiano', () => {
    expect(parseHoraDeTexto('Salida 14:30')).toBe('14:30');
    expect(parseHoraDeTexto('Salida 25:00')).toBeNull();
  });

  it('no confunde palabras que empiezan por "am"', () => {
    expect(parseHoraDeTexto('7:30 amanecer')).toBe('07:30');
  });

  it('null sin hora o con meridiano imposible', () => {
    expect(parseHoraDeTexto('Muelle La Bodeguita — Puerta #3')).toBeNull();
    expect(parseHoraDeTexto('Recogida en hotel — Bocagrande')).toBeNull();
    expect(parseHoraDeTexto('13:00 p.m.')).toBeNull();
    expect(parseHoraDeTexto(null)).toBeNull();
    expect(parseHoraDeTexto('')).toBeNull();
  });
});

describe('horaCorta / textoHorario', () => {
  it('quita el cero inicial de la hora', () => {
    expect(horaCorta('08:00')).toBe('8:00');
    expect(horaCorta('13:05')).toBe('13:05');
    expect(horaCorta('00:15')).toBe('0:15');
  });

  it('describe el horario según las horas disponibles', () => {
    expect(textoHorario('08:00', '12:00')).toBe('8:00–12:00');
    expect(textoHorario('07:30', null)).toBe('desde 7:30');
    expect(textoHorario(null, '12:00')).toBe('hasta 12:00');
    expect(textoHorario(null, undefined)).toBeNull();
  });
});
