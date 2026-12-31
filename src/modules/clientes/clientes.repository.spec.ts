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
      getMany: jest.fn().mockResolvedValue([]),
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
});
