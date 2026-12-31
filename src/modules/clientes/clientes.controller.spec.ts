import { Reflector } from '@nestjs/core';
import { ROLES_KEY } from '../auth/decorators/roles.decorator';
import { ClientesController } from './clientes.controller';
import { ClientesService } from './clientes.service';

describe('ClientesController', () => {
  let controller: ClientesController;
  let service: jest.Mocked<
    Pick<ClientesService, 'search' | 'list' | 'findById' | 'create' | 'update'>
  >;

  beforeEach(() => {
    service = {
      search: jest.fn().mockResolvedValue([]),
      list: jest.fn().mockResolvedValue({ items: [] }),
      findById: jest.fn().mockResolvedValue({ id: 'c1' }),
      create: jest.fn().mockResolvedValue({ id: 'c1' }),
      update: jest.fn().mockResolvedValue({ id: 'c1' }),
    };
    controller = new ClientesController(service as unknown as ClientesService);
  });

  it('cualquier usuario con sesión puede usarlo (sin rol requerido)', () => {
    expect(new Reflector().get(ROLES_KEY, ClientesController)).toBeUndefined();
  });

  it('search pasa el término', async () => {
    await controller.search({ search: 'ana' });
    expect(service.search).toHaveBeenCalledWith('ana');
  });

  it('list pasa los filtros', async () => {
    const query = { page: 1, limit: 20, ciudad: 'Cali' };
    await controller.list(query);
    expect(service.list).toHaveBeenCalledWith(query);
  });

  it('findOne delega', async () => {
    await controller.findOne('c1');
    expect(service.findById).toHaveBeenCalledWith('c1');
  });

  it('create delega', async () => {
    const dto = {
      nombresApellidos: 'Ana',
      telefono: '+57 3001234567',
      tipoIdentificacion: 'CC' as const,
      numeroIdentificacion: '1',
    };
    await controller.create(dto);
    expect(service.create).toHaveBeenCalledWith(dto);
  });

  it('update delega', async () => {
    await controller.update('c1', { ciudad: 'Cali' });
    expect(service.update).toHaveBeenCalledWith('c1', { ciudad: 'Cali' });
  });
});
