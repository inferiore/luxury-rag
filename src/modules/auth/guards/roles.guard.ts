import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ROLES_KEY } from '../decorators/roles.decorator';
import { ALLOW_API_KEY } from '../decorators/allow-api-key.decorator';
import type { Rol } from '../../usuarios/entities/usuario.entity';
import type { AuthenticatedRequest } from '../types/authenticated-request';

/**
 * Aplica @Roles(...) a la sesión web. Una integración servidor-a-servidor
 * (request.apiClient) pasa en rutas @AllowApiKey(): es de confianza y no
 * tiene rol de usuario.
 */
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const targets = [context.getHandler(), context.getClass()];
    const roles = this.reflector.getAllAndOverride<Rol[] | undefined>(
      ROLES_KEY,
      targets,
    );
    if (!roles?.length) return true;

    const { user, apiClient } = context
      .switchToHttp()
      .getRequest<AuthenticatedRequest>();

    if (
      apiClient &&
      this.reflector.getAllAndOverride<boolean>(ALLOW_API_KEY, targets)
    ) {
      return true;
    }
    if (!user || !roles.includes(user.rol)) {
      throw new ForbiddenException('No tienes permiso para esta acción');
    }
    return true;
  }
}
