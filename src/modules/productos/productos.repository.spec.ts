import { In, Repository } from 'typeorm';
import { Producto } from './entities/producto.entity';
import {
  PRODUCTOS_SEARCH_LIMIT,
  ProductosRepository,
} from './productos.repository';

describe('ProductosRepository', () => {
  let qb: Record<string, jest.Mock>;
  let typeorm: jest.Mocked<
    Pick<
      Repository<Producto>,
      'createQueryBuilder' | 'findOne' | 'find' | 'save'
    >
  >;
  let repository: ProductosRepository;

  beforeEach(() => {
    qb = {
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      orderBy: jest.fn().mockReturnThis(),
      addOrderBy: jest.fn().mockReturnThis(),
      take: jest.fn().mockReturnThis(),
      getMany: jest.fn().mockResolvedValue([]),
    };
    typeorm = {
      createQueryBuilder: jest.fn().mockReturnValue(qb),
      findOne: jest.fn(),
      find: jest.fn().mockResolvedValue([]),
      save: jest.fn((p) => Promise.resolve(p as Producto)),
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
});
