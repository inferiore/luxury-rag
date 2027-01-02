import { Reflector } from '@nestjs/core';
import { ALLOW_API_KEY } from '../auth/decorators/allow-api-key.decorator';
import { IS_PUBLIC_KEY } from '../auth/decorators/public.decorator';
import { ROLES_KEY } from '../auth/decorators/roles.decorator';
import { ProveedoresController } from './proveedores.controller';
import { ProveedoresService } from './proveedores.service';

describe('ProveedoresController', () => {
  const reflector = new Reflector();
  const proto = ProveedoresController.prototype;
  const service = {
    list: jest.fn().mockResolvedValue({ items: [] }),
    findById: jest.fn().mockResolvedValue({ id: 'p1' }),
    create: jest.fn().mockResolvedValue({ id: 'p1' }),
    update: jest.fn().mockResolvedValue({ id: 'p1' }),
    estadoCuenta: jest.fn().mockResolvedValue({ filas: [] }),
    resumen: jest.fn().mockResolvedValue({ proveedores: [] }),
    crearMovimiento: jest.fn().mockResolvedValue({ id: 'm1' }),
    anularMovimiento: jest.fn().mockResolvedValue({ id: 'm1' }),
  };
  const controller = new ProveedoresController(
    service as unknown as ProveedoresService,
  );

  it('listado y detalle para cualquier sesión (el asesor elige el operador)', () => {
    expect(reflector.get(ROLES_KEY, ProveedoresController)).toBeUndefined();
    expect(reflector.get(ROLES_KEY, proto.list)).toBeUndefined();
    expect(reflector.get(ROLES_KEY, proto.findOne)).toBeUndefined();
  });

  it('gestión, movimientos, estado de cuenta y resumen: solo admin', () => {
    for (const name of [
      'create',
      'update',
      'estadoCuenta',
      'resumen',
      'crearMovimiento',
      'anularMovimiento',
    ] as const) {
      expect(reflector.get(ROLES_KEY, proto[name])).toEqual(['admin']);
    }
  });

  it('ninguna ruta es pública ni acepta API key', () => {
    for (const name of Object.getOwnPropertyNames(proto).filter(
      (n) => n !== 'constructor',
    )) {
      const handler = proto[name as keyof ProveedoresController];
      expect(reflector.get(IS_PUBLIC_KEY, handler)).toBeUndefined();
      expect(reflector.get(ALLOW_API_KEY, handler)).toBeUndefined();
    }
  });

  it('las rutas fijas se declaran antes de ":id"', () => {
    const rutas = Object.getOwnPropertyNames(proto)
      .filter((n) => n !== 'constructor')
      .map((n) => ({
        n,
        path: Reflect.getMetadata(
          'path',
          proto[n as keyof ProveedoresController],
        ) as string,
        method: Reflect.getMetadata(
          'method',
          proto[n as keyof ProveedoresController],
        ) as number,
      }));
    const idx = (n: string) => rutas.findIndex((r) => r.n === n);
    expect(idx('resumen')).toBeLessThan(idx('findOne'));
    expect(rutas.find((r) => r.n === 'resumen')?.path).toBe('resumen');
    expect(rutas.find((r) => r.n === 'anularMovimiento')?.path).toBe(
      'movimientos/:id/anular',
    );
  });

  it('delega en el servicio', async () => {
    await controller.list({ page: 1, limit: 20 });
    await controller.findOne('p1');
    await controller.create({ nombre: 'Op' });
    await controller.update('p1', { activo: false });
    await controller.estadoCuenta('p1', { desde: '2027-01-01' });
    await controller.resumen();
    await controller.crearMovimiento(
      'p1',
      { direccion: 'agencia_a_proveedor', monto: 1, metodo: 'otro' },
      { id: 'u1' } as never,
    );
    await controller.anularMovimiento('m1');
    expect(service.list).toHaveBeenCalledWith({ page: 1, limit: 20 });
    expect(service.estadoCuenta).toHaveBeenCalledWith('p1', {
      desde: '2027-01-01',
    });
    expect(service.crearMovimiento).toHaveBeenCalledWith(
      'p1',
      expect.objectContaining({ monto: 1 }),
      { id: 'u1' },
    );
    expect(service.anularMovimiento).toHaveBeenCalledWith('m1');
    expect(service.update).toHaveBeenCalledWith('p1', { activo: false });
  });
});
