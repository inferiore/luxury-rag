import { Request } from 'express';
import { ApiClient } from '../entities/api-client.entity';
import { Usuario } from '../../usuarios/entities/usuario.entity';

/**
 * Request autenticada por AuthGuard (spec 13): `user` si entró con sesión
 * web, `apiClient` si entró con API key en una ruta @AllowApiKey().
 */
export interface AuthenticatedRequest extends Request {
  apiClient?: ApiClient;
  user?: Usuario;
}
