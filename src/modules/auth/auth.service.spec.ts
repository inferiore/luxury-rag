import {
  BadRequestException,
  HttpException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AuthService, RESET_TOKEN_TTL_MINUTES } from './auth.service';
import { LoginThrottle } from './login-throttle';
import { ResendMailer } from '../mail/resend.mailer';
import {
  hashPassword,
  hashToken,
  verifyPassword,
} from '../usuarios/crypto.util';
import { Usuario } from '../usuarios/entities/usuario.entity';
import { PasswordResetToken } from '../usuarios/entities/password-reset-token.entity';
import { ResetTokensRepository } from '../usuarios/reset-tokens.repository';
import { SesionesRepository } from '../usuarios/sesiones.repository';
import { UsuariosRepository } from '../usuarios/usuarios.repository';

describe('AuthService', () => {
  let service: AuthService;
  let usuarios: jest.Mocked<
    Pick<UsuariosRepository, 'findByEmail' | 'save' | 'touchLogin'>
  >;
  let sesiones: jest.Mocked<
    Pick<
      SesionesRepository,
      'create' | 'deleteByTokenHash' | 'deleteByUsuario' | 'deleteExpired'
    >
  >;
  let resetTokens: jest.Mocked<
    Pick<
      ResetTokensRepository,
      'create' | 'findByTokenHash' | 'markUsed' | 'deletePendingByUsuario'
    >
  >;
  let mailer: jest.Mocked<Pick<ResendMailer, 'send'>>;
  let throttle: LoginThrottle;
  let usuario: Usuario;

  beforeAll(async () => {
    usuario = {
      id: 'u1',
      email: 'ana@x.com',
      nombre: 'Ana',
      rol: 'asesor',
      activo: true,
      passwordHash: await hashPassword('clave-correcta'),
    } as Usuario;
  });

  beforeEach(() => {
    usuarios = {
      findByEmail: jest.fn().mockResolvedValue({ ...usuario }),
      save: jest.fn((u: Usuario) => Promise.resolve(u)),
      touchLogin: jest.fn().mockResolvedValue(undefined),
    };
    sesiones = {
      create: jest.fn().mockResolvedValue(undefined),
      deleteByTokenHash: jest.fn().mockResolvedValue(undefined),
      deleteByUsuario: jest.fn().mockResolvedValue(undefined),
      deleteExpired: jest.fn().mockResolvedValue(undefined),
    };
    resetTokens = {
      create: jest.fn().mockResolvedValue(undefined),
      findByTokenHash: jest.fn(),
      markUsed: jest.fn().mockResolvedValue(undefined),
      deletePendingByUsuario: jest.fn().mockResolvedValue(undefined),
    };
    mailer = { send: jest.fn().mockResolvedValue({ id: 'em' }) };
    throttle = new LoginThrottle();
    service = new AuthService(
      usuarios as unknown as UsuariosRepository,
      sesiones as unknown as SesionesRepository,
      resetTokens as unknown as ResetTokensRepository,
      mailer as unknown as ResendMailer,
      throttle,
      {
        get: jest.fn(() => 'https://rag.example.com/'),
      } as unknown as ConfigService,
    );
  });

  describe('login', () => {
    it('crea una sesión (guarda solo el hash del token) y registra el acceso', async () => {
      const { usuario: u, token } = await service.login(
        'ana@x.com',
        'clave-correcta',
        'ip',
      );
      expect(u.id).toBe('u1');
      const [usuarioId, tokenHash, expiresAt] = sesiones.create.mock.calls[0];
      expect(usuarioId).toBe('u1');
      expect(tokenHash).toBe(hashToken(token));
      expect(expiresAt.getTime()).toBeGreaterThan(Date.now());
      expect(usuarios.touchLogin).toHaveBeenCalledWith('u1', expect.any(Date));
      expect(sesiones.deleteExpired).toHaveBeenCalled();
    });

    it('rechaza contraseña incorrecta con un mensaje genérico', async () => {
      await expect(service.login('ana@x.com', 'mala', 'ip')).rejects.toThrow(
        'Email o contraseña incorrectos',
      );
      expect(sesiones.create).not.toHaveBeenCalled();
    });

    it('rechaza un email inexistente con el mismo mensaje', async () => {
      usuarios.findByEmail.mockResolvedValue(null);
      await expect(
        service.login('no@x.com', 'clave-correcta', 'ip'),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('rechaza un usuario desactivado aunque la contraseña sea correcta', async () => {
      usuarios.findByEmail.mockResolvedValue({
        ...usuario,
        activo: false,
      });
      await expect(
        service.login('ana@x.com', 'clave-correcta', 'ip'),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('bloquea tras 5 fallos (429) y no consulta la base', async () => {
      for (let i = 0; i < 5; i++) {
        await service.login('ana@x.com', 'mala', 'ip').catch(() => undefined);
      }
      usuarios.findByEmail.mockClear();
      const error = await service
        .login('ana@x.com', 'clave-correcta', 'ip')
        .catch((e: unknown) => e);
      expect((error as HttpException).getStatus()).toBe(429);
      expect(usuarios.findByEmail).not.toHaveBeenCalled();
    });
  });

  describe('logout', () => {
    it('borra la sesión del token', async () => {
      await service.logout('tok');
      expect(sesiones.deleteByTokenHash).toHaveBeenCalledWith(hashToken('tok'));
    });

    it('no hace nada sin token', async () => {
      await service.logout(null);
      expect(sesiones.deleteByTokenHash).not.toHaveBeenCalled();
    });
  });

  describe('changePassword', () => {
    it('guarda el nuevo hash y cierra las demás sesiones', async () => {
      const u = { ...usuario };
      await service.changePassword(
        u,
        'tok-actual',
        'clave-correcta',
        'clave-nueva-123',
      );
      await expect(
        verifyPassword('clave-nueva-123', u.passwordHash),
      ).resolves.toBe(true);
      expect(sesiones.deleteByUsuario).toHaveBeenCalledWith(
        'u1',
        hashToken('tok-actual'),
      );
    });

    it('rechaza si la contraseña actual no coincide', async () => {
      await expect(
        service.changePassword({ ...usuario }, null, 'mala', 'clave-nueva-123'),
      ).rejects.toThrow(BadRequestException);
      expect(usuarios.save).not.toHaveBeenCalled();
    });
  });

  describe('forgotPassword', () => {
    it('crea un token de 1 hora y envía el enlace por email', async () => {
      await service.forgotPassword('ana@x.com');
      expect(resetTokens.deletePendingByUsuario).toHaveBeenCalledWith('u1');
      const [, tokenHash, expiresAt] = resetTokens.create.mock.calls[0];
      const ttl = expiresAt.getTime() - Date.now();
      expect(ttl).toBeGreaterThan((RESET_TOKEN_TTL_MINUTES - 1) * 60_000);
      const msg = mailer.send.mock.calls[0][0];
      expect(msg.to).toBe('ana@x.com');
      const token = decodeURIComponent(
        msg.text.match(/#reset\?token=([^\s]+)/)![1],
      );
      expect(msg.text).toContain('https://rag.example.com/#reset?token=');
      expect(hashToken(token)).toBe(tokenHash);
    });

    it('no hace nada si el email no existe o está inactivo', async () => {
      usuarios.findByEmail.mockResolvedValueOnce(null);
      await service.forgotPassword('no@x.com');
      usuarios.findByEmail.mockResolvedValueOnce({
        ...usuario,
        activo: false,
      });
      await service.forgotPassword('ana@x.com');
      expect(resetTokens.create).not.toHaveBeenCalled();
      expect(mailer.send).not.toHaveBeenCalled();
    });

    it('no lanza si el envío del email falla', async () => {
      mailer.send.mockRejectedValue(new Error('resend caído'));
      await expect(
        service.forgotPassword('ana@x.com'),
      ).resolves.toBeUndefined();
    });
  });

  describe('resetPassword', () => {
    const reset = (over: Partial<PasswordResetToken> = {}) =>
      ({
        id: 'r1',
        usedAt: null,
        expiresAt: new Date(Date.now() + 60_000),
        usuario: { ...usuario },
        ...over,
      }) as PasswordResetToken;

    it('cambia la contraseña, marca el token usado y cierra todas las sesiones', async () => {
      const r = reset();
      resetTokens.findByTokenHash.mockResolvedValue(r);
      await service.resetPassword('tok', 'clave-nueva-123');
      expect(resetTokens.findByTokenHash).toHaveBeenCalledWith(
        hashToken('tok'),
      );
      await expect(
        verifyPassword('clave-nueva-123', r.usuario!.passwordHash),
      ).resolves.toBe(true);
      expect(resetTokens.markUsed).toHaveBeenCalledWith('r1', expect.any(Date));
      expect(sesiones.deleteByUsuario).toHaveBeenCalledWith('u1');
    });

    it.each([
      ['inexistente', null],
      ['ya usado', reset({ usedAt: new Date() })],
      ['vencido', reset({ expiresAt: new Date(Date.now() - 1) })],
      [
        'de un usuario inactivo',
        reset({ usuario: { ...usuario, activo: false } }),
      ],
    ])('rechaza un token %s', async (_label, value) => {
      resetTokens.findByTokenHash.mockResolvedValue(value);
      await expect(
        service.resetPassword('tok', 'clave-nueva-123'),
      ).rejects.toThrow('no es válido o ya venció');
      expect(usuarios.save).not.toHaveBeenCalled();
    });
  });
});
