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
  atajoActual,
  cobroOperadorEfectivo,
  cobroSegunAtajo,
  gananciaLinea,
  gananciaTotal,
  netoTotalLinea,
  saldoOperadorLinea,
  lineaDesdeProducto,
  lineaSubtotal,
  nextLineKey,
  parseAmount,
  payloadEnviarCotizacion,
  round2,
  tieneCambiosSinGuardar,
  tieneLineasConFecha,
  toUpsertPayload,
  validarDraft,
  validarHorarioLinea,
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
  horaInicio: '',
  horaFin: '',
  cantidad: 1,
  precioUnitario: 100,
  proveedorId: null,
  netoUnitario: null,
  cobroOperador: null,
  cancelado: false,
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

  it('copia el horario del producto (spec 16) o lo deja vacío', () => {
    expect(
      lineaDesdeProducto({ ...producto, horaInicio: '13:00', horaFin: '17:00' }),
    ).toMatchObject({ horaInicio: '13:00', horaFin: '17:00' });
    expect(lineaDesdeProducto(producto)).toMatchObject({ horaInicio: '', horaFin: '' });
  });
});

describe('validarHorarioLinea / tieneLineasConFecha', () => {
  it('acepta vacío, solo inicio o un rango válido', () => {
    expect(validarHorarioLinea({ horaInicio: '', horaFin: '' }, 1)).toEqual([]);
    expect(validarHorarioLinea({ horaInicio: '07:30', horaFin: '' }, 1)).toEqual([]);
    expect(validarHorarioLinea({ horaInicio: '08:00', horaFin: '12:00' }, 1)).toEqual([]);
  });

  it('rechaza formato inválido y fin no posterior al inicio', () => {
    expect(validarHorarioLinea({ horaInicio: '8:00', horaFin: '25:00' }, 2)).toEqual([
      'La hora de inicio de la línea 2 debe tener el formato HH:MM (24 h).',
      'La hora de fin de la línea 2 debe tener el formato HH:MM (24 h).',
    ]);
    expect(validarHorarioLinea({ horaInicio: '12:00', horaFin: '12:00' }, 3)).toEqual([
      'En la línea 3 la hora de fin debe ser posterior a la de inicio.',
    ]);
  });

  it('validarDraft incluye los errores de horario', () => {
    expect(
      validarDraft(draft({ lineas: [linea({ horaInicio: '17:00', horaFin: '13:00' })] })),
    ).toEqual(['En la línea 1 la hora de fin debe ser posterior a la de inicio.']);
  });

  it('payloadEnviarCotizacion agrega incluirCalendario solo si se marcó y hay fechas', () => {
    const conFecha = [{ fechaServicio: '2027-01-10' }];
    expect(payloadEnviarCotizacion('a@x.com', true, conFecha)).toEqual({
      to: 'a@x.com',
      incluirCalendario: true,
    });
    expect(payloadEnviarCotizacion('a@x.com', false, conFecha)).toEqual({ to: 'a@x.com' });
    expect(payloadEnviarCotizacion('a@x.com', true, [{ fechaServicio: '' }])).toEqual({
      to: 'a@x.com',
    });
  });

  it('tieneLineasConFecha', () => {
    expect(tieneLineasConFecha([{ fechaServicio: '' }])).toBe(false);
    expect(tieneLineasConFecha([{ fechaServicio: '' }, { fechaServicio: '2027-01-10' }])).toBe(true);
    expect(tieneLineasConFecha([])).toBe(false);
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
          lineas: [
            linea({
              nombre: ' Pao ',
              descripcion: ' ',
              fechaServicio: '2027-01-05',
              horaInicio: '08:00',
              horaFin: '12:00',
            }),
          ],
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
          horaInicio: '08:00',
          horaFin: '12:00',
          cantidad: 1,
          precioUnitario: 100,
          proveedorId: null,
          netoUnitario: null,
          cobroOperador: null,
          cancelado: false,
        },
      ],
    });
  });

  it('omite fechaEmision vacía y envía null en vacíos', () => {
    const payload = toUpsertPayload(draft());
    expect(payload).not.toHaveProperty('fechaEmision');
    expect(payload.observaciones).toBeNull();
    expect(payload.items[0].fechaServicio).toBeNull();
    expect(payload.items[0]).toMatchObject({ horaInicio: null, horaFin: null });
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
        { orden: 0, nombre: 'A', productoId: 'p1', producto, descripcion: 'd', fechaServicio: '2027-01-02', horaInicio: '13:00', horaFin: '17:00', cantidad: 2, precioUnitario: 1 },
      ],
    } as unknown as CotizacionDto;

    const d = draftDesdeCotizacion(cotizacion);
    expect(d).toMatchObject({ id: 'q1', numero: 7, estado: 'enviada', observaciones: '', cliente });
    expect(d.lineas.map((l) => l.nombre)).toEqual(['A', 'B']);
    expect(d.lineas[1]).toMatchObject({ descripcion: '', fechaServicio: '', horaInicio: '', horaFin: '' });
    expect(d.lineas[0]).toMatchObject({ horaInicio: '13:00', horaFin: '17:00' });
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
    expect(firmaDraft(draft({ lineas: [linea({ horaInicio: '08:00' })] }))).not.toBe(base);
    expect(firmaDraft(draft({ lineas: [linea({ horaFin: '12:00' })] }))).not.toBe(base);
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

describe('operador, neto y ganancia por línea (spec 19)', () => {
  const l = (over: Partial<LineaDraft> = {}) =>
    linea({ cantidad: 2, precioUnitario: 85000, netoUnitario: 50000, ...over });

  it('lineaDesdeProducto copia operador y neto del tour; cobro por defecto null (caso A)', () => {
    const nueva = lineaDesdeProducto({ ...producto, neto: 50000, proveedorId: 'op1' });
    expect(nueva).toMatchObject({
      proveedorId: 'op1',
      netoUnitario: 50000,
      cobroOperador: null,
      cancelado: false,
    });
    expect(lineaDesdeProducto(producto)).toMatchObject({ proveedorId: null, netoUnitario: null });
  });

  it('neto total, cobro efectivo y saldo con el operador (casos A, B y C)', () => {
    expect(netoTotalLinea(l())).toBe(100000);
    expect(cobroOperadorEfectivo(l())).toBe(100000);
    expect(saldoOperadorLinea(l())).toBe(0); // A por defecto
    expect(saldoOperadorLinea(l({ cobroOperador: 170000 }))).toBe(-70000); // B: te debe
    expect(saldoOperadorLinea(l({ cobroOperador: 0 }))).toBe(100000); // C: le debes
  });

  it('sin neto: neto total null, ganancia null y saldo calculado con 0', () => {
    const sinNeto = l({ netoUnitario: null });
    expect(netoTotalLinea(sinNeto)).toBeNull();
    expect(gananciaLinea(sinNeto)).toBeNull();
    expect(saldoOperadorLinea(sinNeto)).toBe(0);
    expect(saldoOperadorLinea({ ...sinNeto, cobroOperador: 5000 })).toBe(-5000);
  });

  it('ganancia de la línea = (precio − neto) × cantidad, con neto editado', () => {
    expect(gananciaLinea(l())).toBe(70000);
    expect(gananciaLinea(l({ netoUnitario: 45000 }))).toBe(80000);
    expect(gananciaLinea(l({ precioUnitario: 40000 }))).toBe(-20000);
  });

  it('ganancia total: sin canceladas ni líneas sin neto, menos el descuento', () => {
    const r = gananciaTotal(
      [l(), l({ netoUnitario: null }), l({ cancelado: true, netoUnitario: 0 })],
      10000,
    );
    expect(r).toEqual({ ganancia: 60000, sinNeto: 1, canceladas: 1 });
    expect(gananciaTotal([], 5000)).toEqual({ ganancia: 0, sinNeto: 0, canceladas: 0 });
  });

  it('atajos A/B/C y cuál está activo', () => {
    expect(cobroSegunAtajo('A', l())).toBe(100000);
    expect(cobroSegunAtajo('B', l())).toBe(170000);
    expect(cobroSegunAtajo('C', l())).toBe(0);
    expect(atajoActual(l())).toBe('A');
    expect(atajoActual(l({ cobroOperador: 100000 }))).toBe('A');
    expect(atajoActual(l({ cobroOperador: 170000 }))).toBe('B');
    expect(atajoActual(l({ cobroOperador: 0 }))).toBe('C');
    expect(atajoActual(l({ cobroOperador: 120000 }))).toBeNull();
  });

  it('payload, huella y carga incluyen los campos del operador', () => {
    const d = draft({
      lineas: [l({ proveedorId: 'op1', cobroOperador: 0, cancelado: true })],
    });
    expect(toUpsertPayload(d).items[0]).toMatchObject({
      proveedorId: 'op1',
      netoUnitario: 50000,
      cobroOperador: 0,
      cancelado: true,
    });
    const otra = draft({ lineas: [l({ proveedorId: 'op1', cobroOperador: 1, cancelado: true })] });
    expect(firmaDraft(d)).not.toBe(firmaDraft(otra));
    const cargada = draftDesdeCotizacion({
      id: 'q1',
      items: [
        {
          orden: 0,
          nombre: 'X',
          cantidad: 1,
          precioUnitario: 1,
          proveedorId: 'op1',
          netoUnitario: null,
          cobroOperador: 5,
          cancelado: true,
        },
      ],
    } as CotizacionDto);
    expect(cargada.lineas[0]).toMatchObject({
      proveedorId: 'op1',
      netoUnitario: null,
      cobroOperador: 5,
      cancelado: true,
    });
  });

  it('valida neto y cobro negativos', () => {
    expect(validarDraft(draft({ lineas: [l({ netoUnitario: -1, cobroOperador: -1 })] }))).toEqual([
      'La línea 1 tiene un neto inválido.',
      'La línea 1 tiene un cobro del operador inválido.',
    ]);
  });
});
