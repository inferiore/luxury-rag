import type { Cotizacion } from '../cotizaciones/entities/cotizacion.entity';
import {
  calcularResumen,
  conceptoRecibo,
  descripcionEnlaceBold,
  fechaPagoAt,
  mapBoldLinkStatus,
  recortarDescripcionBold,
  validarMontoPago,
} from './pagos-calculos';

const cot = (over: Partial<Cotizacion> = {}) =>
  ({
    tipo: 'cotizacion',
    numero: 7,
    cliente: { nombresApellidos: 'Ana Pérez' },
    ...over,
  }) as Cotizacion;

describe('calcularResumen', () => {
  it('suma solo los pagos en estado pagado', () => {
    expect(
      calcularResumen(1_000_000, [
        { estado: 'pagado', monto: 300_000 },
        { estado: 'pagado', monto: 200_000.1 },
        { estado: 'pendiente', monto: 500_000 },
        { estado: 'anulado', monto: 100_000 },
        { estado: 'vencido', monto: 100_000 },
      ]),
    ).toEqual({ total: 1_000_000, pagado: 500_000.1, saldo: 499_999.9 });
  });

  it('sin pagos el saldo es el total; puede quedar negativo', () => {
    expect(calcularResumen(500, [])).toEqual({
      total: 500,
      pagado: 0,
      saldo: 500,
    });
    expect(calcularResumen(100, [{ estado: 'pagado', monto: 150 }]).saldo).toBe(
      -50,
    );
  });
});

describe('validarMontoPago', () => {
  it('acepta montos entre 0 y el saldo', () => {
    expect(validarMontoPago(100, 100)).toBeNull();
    expect(validarMontoPago(0.01, 100)).toBeNull();
  });

  it.each([
    [0, 100, /mayor que cero/],
    [-5, 100, /mayor que cero/],
    [Number.NaN, 100, /mayor que cero/],
    [10, 0, /no tiene saldo/],
    [101, 100, /no puede superar el saldo/],
  ])('rechaza monto %p con saldo %p', (monto, saldo, re) => {
    expect(validarMontoPago(monto, saldo)).toMatch(re);
  });
});

describe('descripciones para Bold', () => {
  it('por defecto "Cotización N.º 007 — cliente"', () => {
    expect(descripcionEnlaceBold(cot())).toBe('Cotización N.º 007 — Ana Pérez');
    expect(
      descripcionEnlaceBold(cot({ tipo: 'itinerario', cliente: undefined })),
    ).toBe('Itinerario N.º 007');
  });

  it('recorta a 100 caracteres con elipsis', () => {
    const larga = descripcionEnlaceBold(
      cot({ cliente: { nombresApellidos: 'X'.repeat(200) } as never }),
    );
    expect(larga).toHaveLength(100);
    expect(larga.endsWith('…')).toBe(true);
    expect(recortarDescripcionBold('  a   b  ')).toBe('a b');
  });
});

describe('mapBoldLinkStatus', () => {
  it.each([
    ['PAID', 'pagado'],
    ['paid', 'pagado'],
    ['EXPIRED', 'vencido'],
    ['ACTIVE', 'pendiente'],
    ['PROCESSING', 'pendiente'],
    ['ALGO_NUEVO', 'pendiente'],
  ])('%s → %s', (status, estado) => {
    expect(mapBoldLinkStatus(status)).toBe(estado);
  });
});

describe('conceptoRecibo', () => {
  it('usa la descripción del pago si existe', () => {
    expect(conceptoRecibo({ descripcion: ' Anticipo tour ' }, cot(), 10)).toBe(
      'Anticipo tour',
    );
  });

  it('abono o pago total según el saldo que queda', () => {
    expect(conceptoRecibo({ descripcion: null }, cot(), 10)).toBe(
      'Abono a la cotización N.º 007',
    );
    expect(
      conceptoRecibo({ descripcion: '' }, cot({ tipo: 'itinerario' }), 0),
    ).toBe('Pago total al itinerario N.º 007');
  });
});

describe('fechaPagoAt', () => {
  it('fecha a mediodía de Colombia', () => {
    expect(fechaPagoAt('2026-12-30').toISOString()).toBe(
      '2026-12-30T17:00:00.000Z',
    );
  });
});
