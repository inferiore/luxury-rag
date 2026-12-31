import { ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthGuard } from './auth.guard';
import { ApiClientsRepository } from '../api-clients.repository';
import { hashApiKey } from '../api-key-hash.util';
import { ApiClient } from '../entities/api-client.entity';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';
import { ALLOW_API_KEY } from '../decorators/allow-api-key.decorator';
import { AuthenticatedRequest } from '../types/authenticated-request';
import { SesionesRepository } from '../../usuarios/sesiones.repository';
import { hashToken } from '../../usuarios/crypto.util';
import { Sesion } from '../../usuarios/entities/sesion.entity';
import { Usuario } from '../../usuarios/entities/usuario.entity';

describe('AuthGuard', () => {
  let guard: AuthGuard;
  let metadata: Record<string, boolean | undefined>;
  let apiClients: jest.Mocked<Pick<ApiClientsRepository, 'findByKeyHash'>>;
  let sesiones: jest.Mocked<Pick<SesionesRepository, 'findByTokenHash'>>;

  const usuario = { id: 'u1', activo: true, rol: 'asesor' } as Usuario;
  const activeClient = { id: 'client', isActive: true } as ApiClient;
  const validSesion = (over: Partial<Sesion> = {}) =>
    ({
      usuario,
      expiresAt: new Date(Date.now() + 60_000),
      ...over,
    }) as Sesion;

  function run(headers: Record<string, string>) {
    const request = { headers } as unknown as AuthenticatedRequest;
    const context = {
      switchToHttp: () => ({ getRequest: () => request }),
      getHandler: () => jest.fn(),
      getClass: () => jest.fn(),
    } as unknown as ExecutionContext;
    return { request, result: guard.canActivate(context) };
  }

  beforeEach(() => {
    metadata = {};
    const reflector = {
      getAllAndOverride: jest.fn((key: string) => metadata[key]),
    };
    apiClients = { findByKeyHash: jest.fn() };
    sesiones = { findByTokenHash: jest.fn().mockResolvedValue(null) };
    guard = new AuthGuard(
      reflector as unknown as Reflector,
      apiClients as unknown as ApiClientsRepository,
      sesiones as unknown as SesionesRepository,
    );
  });

  it('deja pasar rutas @Public() sin consultar nada', async () => {
    metadata[IS_PUBLIC_KEY] = true;
    await expect(run({}).result).resolves.toBe(true);
    expect(sesiones.findByTokenHash).not.toHaveBeenCalled();
  });

  it('autentica con una cookie de sesión vigente y adjunta el usuario', async () => {
    sesiones.findByTokenHash.mockResolvedValue(validSesion());
    const { request, result } = run({ cookie: 'otra=1; lh_session=tok123' });
    await expect(result).resolves.toBe(true);
    expect(sesiones.findByTokenHash).toHaveBeenCalledWith(hashToken('tok123'));
    expect(request.user).toBe(usuario);
  });

  it('rechaza una sesión vencida', async () => {
    sesiones.findByTokenHash.mockResolvedValue(
      validSesion({ expiresAt: new Date(Date.now() - 1) }),
    );
    await expect(run({ cookie: 'lh_session=t' }).result).rejects.toThrow(
      UnauthorizedException,
    );
  });

  it('rechaza la sesión de un usuario desactivado', async () => {
    sesiones.findByTokenHash.mockResolvedValue(
      validSesion({ usuario: { ...usuario, activo: false } }),
    );
    await expect(run({ cookie: 'lh_session=t' }).result).rejects.toThrow(
      UnauthorizedException,
    );
  });

  it('rechaza sin cookie ni API key', async () => {
    await expect(run({}).result).rejects.toThrow('Inicia sesión');
  });

  it('ignora la API key en rutas que no la permiten', async () => {
    const { result } = run({ authorization: 'Bearer raw-key' });
    await expect(result).rejects.toThrow(UnauthorizedException);
    expect(apiClients.findByKeyHash).not.toHaveBeenCalled();
  });

  describe('en rutas @AllowApiKey()', () => {
    beforeEach(() => {
      metadata[ALLOW_API_KEY] = true;
    });

    it('autentica con una API key activa y adjunta el cliente', async () => {
      apiClients.findByKeyHash.mockResolvedValue(activeClient);
      const { request, result } = run({ authorization: 'Bearer raw-key' });
      await expect(result).resolves.toBe(true);
      expect(apiClients.findByKeyHash).toHaveBeenCalledWith(
        hashApiKey('raw-key'),
      );
      expect(request.apiClient).toBe(activeClient);
    });

    it('prefiere la sesión web si también hay cookie', async () => {
      sesiones.findByTokenHash.mockResolvedValue(validSesion());
      const { request, result } = run({
        cookie: 'lh_session=t',
        authorization: 'Bearer raw-key',
      });
      await expect(result).resolves.toBe(true);
      expect(request.user).toBe(usuario);
      expect(apiClients.findByKeyHash).not.toHaveBeenCalled();
    });

    it('rechaza un header mal formado', async () => {
      await expect(run({ authorization: 'Basic abc' }).result).rejects.toThrow(
        'mal formado',
      );
    });

    it('rechaza una key inexistente o inactiva', async () => {
      apiClients.findByKeyHash.mockResolvedValueOnce(null);
      await expect(run({ authorization: 'Bearer x' }).result).rejects.toThrow(
        'API key inválida',
      );
      apiClients.findByKeyHash.mockResolvedValueOnce({
        ...activeClient,
        isActive: false,
      });
      await expect(run({ authorization: 'Bearer x' }).result).rejects.toThrow(
        'API key inválida',
      );
    });
  });
});
