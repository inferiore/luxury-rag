import { calcularTotales, hoyEnColombia, round2 } from './cotizacion-calculos';

describe('round2', () => {
  it('redondea a 2 decimales sin errores de coma flotante', () => {
    expect(round2(0.1 + 0.2)).toBe(0.3);
    expect(round2(1.005)).toBe(1.01);
    expect(round2(390000)).toBe(390000);
  });
});

describe('calcularTotales', () => {
  const lineas = [
    { nombre: 'Pao Pao', cantidad: 2, precioUnitario: 390000 },
    { nombre: 'City Tour', cantidad: 3, precioUnitario: 85000.5 },
  ];

  it('calcula subtotal por línea y total sin descuento', () => {
    const r = calcularTotales(lineas);
    expect(r.items.map((i) => i.subtotal)).toEqual([780000, 255001.5]);
    expect(r.subtotal).toBe(1035001.5);
    expect(r.descuento).toBe(0);
    expect(r.total).toBe(1035001.5);
  });

  it('conserva los demás campos de cada línea', () => {
    expect(calcularTotales(lineas).items[0].nombre).toBe('Pao Pao');
  });

  it('aplica el descuento', () => {
    const r = calcularTotales(lineas, 35001.5);
    expect(r.total).toBe(1000000);
  });

  it('limita el descuento al subtotal y nunca da total negativo', () => {
    const r = calcularTotales([{ cantidad: 1, precioUnitario: 100 }], 500);
    expect(r.descuento).toBe(100);
    expect(r.total).toBe(0);
  });

  it('ignora descuentos negativos', () => {
    const r = calcularTotales([{ cantidad: 1, precioUnitario: 100 }], -50);
    expect(r.descuento).toBe(0);
    expect(r.total).toBe(100);
  });

  it('devuelve ceros sin líneas', () => {
    expect(calcularTotales([])).toEqual({
      items: [],
      subtotal: 0,
      descuento: 0,
      total: 0,
    });
  });
});

describe('hoyEnColombia', () => {
  it('usa la zona horaria de Bogotá (UTC-5)', () => {
    // 03:00 UTC del 1 de enero = 22:00 del 31 de diciembre en Colombia
    expect(hoyEnColombia(new Date('2027-01-01T03:00:00Z'))).toBe('2026-12-31');
    expect(hoyEnColombia(new Date('2027-01-01T06:00:00Z'))).toBe('2027-01-01');
  });
});
