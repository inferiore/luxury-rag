import { DataSource, FindOperator, Repository } from 'typeorm';
import { CotizacionItem } from '../cotizaciones/entities/cotizacion-item.entity';
import { CotizacionPago } from '../pagos/entities/cotizacion-pago.entity';
import { ProveedorMovimiento } from './entities/proveedor-movimiento.entity';
import { Proveedor } from './entities/proveedor.entity';
import { ProveedoresRepository } from './proveedores.repository';

/** Query builder encadenable que registra las llamadas. */
function chainQb(result: Record<string, unknown> = {}) {
  const qb: Record<string, jest.Mock> = {};
  for (const m of [
    'orderBy',
    'addOrderBy',
    'skip',
    'take',
    'andWhere',
    'where',
    'innerJoinAndSelect',
    'leftJoinAndSelect',
    'setParameter',
    'subQuery',
    'select',
    'from',
  ]) {
    qb[m] = jest.fn().mockReturnThis();
  }
  qb.getQuery = jest.fn(() => '(SUBQUERY)');
  qb.getManyAndCount = jest
    .fn()
    .mockResolvedValue(result.manyAndCount ?? [[], 0]);
  qb.getMany = jest.fn().mockResolvedValue(result.many ?? []);
  return qb;
}

describe('ProveedoresRepository', () => {
  let provRepo: Record<string, jest.Mock>;
  let movRepo: Record<string, jest.Mock>;
  let itemQb: ReturnType<typeof chainQb>;
  let dataSource: { getRepository: jest.Mock };
  let repository: ProveedoresRepository;

  beforeEach(() => {
    const listQb = chainQb({ manyAndCount: [[{ id: 'p1' }], 1] });
    provRepo = {
      createQueryBuilder: jest.fn(() => listQb),
      find: jest.fn().mockResolvedValue([]),
      findOne: jest.fn().mockResolvedValue(null),
      create: jest.fn((d: object) => d),
      save: jest.fn((d: object) => Promise.resolve(d)),
    };
    movRepo = {
      find: jest.fn().mockResolvedValue([]),
      findOne: jest.fn().mockResolvedValue(null),
      create: jest.fn((d: object) => d),
      save: jest.fn((d: object) => Promise.resolve({ id: 'm1', ...d })),
      update: jest.fn().mockResolvedValue(undefined),
    };
    itemQb = chainQb({ many: [{ id: 'i1' }] });
    dataSource = {
      getRepository: jest.fn((entity) =>
        entity === CotizacionItem ? { createQueryBuilder: () => itemQb } : null,
      ),
    };
    repository = new ProveedoresRepository(
      provRepo as unknown as Repository<Proveedor>,
      movRepo as unknown as Repository<ProveedorMovimiento>,
      dataSource as unknown as DataSource,
    );
  });

  it('findPaginated busca sin distinguir mayúsculas y filtra por estado', async () => {
    const r = await repository.findPaginated({
      search: 'Islas',
      activo: true,
      page: 2,
      limit: 10,
    });
    const qb = provRepo.createQueryBuilder.mock.results[0].value as ReturnType<
      typeof chainQb
    >;
    expect(qb.skip).toHaveBeenCalledWith(10);
    expect(qb.take).toHaveBeenCalledWith(10);
    expect(qb.andWhere).toHaveBeenCalledWith(
      expect.stringContaining('LOWER(p.nombre) LIKE'),
      {
        pattern: '%islas%',
      },
    );
    expect(qb.andWhere).toHaveBeenCalledWith('p.activo = :activo', {
      activo: true,
    });
    expect(r).toEqual({ items: [{ id: 'p1' }], total: 1 });
  });

  it('findPaginated sin filtros no agrega condiciones', async () => {
    await repository.findPaginated({ page: 1, limit: 20 });
    const qb = provRepo.createQueryBuilder.mock.results[0].value as ReturnType<
      typeof chainQb
    >;
    expect(qb.andWhere).not.toHaveBeenCalled();
  });

  it('findByIds no consulta con lista vacía', async () => {
    await expect(repository.findByIds([])).resolves.toEqual([]);
    expect(provRepo.find).not.toHaveBeenCalled();
    await repository.findByIds(['a']);
    expect(provRepo.find).toHaveBeenCalledWith({
      where: { id: expect.any(FindOperator) },
    });
  });

  describe('findLineasQueCuentan', () => {
    it('solo líneas no canceladas del operador, de cotizaciones con un pago confirmado', async () => {
      const r = await repository.findLineasQueCuentan('p1');
      expect(itemQb.where).toHaveBeenCalledWith(
        'i.proveedorId = :proveedorId',
        {
          proveedorId: 'p1',
        },
      );
      expect(itemQb.andWhere).toHaveBeenCalledWith('i.cancelado = :cancelado', {
        cancelado: false,
      });
      // La subconsulta de pagos confirmados.
      const llamadas = itemQb.andWhere.mock.calls as unknown[][];
      const subFn = llamadas.find((c) => typeof c[0] === 'function')?.[0] as (
        q: unknown,
      ) => string;
      const sub = chainQb();
      expect(subFn({ subQuery: () => sub })).toBe(
        'i.cotizacionId IN (SUBQUERY)',
      );
      expect(sub.from).toHaveBeenCalledWith(CotizacionPago, 'p');
      expect(sub.where).toHaveBeenCalledWith('p.estado = :pagado');
      expect(itemQb.setParameter).toHaveBeenCalledWith('pagado', 'pagado');
      expect(itemQb.innerJoinAndSelect).toHaveBeenCalledWith(
        'i.cotizacion',
        'c',
      );
      expect(r).toEqual([{ id: 'i1' }]);
    });

    it('sin operador: todas las líneas que tengan alguno', async () => {
      await repository.findLineasQueCuentan();
      expect(itemQb.where).toHaveBeenCalledWith('i.proveedorId IS NOT NULL', {
        proveedorId: undefined,
      });
    });
  });

  it('movimientos: listado con quién registró, vigentes, crear y anular', async () => {
    await repository.findMovimientos('p1');
    expect(movRepo.find).toHaveBeenCalledWith({
      where: { proveedorId: 'p1' },
      relations: { creadoPor: true },
      order: { fecha: 'ASC', createdAt: 'ASC' },
    });
    await repository.findMovimientosVigentes();
    expect(movRepo.find).toHaveBeenLastCalledWith({
      where: { anuladoAt: expect.any(FindOperator) },
    });
    await expect(
      repository.createMovimiento({ monto: 1 }),
    ).resolves.toMatchObject({
      id: 'm1',
      monto: 1,
    });
    const at = new Date();
    await repository.anularMovimiento('m1', at);
    expect(movRepo.update).toHaveBeenCalledWith(
      { id: 'm1' },
      { anuladoAt: at },
    );
    await repository.findMovimientoById('m1');
    expect(movRepo.findOne).toHaveBeenCalledWith({ where: { id: 'm1' } });
  });

  it('findAll, findById, create y save delegan', async () => {
    await repository.findAll();
    expect(provRepo.find).toHaveBeenCalledWith({ order: { nombre: 'ASC' } });
    await repository.findById('p1');
    expect(provRepo.findOne).toHaveBeenCalledWith({ where: { id: 'p1' } });
    await repository.create({ nombre: 'X' });
    await repository.save({ id: 'p1' } as Proveedor);
    expect(provRepo.save).toHaveBeenCalledTimes(2);
  });
});
