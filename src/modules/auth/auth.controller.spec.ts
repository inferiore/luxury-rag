import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import type { Request, Response } from 'express';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { IS_PUBLIC_KEY } from './decorators/public.decorator';
import { SESSION_COOKIE } from './session-cookie';
import { Usuario } from '../usuarios/entities/usuario.entity';

describe('AuthController', () => {
  let controller: AuthController;
  let service: jest.Mocked<
    Pick<
      AuthService,
      'login' | 'logout' | 'changePassword' | 'forgotPassword' | 'resetPassword'
    >
  >;
  let appUrl: string;
  const usuario = {
    id: 'u1',
    email: 'ana@x.com',
    nombre: 'Ana',
    rol: 'asesor',
    activo: true,
    passwordHash: 'secreto',
    ultimoLoginAt: null,
    createdAt: new Date(),
  } as unknown as Usuario;
  const res = () =>
    ({
      cookie: jest.fn(),
      clearCookie: jest.fn(),
    }) as unknown as jest.Mocked<Response>;
  const req = (headers: Record<string, string> = {}) =>
    ({ headers, ip: '10.0.0.1' }) as unknown as Request;

  beforeEach(() => {
    appUrl = 'https://rag.example.com';
    service = {
      login: jest.fn().mockResolvedValue({ usuario, token: 'tok' }),
      logout: jest.fn().mockResolvedValue(undefined),
      changePassword: jest.fn().mockResolvedValue(undefined),
      forgotPassword: jest.fn().mockResolvedValue(undefined),
      resetPassword: jest.fn().mockResolvedValue(undefined),
    };
    controller = new AuthController(
      service as unknown as AuthService,
      { get: jest.fn(() => appUrl) } as unknown as ConfigService,
    );
  });

  it('login fija la cookie de sesión y no expone el hash', async () => {
    const r = res();
    const body = await controller.login(
      { email: 'ana@x.com', password: 'x' },
      req({ 'cf-connecting-ip': '9.9.9.9' }),
      r,
    );
    expect(service.login).toHaveBeenCalledWith('ana@x.com', 'x', '9.9.9.9');
    expect(r.cookie).toHaveBeenCalledWith(
      SESSION_COOKIE,
      'tok',
      expect.objectContaining({
        httpOnly: true,
        secure: true,
        sameSite: 'lax',
      }),
    );
    expect(body).not.toHaveProperty('passwordHash');
    expect(body.email).toBe('ana@x.com');
  });

  it('la cookie no es Secure si la app no usa https (dev)', async () => {
    appUrl = 'http://localhost:5173';
    const r = res();
    await controller.login({ email: 'a@x.com', password: 'x' }, req(), r);
    expect(r.cookie.mock.calls[0][2]).toMatchObject({ secure: false });
  });

  it('logout borra la sesión y la cookie', async () => {
    const r = res();
    await controller.logout(req({ cookie: `${SESSION_COOKIE}=tok` }), r);
    expect(service.logout).toHaveBeenCalledWith('tok');
    expect(r.clearCookie).toHaveBeenCalledWith(
      SESSION_COOKIE,
      expect.objectContaining({ path: '/' }),
    );
  });

  it('me devuelve el usuario público', () => {
    expect(controller.me(usuario)).not.toHaveProperty('passwordHash');
  });

  it('changePassword pasa el token actual para conservar esta sesión', async () => {
    await controller.changePassword(
      usuario,
      req({ cookie: `${SESSION_COOKIE}=tok` }),
      {
        currentPassword: 'a',
        newPassword: 'b',
      },
    );
    expect(service.changePassword).toHaveBeenCalledWith(
      usuario,
      'tok',
      'a',
      'b',
    );
  });

  it('forgot y reset delegan', async () => {
    await controller.forgot({ email: 'a@x.com' });
    expect(service.forgotPassword).toHaveBeenCalledWith('a@x.com');
    await controller.reset({ token: 't', password: 'p' });
    expect(service.resetPassword).toHaveBeenCalledWith('t', 'p');
  });

  it('login, forgot y reset son públicos; me, logout y change no', () => {
    const r = new Reflector();
    const isPublic = (fn: unknown): boolean | undefined =>
      r.get<boolean | undefined>(IS_PUBLIC_KEY, fn as () => void);
    expect(isPublic(AuthController.prototype.login)).toBe(true);
    expect(isPublic(AuthController.prototype.forgot)).toBe(true);
    expect(isPublic(AuthController.prototype.reset)).toBe(true);
    expect(isPublic(AuthController.prototype.me)).toBeUndefined();
    expect(isPublic(AuthController.prototype.logout)).toBeUndefined();
    expect(isPublic(AuthController.prototype.changePassword)).toBeUndefined();
  });
});
