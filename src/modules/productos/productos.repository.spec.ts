import { In, Repository } from 'typeorm';
import { Producto } from './entities/producto.entity';
import {
  PRODUCTOS_SEARCH_LIMIT,
  ProductosRepository,
} from './productos.repository';

describe('ProductosRepository', () => {
  let qb: Record<string, jest.Mock>;
  let typeorm: Record<
    'createQueryBuilder' | 'findOne' | 'find' | 'save' | 'create',
    jest.Mock
  >;
  let repository: ProductosRepository;

  beforeEach(() => {
    qb = {
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      orderBy: jest.fn().mockReturnThis(),
      addOrderBy: jest.fn().mockReturnThis(),
      take: jest.fn().mockReturnThis(),
      skip: jest.fn().mockReturnThis(),
      select: jest.fn().mockReturnThis(),
      distinct: jest.fn().mockReturnThis(),
      getMany: jest.fn().mockResolvedValue([]),
      getManyAndCount: jest.fn().mockResolvedValue([[], 0]),
      getRawMany: jest.fn().mockResolvedValue([]),
    };
    typeorm = {
      createQueryBuilder: jest.fn().mockReturnValue(qb),
      findOne: jest.fn(),
      find: jest.fn().mockResolvedValue([]),
      save: jest.fn((p) => Promise.resolve(p as Producto)),
      create: jest.fn((p) => p as Producto),
    };
    repository = new ProductosRepository(
      typeorm as unknown as Repository<Producto>,
    );
  });

  it('search solo trae activos, ordenados, con límite', async () => {
    await repository.search();
    expect(qb.where).toHaveBeenCalledWith('p.activo = :activo', {
      activo: true,
    });
    expect(qb.take).toHaveBeenCalledWith(PRODUCTOS_SEARCH_LIMIT);
    expect(qb.andWhere).not.toHaveBeenCalled();
  });

  it('search filtra por nombre y destino sin distinguir mayúsculas', async () => {
    await repository.search('Bora', ' Cartagena ');
    expect(qb.andWhere).toHaveBeenCalledWith('LOWER(p.nombre) LIKE :pattern', {
      pattern: '%bora%',
    });
    expect(qb.andWhere).toHaveBeenCalledWith('LOWER(p.destino) = :destino', {
      destino: 'cartagena',
    });
  });

  it('findActivos trae solo los activos (spec 20)', async () => {
    typeorm.find.mockResolvedValue([{ id: 'a' }]);
    await expect(repository.findActivos()).resolves.toEqual([{ id: 'a' }]);
    expect(typeorm.find).toHaveBeenCalledWith({ where: { activo: true } });
  });

  it('findById busca por id', async () => {
    await repository.findById('a');
    expect(typeorm.findOne).toHaveBeenCalledWith({ where: { id: 'a' } });
  });

  it('findByIds usa IN y evita la consulta con lista vacía', async () => {
    await expect(repository.findByIds([])).resolves.toEqual([]);
    expect(typeorm.find).not.toHaveBeenCalled();
    await repository.findByIds(['a', 'b']);
    expect(typeorm.find).toHaveBeenCalledWith({
      where: { id: In(['a', 'b']) },
    });
  });

  it('save persiste', async () => {
    const p = { id: 'a' } as Producto;
    await expect(repository.save(p)).resolves.toBe(p);
  });

  describe('findPaginated', () => {
    it('sin filtros incluye inactivos y pagina', async () => {
      qb.getManyAndCount.mockResolvedValue([[{ id: 'a' }], 41]);
      const result = await repository.findPaginated({ page: 3, limit: 20 });
      expect(result).toEqual({ items: [{ id: 'a' }], total: 41 });
      expect(qb.skip).toHaveBeenCalledWith(40);
      expect(qb.take).toHaveBeenCalledWith(20);
      expect(qb.andWhere).not.toHaveBeenCalled();
      expect(qb.where).not.toHaveBeenCalled();
    });

    it('busca en nombre y slug, filtra destino y estado', async () => {
      await repository.findPaginated({
        search: 'Pao',
        destino: ' Cartagena ',
        activo: false,
        page: 1,
        limit: 10,
      });
      expect(qb.andWhere).toHaveBeenCalledWith(
        '(LOWER(p.nombre) LIKE :pattern OR LOWER(p.slug) LIKE :pattern)',
        { pattern: '%pao%' },
      );
      expect(qb.andWhere).toHaveBeenCalledWith('LOWER(p.destino) = :destino', {
        destino: 'cartagena',
      });
      expect(qb.andWhere).toHaveBeenCalledWith('p.activo = :activo', {
        activo: false,
      });
    });
  });

  it('findDestinos devuelve los destinos distintos ordenados', async () => {
    qb.getRawMany.mockResolvedValue([
      { destino: 'Cartagena' },
      { destino: 'Medellín' },
    ]);
    await expect(repository.findDestinos()).resolves.toEqual([
      'Cartagena',
      'Medellín',
    ]);
    expect(qb.distinct).toHaveBeenCalledWith(true);
    expect(qb.orderBy).toHaveBeenCalledWith('p.destino', 'ASC');
  });

  it('findSlugsStartingWith busca por prefijo sin comodines', async () => {
    qb.getRawMany.mockResolvedValue([
      { slug: 'pao-pao' },
      { slug: 'pao-pao-2' },
    ]);
    await expect(repository.findSlugsStartingWith('pao_pao%')).resolves.toEqual(
      ['pao-pao', 'pao-pao-2'],
    );
    expect(qb.where).toHaveBeenCalledWith('p.slug LIKE :prefix', {
      prefix: 'paopao%',
    });
  });

  it('create construye y guarda la entidad', async () => {
    await repository.create({ nombre: 'X' });
    expect(typeorm.create).toHaveBeenCalledWith({ nombre: 'X' });
    expect(typeorm.save).toHaveBeenCalledWith({ nombre: 'X' });
  });
});
