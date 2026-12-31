import type {
  CreateUsuarioPayload,
  UpdateUsuarioPayload,
  UsuarioDto,
} from './auth-types';
import { apiRequest } from './http';

/** GET /usuarios (admin) */
export function listUsuarios(): Promise<UsuarioDto[]> {
  return apiRequest<UsuarioDto[]>('/usuarios', { errorLabel: 'listar usuarios' });
}

/** POST /usuarios (admin) */
export function createUsuario(payload: CreateUsuarioPayload): Promise<UsuarioDto> {
  return apiRequest<UsuarioDto>('/usuarios', {
    method: 'POST',
    body: payload,
    errorLabel: 'crear el usuario',
  });
}

/** PATCH /usuarios/:id (admin) */
export function updateUsuario(
  id: string,
  payload: UpdateUsuarioPayload,
): Promise<UsuarioDto> {
  return apiRequest<UsuarioDto>(`/usuarios/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: payload,
    errorLabel: 'actualizar el usuario',
  });
}

/** POST /usuarios/:id/password (admin) */
export function setUsuarioPassword(id: string, password: string): Promise<void> {
  return apiRequest<void>(`/usuarios/${encodeURIComponent(id)}/password`, {
    method: 'POST',
    body: { password },
    errorLabel: 'restablecer la contraseña',
  });
}
