import { Repository } from 'typeorm';
import {
  CLIENTES_SEARCH_LIMIT,
  ClientesRepository,
} from './clientes.repository';
import { Cliente } from './entities/cliente.entity';

describe('ClientesRepository', () => {
  let qb: Record<string, jest.Mock>;
  let typeorm: jest.Mocked<
    Pick<
      Repository<Cliente>,
      'createQueryBuilder' | 'findOne' | 'create' | 'save'
    >
  >;
  let repository: ClientesRepository;

  beforeEach(() => {
    qb = {
      orderBy: jest.fn().mockReturnThis(),
      take: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      skip: jest.fn().mockReturnThis(),
      getMany: jest.fn().mockResolvedValue([]),
      getManyAndCount: jest.fn().mockResolvedValue([[{ id: 'c1' }], 41]),
    };
    typeorm = {
      createQueryBuilder: jest.fn().mockReturnValue(qb),
      findOne: jest.fn().mockResolvedValue(null),
      create: jest.fn((d) => d as Cliente),
      save: jest.fn((d) => Promise.resolve(d as Cliente)),
    };
    repository = new ClientesRepository(
      typeorm as unknown as Repository<Cliente>,
    );
  });

  it('search sin término lista ordenado por nombre con límite', async () => {
    await repository.search();
    expect(qb.orderBy).toHaveBeenCalledWith('c.nombresApellidos', 'ASC');
    expect(qb.take).toHaveBeenCalledWith(CLIENTES_SEARCH_LIMIT);
    expect(qb.where).not.toHaveBeenCalled();
  });

  it('search con término filtra por nombre o identificación (LOWER LIKE)', async () => {
    await repository.search('  Ana ');
    const [condition, params] = qb.where.mock.calls[0] as [string, unknown];
    expect(condition).toContain('LOWER(c.nombresApellidos) LIKE :pattern');
    expect(condition).toContain('LOWER(c.numeroIdentificacion) LIKE :pattern');
    expect(params).toEqual({ pattern: '%ana%' });
  });

  it('findById busca por id', async () => {
    await repository.findById('c1');
    expect(typeorm.findOne).toHaveBeenCalledWith({ where: { id: 'c1' } });
  });

  it('findByIdentificacion busca por tipo y número', async () => {
    await repository.findByIdentificacion('CC', '123');
    expect(typeorm.findOne).toHaveBeenCalledWith({
      where: { tipoIdentificacion: 'CC', numeroIdentificacion: '123' },
    });
  });

  it('create construye y guarda la entidad', async () => {
    await repository.create({ nombresApellidos: 'Ana' });
    expect(typeorm.create).toHaveBeenCalledWith({ nombresApellidos: 'Ana' });
    expect(typeorm.save).toHaveBeenCalled();
  });

  it('save persiste la entidad', async () => {
    const c = { id: 'c1' } as Cliente;
    await expect(repository.save(c)).resolves.toBe(c);
  });

  describe('findPaginated', () => {
    it('pagina con skip/take y devuelve items y total', async () => {
      const r = await repository.findPaginated({ page: 3, limit: 20 });
      expect(qb.skip).toHaveBeenCalledWith(40);
      expect(qb.take).toHaveBeenCalledWith(20);
      expect(r).toEqual({ items: [{ id: 'c1' }], total: 41 });
      expect(qb.andWhere).not.toHaveBeenCalled();
    });

    it('aplica búsqueda (nombre, id, email, teléfono), ciudad y tipo', async () => {
      await repository.findPaginated({
        page: 1,
        limit: 20,
        search: '+57',
        ciudad: 'Bogo',
        tipoIdentificacion: 'CC',
      });
      const calls = qb.andWhere.mock.calls as [
        string,
        Record<string, string>,
      ][];
      expect(calls[0][0]).toContain('LOWER(c.email) LIKE :pattern');
      expect(calls[0][0]).toContain('c.telefono LIKE :pattern');
      expect(calls[0][1]).toEqual({ pattern: '%+57%' });
      expect(calls[1]).toEqual([
        'LOWER(c.ciudad) LIKE :ciudad',
        { ciudad: '%bogo%' },
      ]);
      expect(calls[2]).toEqual([
        'c.tipoIdentificacion = :tipo',
        { tipo: 'CC' },
      ]);
    });
  });
});
