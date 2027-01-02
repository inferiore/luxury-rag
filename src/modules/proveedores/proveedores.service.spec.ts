import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { CotizacionItem } from '../cotizaciones/entities/cotizacion-item.entity';
import { ProveedorMovimiento } from './entities/proveedor-movimiento.entity';
import { Proveedor } from './entities/proveedor.entity';
import { ProveedoresRepository } from './proveedores.repository';
import {
  cargoDesdeLinea,
  filaDesdeMovimiento,
  ProveedoresService,
  toMovimientoPublico,
} from './proveedores.service';

const linea = (over: Partial<CotizacionItem> = {}) =>
  ({
    id: 'i1',
    cotizacionId: 'q1',
    nombre: 'Tour Islas',
    cantidad: 2,
    netoUnitario: 50000,
    cobroOperador: null,
    fechaServicio: '2027-01-10',
    proveedorId: 'p1',
    cotizacion: {
      numero: 7,
      tipo: 'itinerario',
      fechaEmision: '2027-01-01',
      cliente: { nombresApellidos: 'Ana Pérez' },
    },
    ...over,
  }) as CotizacionItem;

const movimiento = (over: Partial<ProveedorMovimiento> = {}) =>
  ({
    id: 'm1',
    proveedorId: 'p1',
    direccion: 'agencia_a_proveedor',
    monto: 30000,
    fecha: '2027-01-12',
    metodo: 'transferencia',
    referencia: 'TRX-1',
    notas: null,
    creadoPorId: 'u1',
    creadoPor: { id: 'u1', nombre: 'Eder', passwordHash: 'secreto' },
    anuladoAt: null,
    createdAt: new Date('2027-01-12T15:00:00Z'),
    ...over,
  }) as ProveedorMovimiento;

describe('ProveedoresService', () => {
  let repository: jest.Mocked<
    Pick<
      ProveedoresRepository,
      | 'findPaginated'
      | 'findAll'
      | 'findById'
      | 'findByIds'
      | 'create'
      | 'save'
      | 'findLineasQueCuentan'
      | 'findMovimientos'
      | 'findMovimientosVigentes'
      | 'findMovimientoById'
      | 'createMovimiento'
      | 'anularMovimiento'
    >
  >;
  let service: ProveedoresService;
  const proveedor = { id: 'p1', nombre: 'Operador', activo: true } as Proveedor;

  beforeEach(() => {
    repository = {
      findPaginated: jest
        .fn()
        .mockResolvedValue({ items: [proveedor], total: 41 }),
      findAll: jest.fn().mockResolvedValue([proveedor]),
      findById: jest.fn().mockResolvedValue(proveedor),
      findByIds: jest.fn().mockResolvedValue([proveedor]),
      create: jest.fn((d) =>
        Promise.resolve({ id: 'nuevo', ...d } as Proveedor),
      ),
      save: jest.fn((p) => Promise.resolve(p)),
      findLineasQueCuentan: jest.fn().mockResolvedValue([]),
      findMovimientos: jest.fn().mockResolvedValue([]),
      findMovimientosVigentes: jest.fn().mockResolvedValue([]),
      findMovimientoById: jest.fn(),
      createMovimiento: jest.fn((d) =>
        Promise.resolve({
          id: 'm9',
          createdAt: new Date(0),
          ...d,
        } as ProveedorMovimiento),
      ),
      anularMovimiento: jest.fn().mockResolvedValue(undefined),
    };
    service = new ProveedoresService(
      repository as unknown as ProveedoresRepository,
    );
  });

  it('list pagina', async () => {
    const r = await service.list({ page: 2, limit: 20, search: 'op' });
    expect(repository.findPaginated).toHaveBeenCalledWith({
      page: 2,
      limit: 20,
      search: 'op',
    });
    expect(r).toMatchObject({ total: 41, page: 2, limit: 20, totalPages: 3 });
  });

  it('findById lanza 404', async () => {
    repository.findById.mockResolvedValue(null);
    await expect(service.findById('x')).rejects.toThrow(NotFoundException);
  });

  describe('assertExisten', () => {
    it('ignora vacíos y no consulta si no hay ids', async () => {
      await service.assertExisten([null, undefined]);
      expect(repository.findByIds).not.toHaveBeenCalled();
    });

    it('deduplica y falla con 400 si falta alguno', async () => {
      await service.assertExisten(['p1', 'p1']);
      expect(repository.findByIds).toHaveBeenCalledWith(['p1']);
      await expect(service.assertExisten(['p1', 'p2'])).rejects.toThrow(
        BadRequestException,
      );
    });
  });

  it('create aplica defaults y pasa el email a minúsculas', async () => {
    await service.create({ nombre: 'Op', email: 'OP@X.COM' });
    expect(repository.create).toHaveBeenCalledWith({
      nombre: 'Op',
      nit: null,
      contactoNombre: null,
      telefono: null,
      email: 'op@x.com',
      banco: null,
      tipoCuenta: null,
      numeroCuenta: null,
      titularCuenta: null,
      notas: null,
      activo: true,
    });
  });

  it('update solo cambia los campos enviados (null borra)', async () => {
    repository.findById.mockResolvedValue({
      ...proveedor,
      nit: '900',
      banco: 'X',
    });
    const r = await service.update('p1', {
      nit: null,
      activo: false,
      email: 'A@B.CO',
    });
    expect(r).toMatchObject({
      nit: null,
      banco: 'X',
      activo: false,
      email: 'a@b.co',
    });
  });

  describe('estadoCuenta', () => {
    it('combina cargos y pagos del operador con saldo acumulado', async () => {
      repository.findLineasQueCuentan.mockResolvedValue([
        linea({ cobroOperador: 0 }),
        linea({
          id: 'i2',
          cantidad: 1,
          cobroOperador: null,
          fechaServicio: null,
        }),
      ]);
      repository.findMovimientos.mockResolvedValue([movimiento()]);
      const estado = await service.estadoCuenta('p1', {});
      expect(repository.findLineasQueCuentan).toHaveBeenCalledWith('p1');
      expect(estado.proveedor).toBe(proveedor);
      expect(estado.filas.map((f) => [f.fecha, f.tipo, f.saldo])).toEqual([
        // sin fecha de servicio → fecha de emisión
        ['2027-01-01', 'cargo', 0],
        ['2027-01-10', 'cargo', 100000],
        ['2027-01-12', 'movimiento', 70000],
      ]);
      expect(estado.saldoFinal).toBe(70000);
      expect(estado.estado).toBe('por_pagar');
    });

    it('400 si desde > hasta; 404 si el operador no existe', async () => {
      await expect(
        service.estadoCuenta('p1', {
          desde: '2027-02-01',
          hasta: '2027-01-01',
        }),
      ).rejects.toThrow(BadRequestException);
      repository.findById.mockResolvedValue(null);
      await expect(service.estadoCuenta('x')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  it('resumen usa las líneas que cuentan y los pagos vigentes', async () => {
    repository.findAll.mockResolvedValue([
      proveedor,
      { id: 'p2', nombre: 'Otro', activo: true } as Proveedor,
    ]);
    repository.findLineasQueCuentan.mockResolvedValue([
      linea({ cobroOperador: 0 }),
      linea({ id: 'i2', proveedorId: 'p2', cantidad: 1, cobroOperador: 85000 }),
    ]);
    repository.findMovimientosVigentes.mockResolvedValue([movimiento()]);
    const r = await service.resumen();
    expect(repository.findLineasQueCuentan).toHaveBeenCalledWith();
    expect(r.proveedores.map((p) => [p.id, p.saldo, p.estado])).toEqual([
      ['p1', 70000, 'por_pagar'],
      ['p2', -35000, 'por_cobrar'],
    ]);
    expect(r).toMatchObject({ totalPorPagar: 70000, totalPorCobrar: 35000 });
  });

  describe('movimientos', () => {
    it('crea con fecha de hoy por defecto y quien lo registró', async () => {
      const r = await service.crearMovimiento(
        'p1',
        { direccion: 'proveedor_a_agencia', monto: 35000, metodo: 'efectivo' },
        { id: 'u1' },
      );
      const [data] = repository.createMovimiento.mock.calls[0];
      expect(data).toMatchObject({
        proveedorId: 'p1',
        direccion: 'proveedor_a_agencia',
        monto: 35000,
        metodo: 'efectivo',
        referencia: null,
        notas: null,
        creadoPorId: 'u1',
        anuladoAt: null,
      });
      expect(data.fecha).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(r).not.toHaveProperty('creadoPor');
    });

    it('rechaza fecha futura y operador inexistente', async () => {
      await expect(
        service.crearMovimiento('p1', {
          direccion: 'agencia_a_proveedor',
          monto: 1,
          metodo: 'otro',
          fecha: '2999-01-01',
        }),
      ).rejects.toThrow(BadRequestException);
      repository.findById.mockResolvedValue(null);
      await expect(
        service.crearMovimiento('x', {
          direccion: 'agencia_a_proveedor',
          monto: 1,
          metodo: 'otro',
        }),
      ).rejects.toThrow(NotFoundException);
      expect(repository.createMovimiento).not.toHaveBeenCalled();
    });

    it('anular: marca anulado_at; 404 si no existe; 409 si ya estaba anulado', async () => {
      repository.findMovimientoById.mockResolvedValueOnce(movimiento());
      const r = await service.anularMovimiento('m1');
      expect(repository.anularMovimiento).toHaveBeenCalledWith(
        'm1',
        expect.any(Date),
      );
      expect(r.anuladoAt).toBeInstanceOf(Date);
      repository.findMovimientoById.mockResolvedValueOnce(null);
      await expect(service.anularMovimiento('x')).rejects.toThrow(
        NotFoundException,
      );
      repository.findMovimientoById.mockResolvedValueOnce(
        movimiento({ anuladoAt: new Date() }),
      );
      await expect(service.anularMovimiento('m1')).rejects.toThrow(
        ConflictException,
      );
    });
  });
});

describe('mapeos', () => {
  it('cargoDesdeLinea calcula neto, cobro efectivo y saldo', () => {
    expect(cargoDesdeLinea(linea({ cobroOperador: 170000 }), 3)).toMatchObject({
      tipo: 'cargo',
      fecha: '2027-01-10',
      cotizacionNumero: 7,
      tipoCotizacion: 'itinerario',
      cliente: 'Ana Pérez',
      servicio: 'Tour Islas',
      netoTotal: 100000,
      cobroOperador: 170000,
      cobroRegistrado: true,
      saldoLinea: -70000,
      orden: 3,
    });
    expect(cargoDesdeLinea(linea(), 0)).toMatchObject({
      cobroOperador: 100000,
      cobroRegistrado: false,
      saldoLinea: 0,
    });
  });

  it('filaDesdeMovimiento y toMovimientoPublico no exponen el usuario completo', () => {
    const fila = filaDesdeMovimiento(movimiento({ anuladoAt: new Date() }));
    expect(fila).toMatchObject({
      tipo: 'movimiento',
      anulado: true,
      creadoPor: 'Eder',
    });
    expect(JSON.stringify(fila)).not.toContain('secreto');
    expect(JSON.stringify(toMovimientoPublico(movimiento()))).not.toContain(
      'secreto',
    );
  });
});
