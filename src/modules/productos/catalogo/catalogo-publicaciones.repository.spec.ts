import type { Repository } from 'typeorm';
import type { CatalogoPublicacion } from './catalogo-publicacion.entity';
import { CatalogoPublicacionesRepository } from './catalogo-publicaciones.repository';

describe('CatalogoPublicacionesRepository (spec 20)', () => {
  let orm: { create: jest.Mock; save: jest.Mock; find: jest.Mock };
  let repository: CatalogoPublicacionesRepository;

  beforeEach(() => {
    orm = {
      create: jest.fn((d: unknown) => ({ ...(d as object), id: 'n1' })),
      save: jest.fn((e: unknown) => Promise.resolve(e)),
      find: jest.fn().mockResolvedValue([]),
    };
    repository = new CatalogoPublicacionesRepository(
      orm as unknown as Repository<CatalogoPublicacion>,
    );
  });

  it('registrar crea y guarda la fila', async () => {
    const data = {
      publicadoPorId: 'u1',
      hash: 'a'.repeat(64),
      tamanoBytes: 1200,
      cantidadTours: 28,
    };
    await expect(repository.registrar(data)).resolves.toEqual({
      ...data,
      id: 'n1',
    });
    expect(orm.create).toHaveBeenCalledWith(data);
    expect(orm.save).toHaveBeenCalled();
  });

  it('findUltima trae la más reciente con su usuario', async () => {
    const fila = { id: 'p1' };
    orm.find.mockResolvedValue([fila]);
    await expect(repository.findUltima()).resolves.toBe(fila);
    expect(orm.find).toHaveBeenCalledWith({
      relations: { publicadoPor: true },
      order: { publicadoAt: 'DESC' },
      take: 1,
    });
  });

  it('findUltima devuelve null si nunca se ha publicado', async () => {
    await expect(repository.findUltima()).resolves.toBeNull();
  });
});
