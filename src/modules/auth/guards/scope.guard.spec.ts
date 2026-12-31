import {
  ExecutionContext,
  ForbiddenException,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ScopeGuard } from './scope.guard';
import { ApiClient } from '../entities/api-client.entity';

describe('ScopeGuard', () => {
  let guard: ScopeGuard;
  let reflector: jest.Mocked<Pick<Reflector, 'getAllAndOverride'>>;

  function buildContext(apiClient?: Partial<ApiClient>): ExecutionContext {
    return {
      switchToHttp: () => ({
        getRequest: () => ({ apiClient }),
      }),
      getHandler: () => jest.fn(),
      getClass: () => jest.fn(),
    } as unknown as ExecutionContext;
  }

  beforeEach(() => {
    reflector = { getAllAndOverride: jest.fn() };
    guard = new ScopeGuard(reflector as unknown as Reflector);
  });

  it('permite el paso si la ruta no exige scope', () => {
    reflector.getAllAndOverride.mockReturnValue(undefined);
    expect(guard.canActivate(buildContext(undefined))).toBe(true);
  });

  it('permite el paso si el cliente tiene el scope', () => {
    reflector.getAllAndOverride.mockReturnValue('quotes');
    expect(guard.canActivate(buildContext({ scopes: ['quotes'] }))).toBe(true);
  });

  it('rechaza con 403 si el cliente no tiene el scope', () => {
    reflector.getAllAndOverride.mockReturnValue('quotes');
    expect(() => guard.canActivate(buildContext({ scopes: [] }))).toThrow(
      ForbiddenException,
    );
  });

  it('rechaza con 403 si el cliente no tiene la propiedad scopes', () => {
    reflector.getAllAndOverride.mockReturnValue('quotes');
    expect(() => guard.canActivate(buildContext({}))).toThrow(
      ForbiddenException,
    );
  });

  it('falla cerrado con 401 si no hay apiClient en la request', () => {
    reflector.getAllAndOverride.mockReturnValue('quotes');
    expect(() => guard.canActivate(buildContext(undefined))).toThrow(
      UnauthorizedException,
    );
  });
});
