import { Reflector } from '@nestjs/core';
import { ROLES_KEY } from '../auth/decorators/roles.decorator';
import type { Usuario } from '../usuarios/entities/usuario.entity';
import { PagosController } from './pagos.controller';
import type { PagosService } from './pagos.service';

describe('PagosController', () => {
  let controller: PagosController;
  let service: jest.Mocked<
    Pick<
      PagosService,
      | 'estado'
      | 'crearEnlace'
      | 'registrarManual'
      | 'verificar'
      | 'anular'
      | 'obtenerReciboPdf'
      | 'enviarRecibo'
    >
  >;
  const ESTADO = { cotizacionId: 'q1', resumen: {}, pagos: [] };
  const user = { id: 'u1' } as Usuario;
  const reflector = new Reflector();

  beforeEach(() => {
    service = {
      estado: jest.fn().mockResolvedValue(ESTADO),
      crearEnlace: jest.fn().mockResolvedValue(ESTADO),
      registrarManual: jest.fn().mockResolvedValue(ESTADO),
      verificar: jest.fn().mockResolvedValue(ESTADO),
      anular: jest.fn().mockResolvedValue(ESTADO),
      obtenerReciboPdf: jest.fn().mockResolvedValue({
        filename: 'Recibo-003.pdf',
        content: Buffer.from('%PDF-1.3'),
      }),
      enviarRecibo: jest.fn().mockResolvedValue(ESTADO),
    };
    controller = new PagosController(service as unknown as PagosService);
  });

  it('solo anular exige rol admin', () => {
    expect(reflector.get(ROLES_KEY, PagosController.prototype.anular)).toEqual([
      'admin',
    ]);
    for (const m of [
      'listar',
      'crearEnlace',
      'registrarManual',
      'verificar',
      'pdf',
      'enviar',
    ] as const) {
      expect(
        reflector.get(ROLES_KEY, PagosController.prototype[m]),
      ).toBeUndefined();
    }
  });

  it('delega en el servicio', async () => {
    await expect(controller.listar('q1')).resolves.toBe(ESTADO);
    await controller.crearEnlace('q1', { monto: 1000 }, user);
    expect(service.crearEnlace).toHaveBeenCalledWith(
      'q1',
      { monto: 1000 },
      user,
    );
    await controller.registrarManual(
      'q1',
      { monto: 1, metodo: 'efectivo' },
      user,
    );
    expect(service.registrarManual).toHaveBeenCalledWith(
      'q1',
      { monto: 1, metodo: 'efectivo' },
      user,
    );
    await controller.verificar('p1');
    expect(service.verificar).toHaveBeenCalledWith('p1');
    await controller.anular('p1');
    expect(service.anular).toHaveBeenCalledWith('p1');
    await controller.enviar('r1', { to: 'a@x.com' });
    expect(service.enviarRecibo).toHaveBeenCalledWith('r1', { to: 'a@x.com' });
  });

  it('pdf descarga como adjunto', async () => {
    const file = await controller.pdf('r1');
    expect(file.getHeaders()).toMatchObject({
      type: 'application/pdf',
      disposition: 'attachment; filename="Recibo-003.pdf"',
      length: 8,
    });
  });
});
