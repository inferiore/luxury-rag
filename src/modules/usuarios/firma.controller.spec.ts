import { Reflector } from '@nestjs/core';
import { IS_PUBLIC_KEY } from '../auth/decorators/public.decorator';
import { ROLES_KEY } from '../auth/decorators/roles.decorator';
import type { Usuario } from './entities/usuario.entity';
import { FirmaController } from './firma.controller';
import type { UsuariosService } from './usuarios.service';

describe('FirmaController (spec 18)', () => {
  const usuario = { id: 'u1', nombre: 'Ana' } as Usuario;
  let service: jest.Mocked<
    Pick<UsuariosService, 'obtenerFirma' | 'guardarFirma'>
  >;
  let controller: FirmaController;

  beforeEach(() => {
    service = {
      obtenerFirma: jest.fn().mockResolvedValue({
        mime: 'image/png',
        content: Buffer.from('png'),
        huella: 'h',
      }),
      guardarFirma: jest.fn().mockResolvedValue({ id: 'u1', tieneFirma: true }),
    };
    controller = new FirmaController(service as unknown as UsuariosService);
  });

  it('ver devuelve la imagen del usuario actual con su tipo', async () => {
    const file = await controller.ver(usuario);
    expect(service.obtenerFirma).toHaveBeenCalledWith('u1');
    expect(file.getHeaders()).toMatchObject({
      type: 'image/png',
      length: 3,
      disposition: 'inline',
    });
  });

  it('guardar delega con la imagen (o null para quitarla)', async () => {
    await controller.guardar(usuario, { imagen: 'data:image/png;base64,AA' });
    expect(service.guardarFirma).toHaveBeenCalledWith(
      usuario,
      'data:image/png;base64,AA',
    );
    await controller.guardar(usuario, { imagen: null });
    expect(service.guardarFirma).toHaveBeenLastCalledWith(usuario, null);
  });

  it('requiere sesión pero no rol admin', () => {
    const r = new Reflector();
    for (const fn of [
      FirmaController.prototype.ver,
      FirmaController.prototype.guardar,
    ]) {
      expect(r.get<boolean>(IS_PUBLIC_KEY, fn)).toBeUndefined();
      expect(r.get<string[]>(ROLES_KEY, fn)).toBeUndefined();
      expect(r.get<string[]>(ROLES_KEY, FirmaController)).toBeUndefined();
    }
  });
});
