import { Reflector } from '@nestjs/core';
import { REQUIRED_SCOPE_KEY } from '../auth/decorators/require-scope.decorator';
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

  it('exige el scope quotes', () => {
    expect(new Reflector().get(REQUIRED_SCOPE_KEY, ProductosController)).toBe(
      'quotes',
    );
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
