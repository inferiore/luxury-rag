import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import {
  ApiScope,
  REQUIRED_SCOPE_KEY,
} from '../decorators/require-scope.decorator';
import type { AuthenticatedRequest } from '../types/authenticated-request';

@Injectable()
export class ScopeGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const scope = this.reflector.getAllAndOverride<ApiScope | undefined>(
      REQUIRED_SCOPE_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (!scope) return true;

    const { apiClient } = context
      .switchToHttp()
      .getRequest<AuthenticatedRequest>();
    if (!apiClient) {
      // Solo pasa si ApiKeyGuard no corrió antes: falla cerrado.
      throw new UnauthorizedException('No autenticado');
    }
    if (!(apiClient.scopes ?? []).includes(scope)) {
      throw new ForbiddenException(
        `Esta API key no tiene permiso '${scope}' para esta ruta`,
      );
    }
    return true;
  }
}
