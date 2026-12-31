import { Reflector } from '@nestjs/core';
import { REQUIRED_SCOPE_KEY } from '../auth/decorators/require-scope.decorator';
import { ClientesController } from './clientes.controller';
import { ClientesService } from './clientes.service';

describe('ClientesController', () => {
  let controller: ClientesController;
  let service: jest.Mocked<
    Pick<ClientesService, 'search' | 'findById' | 'create' | 'update'>
  >;

  beforeEach(() => {
    service = {
      search: jest.fn().mockResolvedValue([]),
      findById: jest.fn().mockResolvedValue({ id: 'c1' }),
      create: jest.fn().mockResolvedValue({ id: 'c1' }),
      update: jest.fn().mockResolvedValue({ id: 'c1' }),
    };
    controller = new ClientesController(service as unknown as ClientesService);
  });

  it('exige el scope quotes', () => {
    expect(new Reflector().get(REQUIRED_SCOPE_KEY, ClientesController)).toBe(
      'quotes',
    );
  });

  it('search pasa el término', async () => {
    await controller.search({ search: 'ana' });
    expect(service.search).toHaveBeenCalledWith('ana');
  });

  it('findOne delega', async () => {
    await controller.findOne('c1');
    expect(service.findById).toHaveBeenCalledWith('c1');
  });

  it('create delega', async () => {
    const dto = {
      nombresApellidos: 'Ana',
      telefono: '1',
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
