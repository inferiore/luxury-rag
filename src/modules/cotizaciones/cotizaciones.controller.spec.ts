import { Reflector } from '@nestjs/core';
import { ROLES_KEY } from '../auth/decorators/roles.decorator';
import { CotizacionesController } from './cotizaciones.controller';
import { CotizacionesService } from './cotizaciones.service';

describe('CotizacionesController', () => {
  let controller: CotizacionesController;
  let service: jest.Mocked<
    Pick<
      CotizacionesService,
      'findRecent' | 'findById' | 'create' | 'update' | 'enviar' | 'obtenerPdf'
    >
  >;
  const dto = {
    clienteId: 'c1',
    items: [{ nombre: 'X', cantidad: 1, precioUnitario: 1 }],
  };

  beforeEach(() => {
    service = {
      findRecent: jest.fn().mockResolvedValue([]),
      findById: jest.fn().mockResolvedValue({ id: 'q1' }),
      create: jest.fn().mockResolvedValue({ id: 'q1' }),
      update: jest.fn().mockResolvedValue({ id: 'q1' }),
      enviar: jest.fn().mockResolvedValue({ id: 'q1' }),
      obtenerPdf: jest.fn().mockResolvedValue({
        filename: 'Itinerario-007.pdf',
        content: Buffer.from('%PDF-1.3'),
      }),
    };
    controller = new CotizacionesController(
      service as unknown as CotizacionesService,
    );
  });

  it('cualquier usuario con sesión puede usarlo (sin rol requerido)', () => {
    expect(
      new Reflector().get(ROLES_KEY, CotizacionesController),
    ).toBeUndefined();
  });

  it('list pasa la búsqueda', async () => {
    await controller.list({ search: '12' });
    expect(service.findRecent).toHaveBeenCalledWith('12');
  });

  it('findOne, create, update y enviar delegan', async () => {
    await controller.findOne('q1');
    expect(service.findById).toHaveBeenCalledWith('q1');
    await controller.create(dto);
    expect(service.create).toHaveBeenCalledWith(dto);
    await controller.update('q1', dto);
    expect(service.update).toHaveBeenCalledWith('q1', dto);
    await controller.enviar('q1', { to: 'a@x.com' });
    expect(service.enviar).toHaveBeenCalledWith('q1', { to: 'a@x.com' });
  });

  it('pdf devuelve el archivo como descarga application/pdf', async () => {
    const file = await controller.pdf('q1');
    expect(service.obtenerPdf).toHaveBeenCalledWith('q1');
    expect(file.getHeaders()).toEqual({
      type: 'application/pdf',
      disposition: 'attachment; filename="Itinerario-007.pdf"',
      length: 8,
    });
    const chunks: Buffer[] = [];
    for await (const chunk of file.getStream()) chunks.push(chunk as Buffer);
    expect(Buffer.concat(chunks).toString()).toBe('%PDF-1.3');
  });
});
