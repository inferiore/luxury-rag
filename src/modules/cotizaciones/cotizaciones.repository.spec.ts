import {
  DataSource,
  EntityManager,
  QueryFailedError,
  Repository,
} from 'typeorm';
import {
  COTIZACIONES_LIST_LIMIT,
  CotizacionHeader,
  CotizacionesRepository,
  NUMERO_MAX_ATTEMPTS,
} from './cotizaciones.repository';
import { CotizacionItem } from './entities/cotizacion-item.entity';
import { Cotizacion } from './entities/cotizacion.entity';
import { CotizacionPago } from '../pagos/entities/cotizacion-pago.entity';

describe('CotizacionesRepository', () => {
  const header: CotizacionHeader = {
    clienteId: 'c1',
    tipo: 'cotizacion',
    moneda: 'COP',
    fechaEmision: '2027-01-01',
    subtotal: 100,
    descuento: 0,
    total: 100,
    observaciones: null,
  };
  const itemData = {
    productoId: null,
    orden: 0,
    nombre: 'X',
    descripcion: null,
    fechaServicio: null,
    cantidad: 1,
    precioUnitario: 100,
    subtotal: 100,
  };

  let maxNumero: number | string | null;
  let cotRepo: Record<string, jest.Mock>;
  let itemRepo: Record<string, jest.Mock>;
  let manager: Record<string, jest.Mock>;
  let dataSource: { transaction: jest.Mock; getRepository: jest.Mock };
  let pagosQb: Record<string, jest.Mock>;
  let typeorm: Record<string, jest.Mock>;
  let listQb: Record<string, jest.Mock>;
  let repository: CotizacionesRepository;

  const runInTransaction = (fn: (m: EntityManager) => Promise<unknown>) =>
    fn(manager as unknown as EntityManager);

  beforeEach(() => {
    maxNumero = 6;
    const maxQb = {
      select: jest.fn().mockReturnThis(),
      getRawOne: jest.fn(() => Promise.resolve({ max: maxNumero })),
    };
    cotRepo = {
      createQueryBuilder: jest.fn(() => maxQb),
      create: jest.fn((d: object) => d),
      save: jest.fn((d: object) => Promise.resolve({ ...d, id: 'q1' })),
    };
    itemRepo = {
      create: jest.fn((d: object) => d),
      save: jest.fn((d: object) => Promise.resolve(d)),
    };
    manager = {
      getRepository: jest.fn((entity) =>
        entity === Cotizacion ? cotRepo : itemRepo,
      ),
      update: jest.fn(),
      delete: jest.fn(),
    };
    pagosQb = {
      select: jest.fn().mockReturnThis(),
      addSelect: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      groupBy: jest.fn().mockReturnThis(),
      getRawMany: jest
        .fn()
        .mockResolvedValue([{ cotizacionId: 'q1', pagado: '1500.50' }]),
    };
    dataSource = {
      transaction: jest.fn(runInTransaction),
      getRepository: jest.fn(() => ({
        createQueryBuilder: jest.fn(() => pagosQb),
      })),
    };
    listQb = {
      leftJoinAndSelect: jest.fn().mockReturnThis(),
      orderBy: jest.fn().mockReturnThis(),
      take: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      getMany: jest.fn().mockResolvedValue([]),
    };
    typeorm = {
      findOne: jest.fn(),
      update: jest.fn(),
      createQueryBuilder: jest.fn(() => listQb),
    };
    repository = new CotizacionesRepository(
      typeorm as unknown as Repository<Cotizacion>,
      dataSource as unknown as DataSource,
    );
  });

  describe('createWithItems', () => {
    it('asigna MAX(numero)+1, guarda en borrador e inserta items en la transacción', async () => {
      await expect(
        repository.createWithItems(header, [itemData]),
      ).resolves.toBe('q1');
      expect(cotRepo.save).toHaveBeenCalledWith(
        expect.objectContaining({
          numero: 7,
          estado: 'borrador',
          clienteId: 'c1',
        }),
      );
      expect(itemRepo.save).toHaveBeenCalledWith([
        expect.objectContaining({ nombre: 'X', cotizacionId: 'q1' }),
      ]);
    });

    it('empieza en 1 sin cotizaciones previas (MAX null)', async () => {
      maxNumero = null;
      await repository.createWithItems(header, []);
      expect(cotRepo.save).toHaveBeenCalledWith(
        expect.objectContaining({ numero: 1 }),
      );
      expect(itemRepo.save).not.toHaveBeenCalled();
    });

    it('acepta MAX como string (driver pg)', async () => {
      maxNumero = '41';
      await repository.createWithItems(header, []);
      expect(cotRepo.save).toHaveBeenCalledWith(
        expect.objectContaining({ numero: 42 }),
      );
    });

    it('reintenta si choca el número único', async () => {
      dataSource.transaction
        .mockRejectedValueOnce(
          new QueryFailedError('INSERT', [], new Error('dup')),
        )
        .mockImplementationOnce(runInTransaction);
      await expect(repository.createWithItems(header, [])).resolves.toBe('q1');
      expect(dataSource.transaction).toHaveBeenCalledTimes(2);
    });

    it('se rinde tras el máximo de intentos', async () => {
      dataSource.transaction.mockRejectedValue(
        new QueryFailedError('INSERT', [], new Error('dup')),
      );
      await expect(repository.createWithItems(header, [])).rejects.toThrow(
        QueryFailedError,
      );
      expect(dataSource.transaction).toHaveBeenCalledTimes(NUMERO_MAX_ATTEMPTS);
    });

    it('no reintenta errores que no son de base de datos', async () => {
      dataSource.transaction.mockRejectedValue(new Error('otro'));
      await expect(repository.createWithItems(header, [])).rejects.toThrow(
        'otro',
      );
      expect(dataSource.transaction).toHaveBeenCalledTimes(1);
    });
  });

  it('replaceWithItems actualiza cabecera en borrador, borra e inserta items', async () => {
    await repository.replaceWithItems('q1', header, [itemData]);
    expect(manager.update).toHaveBeenCalledWith(
      Cotizacion,
      { id: 'q1' },
      expect.objectContaining({ estado: 'borrador', total: 100 }),
    );
    expect(manager.delete).toHaveBeenCalledWith(CotizacionItem, {
      cotizacionId: 'q1',
    });
    expect(itemRepo.save).toHaveBeenCalled();
  });

  it('replaceWithItems guarda elaborado_por si viene (spec 18)', async () => {
    await repository.replaceWithItems(
      'q1',
      { ...header, elaboradoPorId: 'u1' },
      [],
    );
    expect(manager.update).toHaveBeenCalledWith(
      Cotizacion,
      { id: 'q1' },
      expect.objectContaining({ elaboradoPorId: 'u1' }),
    );
  });

  it('findById carga cliente e items con producto, ordenados', async () => {
    await repository.findById('q1');
    expect(typeorm.findOne).toHaveBeenCalledWith({
      where: { id: 'q1' },
      relations: { cliente: true, items: { producto: true } },
      order: { items: { orden: 'ASC' } },
    });
  });

  describe('pagadoPorCotizacion', () => {
    it('suma los pagos en estado pagado agrupando por cotización', async () => {
      const mapa = await repository.pagadoPorCotizacion(['q1', 'q2']);
      expect(mapa).toEqual(new Map([['q1', 1500.5]]));
      expect(dataSource.getRepository).toHaveBeenCalledWith(CotizacionPago);
      expect(pagosQb.where).toHaveBeenCalledWith('p.estado = :estado', {
        estado: 'pagado',
      });
      expect(pagosQb.andWhere).toHaveBeenCalledWith(
        'p.cotizacionId IN (:...ids)',
        { ids: ['q1', 'q2'] },
      );
    });

    it('sin ids no consulta la base', async () => {
      await expect(repository.pagadoPorCotizacion([])).resolves.toEqual(
        new Map(),
      );
      expect(dataSource.getRepository).not.toHaveBeenCalled();
    });
  });

  describe('findRecent', () => {
    it('sin búsqueda trae las últimas con cliente', async () => {
      await repository.findRecent();
      expect(listQb.leftJoinAndSelect).toHaveBeenCalledWith(
        'c.cliente',
        'cliente',
      );
      expect(listQb.take).toHaveBeenCalledWith(COTIZACIONES_LIST_LIMIT);
      expect(listQb.where).not.toHaveBeenCalled();
    });

    it('un término numérico busca por número', async () => {
      await repository.findRecent(' 12 ');
      expect(listQb.where).toHaveBeenCalledWith('c.numero = :numero', {
        numero: 12,
      });
    });

    it('un término de texto busca por nombre del cliente', async () => {
      await repository.findRecent('Ana');
      expect(listQb.where).toHaveBeenCalledWith(
        'LOWER(cliente.nombresApellidos) LIKE :pattern',
        { pattern: '%ana%' },
      );
    });
  });

  it('markSent cambia estado, destinatario y fecha', async () => {
    const at = new Date();
    await repository.markSent('q1', 'ana@x.com', at);
    expect(typeorm.update).toHaveBeenCalledWith(
      { id: 'q1' },
      { estado: 'enviada', enviadaA: 'ana@x.com', enviadaAt: at },
    );
  });

  it('savePdfRef guarda la referencia sin mover updated_at', async () => {
    const at = new Date('2027-01-02T10:00:00Z');
    const updatedAt = new Date('2027-01-01T08:00:00Z');
    const ref = {
      pdfPath: 'q1/Cotizacion-001.pdf',
      pdfHash: 'abc',
      pdfGeneratedAt: at,
    };
    await repository.savePdfRef('q1', ref, updatedAt);
    expect(typeorm.update).toHaveBeenCalledWith(
      { id: 'q1' },
      { ...ref, updatedAt },
    );
  });
});
