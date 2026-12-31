import type { UsuarioDto } from './auth-types';
import { API_BASE_URL } from './config';
import { apiRequest } from './http';

/** POST /auth/login — el backend fija la cookie de sesión. */
export function login(email: string, password: string): Promise<UsuarioDto> {
  return apiRequest<UsuarioDto>('/auth/login', {
    method: 'POST',
    body: { email, password },
    errorLabel: 'iniciar sesión',
  });
}

/** POST /auth/logout */
export function logout(): Promise<void> {
  return apiRequest<void>('/auth/logout', {
    method: 'POST',
    errorLabel: 'cerrar sesión',
  });
}

/** GET /auth/me — 401 si no hay sesión. */
export function me(): Promise<UsuarioDto> {
  return apiRequest<UsuarioDto>('/auth/me', { errorLabel: 'cargar la sesión' });
}

/** POST /auth/password/change */
export function changePassword(
  currentPassword: string,
  newPassword: string,
): Promise<void> {
  return apiRequest<void>('/auth/password/change', {
    method: 'POST',
    body: { currentPassword, newPassword },
    errorLabel: 'cambiar la contraseña',
  });
}

/** POST /auth/password/forgot — siempre 204, exista o no el email. */
export function forgotPassword(email: string): Promise<void> {
  return apiRequest<void>('/auth/password/forgot', {
    method: 'POST',
    body: { email },
    errorLabel: 'solicitar el enlace',
  });
}

/** POST /auth/password/reset */
export function resetPassword(token: string, password: string): Promise<void> {
  return apiRequest<void>('/auth/password/reset', {
    method: 'POST',
    body: { token, password },
    errorLabel: 'restablecer la contraseña',
  });
}

/**
 * PUT /usuarios/me/firma — sube (data URL PNG/JPG) o quita (`null`) la firma
 * del usuario actual para los PDF (spec 18). Devuelve el usuario actualizado.
 */
export function guardarFirma(imagen: string | null): Promise<UsuarioDto> {
  return apiRequest<UsuarioDto>('/usuarios/me/firma', {
    method: 'PUT',
    body: { imagen },
    errorLabel: imagen ? 'guardar la firma' : 'quitar la firma',
  });
}

/** URL de la imagen de la firma; `v` evita mostrar una versión en caché. */
export function firmaUrl(user: Pick<UsuarioDto, 'tieneFirma' | 'firmaUpdatedAt'>): string | null {
  if (!user.tieneFirma) return null;
  const v = encodeURIComponent(user.firmaUpdatedAt ?? '');
  return `${API_BASE_URL}/usuarios/me/firma?v=${v}`;
}
