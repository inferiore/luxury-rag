import { enteroALetras, numeroALetras } from './numero-a-letras';

describe('numeroALetras', () => {
  it.each([
    [0, 'CERO PESOS M/CTE'],
    [1, 'UN PESO M/CTE'],
    [15, 'QUINCE PESOS M/CTE'],
    [16, 'DIECISÉIS PESOS M/CTE'],
    [21, 'VEINTIÚN PESOS M/CTE'],
    [22, 'VEINTIDÓS PESOS M/CTE'],
    [31, 'TREINTA Y UN PESOS M/CTE'],
    [100, 'CIEN PESOS M/CTE'],
    [101, 'CIENTO UN PESOS M/CTE'],
    [500, 'QUINIENTOS PESOS M/CTE'],
    [1_000, 'MIL PESOS M/CTE'],
    [1_001, 'MIL UN PESOS M/CTE'],
    [21_000, 'VEINTIÚN MIL PESOS M/CTE'],
    [100_000, 'CIEN MIL PESOS M/CTE'],
    [180_000, 'CIENTO OCHENTA MIL PESOS M/CTE'],
    [
      999_999,
      'NOVECIENTOS NOVENTA Y NUEVE MIL NOVECIENTOS NOVENTA Y NUEVE PESOS M/CTE',
    ],
    [1_000_000, 'UN MILLÓN DE PESOS M/CTE'],
    [1_500_000, 'UN MILLÓN QUINIENTOS MIL PESOS M/CTE'],
    [2_038_000, 'DOS MILLONES TREINTA Y OCHO MIL PESOS M/CTE'],
    [30_000_000, 'TREINTA MILLONES DE PESOS M/CTE'],
    [1_000_000_000, 'MIL MILLONES DE PESOS M/CTE'],
    [21_000_001, 'VEINTIÚN MILLONES UN PESOS M/CTE'],
  ])('%d → %s', (monto, esperado) => {
    expect(numeroALetras(monto)).toBe(esperado);
  });

  it('escribe los centavos como fracción', () => {
    expect(numeroALetras(1500.5)).toBe('MIL QUINIENTOS PESOS CON 50/100 M/CTE');
  });

  it('rechaza montos negativos o no finitos', () => {
    expect(() => numeroALetras(-1)).toThrow(RangeError);
    expect(() => numeroALetras(Number.NaN)).toThrow(RangeError);
  });

  it('enteroALetras rechaza decimales y valores fuera de rango', () => {
    expect(() => enteroALetras(1.5)).toThrow(RangeError);
    expect(() => enteroALetras(1e12)).toThrow(RangeError);
    expect(enteroALetras(0)).toBe('CERO');
  });
});
