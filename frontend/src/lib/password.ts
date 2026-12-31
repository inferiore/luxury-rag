import { MIN_PASSWORD_LENGTH } from '../api/auth-types';

/** Valida contraseña nueva + confirmación; devuelve el mensaje de error o null. */
export function passwordError(password: string, confirm: string): string | null {
  if (password.length < MIN_PASSWORD_LENGTH) {
    return `La contraseña debe tener al menos ${MIN_PASSWORD_LENGTH} caracteres.`;
  }
  if (password !== confirm) return 'Las contraseñas no coinciden.';
  return null;
}
