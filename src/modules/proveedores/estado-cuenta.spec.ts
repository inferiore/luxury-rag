import {
  cobroOperadorEfectivo,
  compararFilas,
  construirEstadoCuenta,
  construirResumen,
  efectoMovimiento,
  estadoSaldo,
  FilaSinSaldo,
  netoTotal,
  saldoLinea,
  saldoProveedor,
} from './estado-cuenta';

const cargo = (
  over: Partial<Extract<FilaSinSaldo, { tipo: 'cargo' }>> = {},
): FilaSinSaldo => ({
  tipo: 'cargo',
  fecha: '2027-01-10',
  itemId: 'i1',
  cotizacionId: 'q1',
  cotizacionNumero: 1,
  tipoCotizacion: 'cotizacion',
  cliente: 'Ana',
  servicio: 'Tour',
  cantidad: 1,
  netoUnitario: 50000,
  netoTotal: 50000,
  cobroOperador: 0,
  cobroRegistrado: true,
  saldoLinea: 50000,
  orden: 0,
  ...over,
});

const pago = (
  over: Partial<Extract<FilaSinSaldo, { tipo: 'movimiento' }>> = {},
): FilaSinSaldo => ({
  tipo: 'movimiento',
  fecha: '2027-01-10',
  movimientoId: 'm1',
  direccion: 'agencia_a_proveedor',
  monto: 20000,
  metodo: 'transferencia',
  referencia: null,
  notas: null,
  anulado: false,
  creadoPor: 'Eder',
  orden: 1,
  ...over,
});

describe('fórmula de la línea (spec 19)', () => {
  const linea = { netoUnitario: 50000, cantidad: 2 };

  it('caso A: el operador cobra el neto → saldo 0 (también por defecto con cobro NULL)', () => {
    expect(saldoLinea({ ...linea, cobroOperador: 100000 })).toBe(0);
    expect(cobroOperadorEfectivo({ ...linea, cobroOperador: null })).toBe(
      100000,
    );
    expect(saldoLinea({ ...linea, cobroOperador: null })).toBe(0);
  });

  it('caso B: el operador cobra el precio al público → el operador debe la diferencia', () => {
    expect(saldoLinea({ ...linea, cobroOperador: 170000 })).toBe(-70000);
  });

  it('caso C: la agencia cobró todo → la agencia debe el neto total', () => {
    expect(saldoLinea({ ...linea, cobroOperador: 0 })).toBe(100000);
  });

  it('usa el neto y la cantidad editados en la venta', () => {
    expect(
      netoTotal({ netoUnitario: 45000.5, cantidad: 3, cobroOperador: 0 }),
    ).toBe(135001.5);
    expect(
      saldoLinea({ netoUnitario: 45000, cantidad: 3, cobroOperador: 100000 }),
    ).toBe(35000);
  });

  it('sin neto (líneas anteriores) cuenta como 0', () => {
    expect(
      netoTotal({ netoUnitario: null, cantidad: 2, cobroOperador: null }),
    ).toBe(0);
    expect(
      saldoLinea({ netoUnitario: null, cantidad: 2, cobroOperador: null }),
    ).toBe(0);
    expect(
      saldoLinea({ netoUnitario: null, cantidad: 1, cobroOperador: 30000 }),
    ).toBe(-30000);
  });
});

describe('movimientos y saldo', () => {
  it('la agencia paga → baja el saldo; el operador paga → sube; anulado no cuenta', () => {
    expect(
      efectoMovimiento({
        direccion: 'agencia_a_proveedor',
        monto: 10,
        anulado: false,
      }),
    ).toBe(-10);
    expect(
      efectoMovimiento({
        direccion: 'proveedor_a_agencia',
        monto: 10,
        anulado: false,
      }),
    ).toBe(10);
    expect(
      efectoMovimiento({
        direccion: 'proveedor_a_agencia',
        monto: 10,
        anulado: true,
      }),
    ).toBe(0);
  });

  it('estadoSaldo: positivo por pagar, negativo por cobrar, 0 al día', () => {
    expect(estadoSaldo(120000)).toBe('por_pagar');
    expect(estadoSaldo(-35000)).toBe('por_cobrar');
    expect(estadoSaldo(0)).toBe('al_dia');
    expect(estadoSaldo(0.001)).toBe('al_dia');
  });

  it('saldoProveedor = Σ líneas + Σ pagos', () => {
    expect(
      saldoProveedor(
        [
          { netoUnitario: 50000, cantidad: 2, cobroOperador: 0 },
          { netoUnitario: 50000, cantidad: 1, cobroOperador: 85000 },
        ],
        [
          { direccion: 'agencia_a_proveedor', monto: 40000, anulado: false },
          { direccion: 'proveedor_a_agencia', monto: 10000, anulado: false },
          { direccion: 'agencia_a_proveedor', monto: 99999, anulado: true },
        ],
      ),
    ).toBe(100000 - 35000 - 40000 + 10000);
  });
});

describe('construirEstadoCuenta', () => {
  it('ordena por fecha (cargos antes que pagos el mismo día) y acumula el saldo', () => {
    const estado = construirEstadoCuenta([
      pago({ fecha: '2027-01-12', monto: 30000, movimientoId: 'm2' }),
      cargo({ fecha: '2027-01-10', saldoLinea: 50000 }),
      pago({ fecha: '2027-01-10', monto: 20000 }),
      cargo({ fecha: '2027-01-11', itemId: 'i2', saldoLinea: -35000 }),
      pago({
        fecha: '2027-01-11',
        direccion: 'proveedor_a_agencia',
        monto: 5000,
        anulado: true,
        movimientoId: 'm3',
      }),
    ]);
    expect(
      estado.filas.map((f) => [f.fecha, f.tipo, f.efecto, f.saldo]),
    ).toEqual([
      ['2027-01-10', 'cargo', 50000, 50000],
      ['2027-01-10', 'movimiento', -20000, 30000],
      ['2027-01-11', 'cargo', -35000, -5000],
      ['2027-01-11', 'movimiento', 0, -5000],
      ['2027-01-12', 'movimiento', -30000, -35000],
    ]);
    expect(estado.saldoInicial).toBe(0);
    expect(estado.saldoFinal).toBe(-35000);
    expect(estado.estado).toBe('por_cobrar');
    expect(estado.totales).toEqual({
      cargos: 15000,
      pagadoAlProveedor: 50000,
      pagadoPorProveedor: 0,
    });
  });

  it('con rango: lo anterior a "desde" es el saldo inicial y lo posterior a "hasta" se omite', () => {
    const estado = construirEstadoCuenta(
      [
        cargo({ fecha: '2027-01-01', saldoLinea: 100000 }),
        pago({
          fecha: '2027-01-05',
          direccion: 'proveedor_a_agencia',
          monto: 10000,
        }),
        cargo({ fecha: '2027-01-20', saldoLinea: 7000 }),
        cargo({ fecha: '2027-02-01', saldoLinea: 999 }),
      ],
      { desde: '2027-01-05', hasta: '2027-01-31' },
    );
    expect(estado.saldoInicial).toBe(100000);
    expect(estado.filas.map((f) => f.saldo)).toEqual([110000, 117000]);
    expect(estado.saldoFinal).toBe(117000);
    expect(estado.totales.pagadoPorProveedor).toBe(10000);
    expect(estado).toMatchObject({ desde: '2027-01-05', hasta: '2027-01-31' });
  });

  it('sin filas: saldo 0 y al día', () => {
    expect(construirEstadoCuenta([])).toMatchObject({
      saldoInicial: 0,
      saldoFinal: 0,
      estado: 'al_dia',
      filas: [],
    });
  });

  it('compararFilas desempata por orden dentro del mismo tipo y fecha', () => {
    expect(
      compararFilas(cargo({ orden: 2 }), cargo({ orden: 1 })),
    ).toBeGreaterThan(0);
    expect(compararFilas(pago(), cargo())).toBeGreaterThan(0);
  });
});

describe('construirResumen', () => {
  it('saldo por operador y totales por cobrar / por pagar', () => {
    const resumen = construirResumen(
      [
        { id: 'a', nombre: 'A', activo: true },
        { id: 'b', nombre: 'B', activo: true },
        { id: 'c', nombre: 'C', activo: false },
      ],
      [
        {
          proveedorId: 'a',
          netoUnitario: 60000,
          cantidad: 2,
          cobroOperador: 0,
        },
        {
          proveedorId: 'b',
          netoUnitario: 50000,
          cantidad: 1,
          cobroOperador: 85000,
        },
        {
          proveedorId: 'c',
          netoUnitario: 50000,
          cantidad: 1,
          cobroOperador: null,
        },
      ],
      [
        {
          proveedorId: 'a',
          direccion: 'agencia_a_proveedor',
          monto: 20000,
          anulado: false,
        },
      ],
    );
    expect(resumen.proveedores).toEqual([
      {
        id: 'a',
        nombre: 'A',
        activo: true,
        saldo: 100000,
        estado: 'por_pagar',
      },
      {
        id: 'b',
        nombre: 'B',
        activo: true,
        saldo: -35000,
        estado: 'por_cobrar',
      },
      { id: 'c', nombre: 'C', activo: false, saldo: 0, estado: 'al_dia' },
    ]);
    expect(resumen.totalPorPagar).toBe(100000);
    expect(resumen.totalPorCobrar).toBe(35000);
  });
});
