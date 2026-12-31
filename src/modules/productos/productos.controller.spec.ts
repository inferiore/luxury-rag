import { Reflector } from '@nestjs/core';
import { ROLES_KEY } from '../auth/decorators/roles.decorator';
import { ProductosController } from './productos.controller';
import { ProductosService } from './productos.service';

describe('ProductosController', () => {
  let controller: ProductosController;
  let service: jest.Mocked<
    Pick<ProductosService, 'search' | 'findById' | 'update'>
  >;

  beforeEach(() => {
    service = {
      search: jest.fn().mockResolvedValue([]),
      findById: jest.fn().mockResolvedValue({ id: 'p1' }),
      update: jest.fn().mockResolvedValue({ id: 'p1' }),
    };
    controller = new ProductosController(
      service as unknown as ProductosService,
    );
  });

  it('ver productos no exige rol; editarlos solo admin', () => {
    const reflector = new Reflector();
    expect(reflector.get(ROLES_KEY, ProductosController)).toBeUndefined();
    expect(
      reflector.get(ROLES_KEY, ProductosController.prototype.update),
    ).toEqual(['admin']);
    expect(
      reflector.get(ROLES_KEY, ProductosController.prototype.search),
    ).toBeUndefined();
  });

  it('search pasa término y destino', async () => {
    await controller.search({ search: 'bora', destino: 'Cartagena' });
    expect(service.search).toHaveBeenCalledWith('bora', 'Cartagena');
  });

  it('findOne delega', async () => {
    await controller.findOne('p1');
    expect(service.findById).toHaveBeenCalledWith('p1');
  });

  it('update delega', async () => {
    await controller.update('p1', { precioDolar: 100 });
    expect(service.update).toHaveBeenCalledWith('p1', { precioDolar: 100 });
  });
});
