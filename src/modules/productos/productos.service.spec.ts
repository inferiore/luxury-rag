import { NotFoundException } from '@nestjs/common';
import { Producto } from './entities/producto.entity';
import { ProductosRepository } from './productos.repository';
import { ProductosService } from './productos.service';

describe('ProductosService', () => {
  let service: ProductosService;
  let repository: jest.Mocked<
    Pick<ProductosRepository, 'search' | 'findById' | 'findByIds' | 'save'>
  >;
  const producto = (id: string) =>
    ({ id, nombre: `P ${id}`, precioPublico: 100 }) as Producto;

  beforeEach(() => {
    repository = {
      search: jest.fn().mockResolvedValue([]),
      findById: jest.fn(),
      findByIds: jest.fn(),
      save: jest.fn((p) => Promise.resolve(p)),
    };
    service = new ProductosService(
      repository as unknown as ProductosRepository,
    );
  });

  it('search delega término y destino', async () => {
    await service.search('bora', 'Cartagena');
    expect(repository.search).toHaveBeenCalledWith('bora', 'Cartagena');
  });

  it('findById devuelve el producto o lanza 404', async () => {
    repository.findById.mockResolvedValueOnce(producto('a'));
    await expect(service.findById('a')).resolves.toMatchObject({ id: 'a' });
    repository.findById.mockResolvedValueOnce(null);
    await expect(service.findById('x')).rejects.toThrow(NotFoundException);
  });

  describe('findManyByIds', () => {
    it('deduplica ids y devuelve un mapa por id', async () => {
      repository.findByIds.mockResolvedValue([producto('a'), producto('b')]);
      const map = await service.findManyByIds(['a', 'b', 'a']);
      expect(repository.findByIds).toHaveBeenCalledWith(['a', 'b']);
      expect(map.get('b')?.nombre).toBe('P b');
    });

    it('lanza 404 listando los que faltan', async () => {
      repository.findByIds.mockResolvedValue([producto('a')]);
      await expect(service.findManyByIds(['a', 'zz'])).rejects.toThrow(
        'Productos no encontrados: zz',
      );
    });
  });

  it('update aplica los cambios y guarda', async () => {
    repository.findById.mockResolvedValue(producto('a'));
    const updated = await service.update('a', {
      neto: 300000,
      costoMuelle: 40000,
    });
    expect(updated).toMatchObject({ neto: 300000, costoMuelle: 40000 });
    expect(repository.save).toHaveBeenCalled();
  });
});
