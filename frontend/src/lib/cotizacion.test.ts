import { describe, expect, it } from 'vitest';
import type { ClienteDto, CotizacionDto, ProductoDto } from '../api/cotizaciones-types';
import {
  calcularTotales,
  describeCliente,
  draftDesdeCotizacion,
  emptyDraft,
  firmaDraft,
  formatMoney,
  formatNumero,
  lineaDesdeProducto,
  lineaSubtotal,
  nextLineKey,
  parseAmount,
  round2,
  tieneCambiosSinGuardar,
  toUpsertPayload,
  validarDraft,
  type CotizacionDraft,
  type LineaDraft,
} from './cotizacion';

const cliente = {
  id: 'c1',
  nombresApellidos: 'Ana Pérez',
  tipoIdentificacion: 'CC',
  numeroIdentificacion: '123',
  email: 'ana@x.com',
} as ClienteDto;

const producto = {
  id: 'p1',
  nombre: 'Pao Pao',
  destino: 'Cartagena',
  precioPublico: 390000,
} as ProductoDto;

const linea = (over: Partial<LineaDraft> = {}): LineaDraft => ({
  key: 'k',
  productoId: 'p1',
  producto: null,
  nombre: 'Pao Pao',
  descripcion: '',
  fechaServicio: '',
  cantidad: 1,
  precioUnitario: 100,
  ...over,
});

const draft = (over: Partial<CotizacionDraft> = {}): CotizacionDraft => ({
  ...emptyDraft(),
  cliente,
  lineas: [linea()],
  ...over,
});

describe('helpers numéricos', () => {
  it('round2', () => {
    expect(round2(0.1 + 0.2)).toBe(0.3);
  });

  it('parseAmount convierte input a número ≥ 0', () => {
    expect(parseAmount('1500.5')).toBe(1500.5);
    expect(parseAmount('')).toBe(0);
    expect(parseAmount('-3')).toBe(0);
    expect(parseAmount('abc')).toBe(0);
  });

  it('lineaSubtotal', () => {
    expect(lineaSubtotal({ cantidad: 3, precioUnitario: 85000.5 })).toBe(255001.5);
  });

  it('nextLineKey genera claves únicas', () => {
    expect(nextLineKey()).not.toBe(nextLineKey());
  });
});

describe('calcularTotales', () => {
  const lineas = [linea({ cantidad: 2, precioUnitario: 390000 }), linea({ precioUnitario: 85000 })];

  it('suma y aplica descuento', () => {
    expect(calcularTotales(lineas, 65000)).toEqual({
      subtotal: 865000,
      descuento: 65000,
      total: 800000,
    });
  });

  it('limita el descuento al subtotal y a ≥ 0', () => {
    expect(calcularTotales(lineas, 9e9).total).toBe(0);
    expect(calcularTotales(lineas, -1).descuento).toBe(0);
  });
});

describe('lineaDesdeProducto', () => {
  it('copia nombre, id y precio público', () => {
    expect(lineaDesdeProducto(producto, '2027-01-10')).toMatchObject({
      productoId: 'p1',
      producto,
      nombre: 'Pao Pao',
      fechaServicio: '2027-01-10',
      cantidad: 1,
      precioUnitario: 390000,
    });
  });

  it('sin fecha deja la fecha vacía', () => {
    expect(lineaDesdeProducto(producto).fechaServicio).toBe('');
  });
});

describe('validarDraft', () => {
  it('sin errores en un borrador válido', () => {
    expect(validarDraft(draft())).toEqual([]);
  });

  it('exige cliente y productos', () => {
    expect(validarDraft(draft({ cliente: null, lineas: [] }))).toEqual([
      'Selecciona un cliente.',
      'Agrega al menos un producto.',
    ]);
  });

  it('valida nombre, cantidad y precio de cada línea', () => {
    const errores = validarDraft(
      draft({ lineas: [linea({ nombre: ' ', cantidad: 0, precioUnitario: Number.NaN })] }),
    );
    expect(errores).toEqual([
      'La línea 1 no tiene nombre.',
      'La línea 1 debe tener una cantidad entera mayor a 0.',
      'La línea 1 tiene un precio inválido.',
    ]);
  });

  it('rechaza descuento negativo', () => {
    expect(validarDraft(draft({ descuento: -1 }))).toContain('El descuento no puede ser negativo.');
  });
});

describe('toUpsertPayload', () => {
  it('convierte el borrador al contrato del backend', () => {
    expect(
      toUpsertPayload(
        draft({
          tipo: 'itinerario',
          fechaEmision: '2027-01-01',
          descuento: 10,
          observaciones: '  pago 50%  ',
          lineas: [linea({ nombre: ' Pao ', descripcion: ' ', fechaServicio: '2027-01-05' })],
        }),
      ),
    ).toEqual({
      clienteId: 'c1',
      tipo: 'itinerario',
      fechaEmision: '2027-01-01',
      descuento: 10,
      observaciones: 'pago 50%',
      items: [
        {
          productoId: 'p1',
          nombre: 'Pao',
          descripcion: null,
          fechaServicio: '2027-01-05',
          cantidad: 1,
          precioUnitario: 100,
        },
      ],
    });
  });

  it('omite fechaEmision vacía y envía null en vacíos', () => {
    const payload = toUpsertPayload(draft());
    expect(payload).not.toHaveProperty('fechaEmision');
    expect(payload.observaciones).toBeNull();
    expect(payload.items[0].fechaServicio).toBeNull();
  });

  it('falla sin cliente', () => {
    expect(() => toUpsertPayload(draft({ cliente: null }))).toThrow();
  });
});

describe('draftDesdeCotizacion', () => {
  it('carga la cotización ordenando items y normalizando nulls', () => {
    const cotizacion = {
      id: 'q1',
      numero: 7,
      estado: 'enviada',
      enviadaA: 'ana@x.com',
      enviadaAt: '2027-01-01T00:00:00Z',
      tipo: 'cotizacion',
      cliente,
      fechaEmision: '2027-01-01',
      descuento: 0,
      observaciones: null,
      items: [
        { orden: 1, nombre: 'B', productoId: null, producto: null, descripcion: null, fechaServicio: null, cantidad: 1, precioUnitario: 2 },
        { orden: 0, nombre: 'A', productoId: 'p1', producto, descripcion: 'd', fechaServicio: '2027-01-02', cantidad: 2, precioUnitario: 1 },
      ],
    } as unknown as CotizacionDto;

    const d = draftDesdeCotizacion(cotizacion);
    expect(d).toMatchObject({ id: 'q1', numero: 7, estado: 'enviada', observaciones: '', cliente });
    expect(d.lineas.map((l) => l.nombre)).toEqual(['A', 'B']);
    expect(d.lineas[1]).toMatchObject({ descripcion: '', fechaServicio: '' });
  });

  it('tolera cotización sin items ni cliente', () => {
    const d = draftDesdeCotizacion({ id: 'q', numero: 1 } as CotizacionDto);
    expect(d.lineas).toEqual([]);
    expect(d.cliente).toBeNull();
  });
});

describe('formatos', () => {
  it('formatMoney en pesos', () => {
    expect(formatMoney(390000)).toMatch(/390\.000/);
  });

  it('formatNumero', () => {
    expect(formatNumero(7)).toBe('007');
    expect(formatNumero(null)).toBe('nueva');
  });

  it('describeCliente', () => {
    expect(describeCliente(cliente)).toBe('Ana Pérez · CC 123');
  });
});

describe('firmaDraft / tieneCambiosSinGuardar', () => {
  it('la firma ignora claves de UI, el producto cargado y espacios sobrantes', () => {
    const a = draft({ id: 'q1', observaciones: 'nota' });
    const b = draft({
      id: 'q1',
      observaciones: ' nota ',
      lineas: [linea({ key: 'otra', producto, nombre: ' Pao Pao ' })],
    });
    expect(firmaDraft(b)).toBe(firmaDraft(a));
  });

  it('la firma cambia con cliente, tipo, fecha, descuento o líneas', () => {
    const base = firmaDraft(draft());
    expect(firmaDraft(draft({ cliente: null }))).not.toBe(base);
    expect(firmaDraft(draft({ tipo: 'itinerario' }))).not.toBe(base);
    expect(firmaDraft(draft({ fechaEmision: '2027-01-01' }))).not.toBe(base);
    expect(firmaDraft(draft({ descuento: 1 }))).not.toBe(base);
    expect(firmaDraft(draft({ lineas: [linea({ cantidad: 2 })] }))).not.toBe(base);
    expect(firmaDraft(draft({ lineas: [] }))).not.toBe(base);
  });

  it('sin id o sin firma guardada siempre hay cambios', () => {
    const d = draft();
    expect(tieneCambiosSinGuardar(d, firmaDraft(d))).toBe(true);
    expect(tieneCambiosSinGuardar(draft({ id: 'q1' }), null)).toBe(true);
  });

  it('compara contra la firma guardada', () => {
    const guardado = draft({ id: 'q1' });
    const firma = firmaDraft(guardado);
    expect(tieneCambiosSinGuardar(guardado, firma)).toBe(false);
    expect(tieneCambiosSinGuardar({ ...guardado, descuento: 5 }, firma)).toBe(true);
  });
});
