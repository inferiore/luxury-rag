import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { verifyPassword } from './crypto.util';
import { Usuario } from './entities/usuario.entity';
import { SesionesRepository } from './sesiones.repository';
import { UsuariosRepository } from './usuarios.repository';
import { UsuariosService } from './usuarios.service';

describe('UsuariosService', () => {
  let service: UsuariosService;
  let repository: jest.Mocked<
    Pick<
      UsuariosRepository,
      | 'findAll'
      | 'findById'
      | 'findByEmail'
      | 'create'
      | 'save'
      | 'guardarFirma'
      | 'findFirma'
    >
  >;
  let sesiones: jest.Mocked<Pick<SesionesRepository, 'deleteByUsuario'>>;
  const admin = { id: 'admin', rol: 'admin', activo: true } as Usuario;
  const asesor = () =>
    ({ id: 'u2', nombre: 'Luis', rol: 'asesor', activo: true }) as Usuario;

  beforeEach(() => {
    repository = {
      findAll: jest.fn().mockResolvedValue([]),
      findById: jest.fn().mockResolvedValue(asesor()),
      findByEmail: jest.fn().mockResolvedValue(null),
      create: jest.fn((d: Partial<Usuario>) =>
        Promise.resolve({ id: 'new', ...d } as Usuario),
      ),
      save: jest.fn((u: Usuario) => Promise.resolve(u)),
      guardarFirma: jest.fn().mockResolvedValue(undefined),
      findFirma: jest.fn().mockResolvedValue(null),
    };
    sesiones = { deleteByUsuario: jest.fn().mockResolvedValue(undefined) };
    service = new UsuariosService(
      repository as unknown as UsuariosRepository,
      sesiones as unknown as SesionesRepository,
    );
  });

  it('findAll delega', async () => {
    await service.findAll();
    expect(repository.findAll).toHaveBeenCalled();
  });

  it('findById lanza 404 si no existe', async () => {
    repository.findById.mockResolvedValue(null);
    await expect(service.findById('x')).rejects.toThrow(NotFoundException);
  });

  describe('create', () => {
    it('guarda email en minúsculas y la contraseña hasheada', async () => {
      const u = await service.create({
        email: ' Ana@X.com ',
        nombre: 'Ana',
        rol: 'asesor',
        password: 'clave-larga-123',
      });
      expect(u.email).toBe('ana@x.com');
      expect(u.passwordHash).not.toContain('clave-larga-123');
      await expect(
        verifyPassword('clave-larga-123', u.passwordHash),
      ).resolves.toBe(true);
      expect(u).toMatchObject({ rol: 'asesor', activo: true });
    });

    it('rechaza un email repetido con 409', async () => {
      repository.findByEmail.mockResolvedValue(asesor());
      await expect(
        service.create({
          email: 'a@x.com',
          nombre: 'A',
          rol: 'asesor',
          password: 'clave-larga-123',
        }),
      ).rejects.toThrow(ConflictException);
    });
  });

  describe('update', () => {
    it('actualiza nombre y rol', async () => {
      const u = await service.update(admin, 'u2', {
        nombre: 'Luis P',
        rol: 'admin',
      });
      expect(u).toMatchObject({ nombre: 'Luis P', rol: 'admin' });
      expect(sesiones.deleteByUsuario).not.toHaveBeenCalled();
    });

    it('desactivar cierra las sesiones del usuario', async () => {
      await service.update(admin, 'u2', { activo: false });
      expect(sesiones.deleteByUsuario).toHaveBeenCalledWith('u2');
    });

    it('un admin no puede desactivarse ni quitarse el rol', async () => {
      repository.findById.mockResolvedValue({ ...admin });
      await expect(
        service.update(admin, 'admin', { activo: false }),
      ).rejects.toThrow(BadRequestException);
      await expect(
        service.update(admin, 'admin', { rol: 'asesor' }),
      ).rejects.toThrow(BadRequestException);
      await expect(
        service.update(admin, 'admin', { nombre: 'Yo' }),
      ).resolves.toMatchObject({
        nombre: 'Yo',
      });
    });
  });

  it('setPassword hashea y cierra sesiones', async () => {
    const u = asesor();
    repository.findById.mockResolvedValue(u);
    await service.setPassword('u2', 'clave-nueva-123');
    await expect(
      verifyPassword('clave-nueva-123', u.passwordHash),
    ).resolves.toBe(true);
    expect(sesiones.deleteByUsuario).toHaveBeenCalledWith('u2');
  });

  describe('firma (spec 18)', () => {
    const PNG = Buffer.concat([
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
      Buffer.from('png'),
    ]);
    const yo = () =>
      ({
        ...asesor(),
        email: 'luis@x.com',
        passwordHash: 'secreto',
        firmaMime: null,
        firmaUpdatedAt: null,
      }) as Usuario;

    it('guardarFirma valida la imagen, la guarda y devuelve el usuario público', async () => {
      const r = await service.guardarFirma(
        yo(),
        `data:image/png;base64,${PNG.toString('base64')}`,
      );
      expect(repository.guardarFirma).toHaveBeenCalledWith(
        'u2',
        { mime: 'image/png', content: PNG },
        expect.any(Date),
      );
      expect(r.tieneFirma).toBe(true);
      expect(r.firmaUpdatedAt).toBeInstanceOf(Date);
      expect(r).not.toHaveProperty('passwordHash');
    });

    it('guardarFirma(null) la quita', async () => {
      const r = await service.guardarFirma(
        { ...yo(), firmaMime: 'image/png' },
        null,
      );
      expect(repository.guardarFirma).toHaveBeenCalledWith(
        'u2',
        null,
        expect.any(Date),
      );
      expect(r.tieneFirma).toBe(false);
    });

    it('guardarFirma rechaza imágenes inválidas sin guardar', async () => {
      await expect(
        service.guardarFirma(yo(), 'data:image/gif;base64,R0lGOD'),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(repository.guardarFirma).not.toHaveBeenCalled();
    });

    it('obtenerFirma devuelve la firma o 404', async () => {
      await expect(service.obtenerFirma('u2')).rejects.toBeInstanceOf(
        NotFoundException,
      );
      const firma = { mime: 'image/png' as const, content: PNG, huella: 'h' };
      repository.findFirma.mockResolvedValue(firma);
      await expect(service.obtenerFirma('u2')).resolves.toBe(firma);
    });
  });
});
