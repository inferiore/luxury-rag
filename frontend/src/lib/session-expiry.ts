import { ApiError } from '../api/types';
import { useAuthStore } from '../store/authStore';

/**
 * Si una llamada responde 401 (sesión vencida, cerrada en otro dispositivo o
 * usuario desactivado), vuelve a la pantalla de login. Se conecta a las
 * cachés de React Query en main.tsx para cubrir todas las pantallas.
 */
export function handleSessionExpiry(error: unknown): void {
  if (error instanceof ApiError && error.status === 401) {
    useAuthStore.getState().clear();
  }
}
