import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { RolesGuard } from './roles.guard';
import { ROLES_KEY } from '../decorators/roles.decorator';
import { ALLOW_API_KEY } from '../decorators/allow-api-key.decorator';
import type { AuthenticatedRequest } from '../types/authenticated-request';

describe('RolesGuard', () => {
  let guard: RolesGuard;
  let metadata: Record<string, unknown>;

  const run = (request: Partial<AuthenticatedRequest>) =>
    guard.canActivate({
      switchToHttp: () => ({ getRequest: () => request }),
      getHandler: () => jest.fn(),
      getClass: () => jest.fn(),
    } as unknown as ExecutionContext);

  beforeEach(() => {
    metadata = {};
    guard = new RolesGuard({
      getAllAndOverride: jest.fn((key: string) => metadata[key]),
    } as unknown as Reflector);
  });

  it('pasa si la ruta no exige roles', () => {
    expect(run({})).toBe(true);
  });

  it('pasa si el usuario tiene uno de los roles', () => {
    metadata[ROLES_KEY] = ['admin'];
    expect(run({ user: { rol: 'admin' } } as never)).toBe(true);
  });

  it('rechaza con 403 a un usuario sin el rol', () => {
    metadata[ROLES_KEY] = ['admin'];
    expect(() => run({ user: { rol: 'asesor' } } as never)).toThrow(
      ForbiddenException,
    );
  });

  it('rechaza con 403 si no hay usuario', () => {
    metadata[ROLES_KEY] = ['admin'];
    expect(() => run({})).toThrow(ForbiddenException);
  });

  it('deja pasar a una integración con API key solo en rutas @AllowApiKey()', () => {
    metadata[ROLES_KEY] = ['admin'];
    const request = { apiClient: { id: 'c' } } as never;
    expect(() => run(request)).toThrow(ForbiddenException);
    metadata[ALLOW_API_KEY] = true;
    expect(run(request)).toBe(true);
  });
});
