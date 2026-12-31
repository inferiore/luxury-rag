import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ApiClientsRepository } from '../api-clients.repository';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';
import { ALLOW_API_KEY } from '../decorators/allow-api-key.decorator';
import { hashApiKey } from '../api-key-hash.util';
import { readCookie, SESSION_COOKIE } from '../session-cookie';
import { SesionesRepository } from '../../usuarios/sesiones.repository';
import { hashToken } from '../../usuarios/crypto.util';
import type { AuthenticatedRequest } from '../types/authenticated-request';

/**
 * Guard global (spec 13):
 * 1. @Public() → pasa.
 * 2. Cookie de sesión válida (existe, no vencida, usuario activo) → request.user.
 * 3. Ruta @AllowApiKey() + Bearer de un cliente de API activo → request.apiClient.
 * 4. Si no, 401.
 */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly apiClientsRepository: ApiClientsRepository,
    private readonly sesionesRepository: SesionesRepository,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const targets = [context.getHandler(), context.getClass()];
    if (this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, targets)) {
      return true;
    }

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();

    const token = readCookie(request, SESSION_COOKIE);
    if (token) {
      const sesion = await this.sesionesRepository.findByTokenHash(
        hashToken(token),
      );
      if (sesion?.usuario?.activo && sesion.expiresAt.getTime() > Date.now()) {
        request.user = sesion.usuario;
        return true;
      }
    }

    const allowApiKey = this.reflector.getAllAndOverride<boolean>(
      ALLOW_API_KEY,
      targets,
    );
    const authHeader = request.headers['authorization'];
    if (allowApiKey && typeof authHeader === 'string') {
      const [scheme, rawKey] = authHeader.split(' ');
      if (scheme !== 'Bearer' || !rawKey) {
        throw new UnauthorizedException(
          "Header Authorization mal formado — se espera 'Bearer <api-key>'",
        );
      }
      const apiClient = await this.apiClientsRepository.findByKeyHash(
        hashApiKey(rawKey),
      );
      if (!apiClient || !apiClient.isActive) {
        throw new UnauthorizedException('API key inválida o inactiva');
      }
      request.apiClient = apiClient;
      return true;
    }

    throw new UnauthorizedException('Inicia sesión para continuar');
  }
}
