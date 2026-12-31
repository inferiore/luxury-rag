import { Reflector } from '@nestjs/core';
import { ROLES_KEY } from '../auth/decorators/roles.decorator';
import { Usuario } from './entities/usuario.entity';
import { UsuariosController } from './usuarios.controller';
import { UsuariosService } from './usuarios.service';

describe('UsuariosController', () => {
  let controller: UsuariosController;
  let service: jest.Mocked<
    Pick<UsuariosService, 'findAll' | 'create' | 'update' | 'setPassword'>
  >;
  const u = {
    id: 'u2',
    email: 'l@x.com',
    nombre: 'Luis',
    rol: 'asesor',
    activo: true,
    passwordHash: 'secreto',
    ultimoLoginAt: null,
    createdAt: new Date(),
  } as unknown as Usuario;

  beforeEach(() => {
    service = {
      findAll: jest.fn().mockResolvedValue([u]),
      create: jest.fn().mockResolvedValue(u),
      update: jest.fn().mockResolvedValue(u),
      setPassword: jest.fn().mockResolvedValue(undefined),
    };
    controller = new UsuariosController(service as unknown as UsuariosService);
  });

  it('todo el controlador es solo para admin', () => {
    expect(new Reflector().get(ROLES_KEY, UsuariosController)).toEqual([
      'admin',
    ]);
  });

  it('list y create nunca exponen el hash', async () => {
    const list = await controller.list();
    expect(list[0]).not.toHaveProperty('passwordHash');
    const created = await controller.create({
      email: 'l@x.com',
      nombre: 'Luis',
      rol: 'asesor',
      password: 'clave-larga-123',
    });
    expect(created).not.toHaveProperty('passwordHash');
  });

  it('update pasa el admin que hace el cambio', async () => {
    const actor = { id: 'admin' } as Usuario;
    await controller.update(actor, 'u2', { activo: false });
    expect(service.update).toHaveBeenCalledWith(actor, 'u2', { activo: false });
  });

  it('setPassword delega', async () => {
    await controller.setPassword('u2', { password: 'clave-larga-123' });
    expect(service.setPassword).toHaveBeenCalledWith('u2', 'clave-larga-123');
  });
});
