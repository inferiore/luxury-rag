import { create } from 'zustand';
import type { UsuarioDto } from '../api/auth-types';

export type AuthStatus = 'loading' | 'anonymous' | 'authenticated';

/**
 * Sesión actual (spec 13). La cookie es httpOnly y el navegador la maneja;
 * aquí solo vive el usuario que devolvió /auth/me o /auth/login.
 */
interface AuthState {
  status: AuthStatus;
  user: UsuarioDto | null;
  setUser: (user: UsuarioDto) => void;
  /** Sesión ausente o expirada (también ante cualquier 401). */
  clear: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  status: 'loading',
  user: null,
  setUser: (user) => set({ user, status: 'authenticated' }),
  clear: () => set({ user: null, status: 'anonymous' }),
}));

export function isAdmin(user: UsuarioDto | null): boolean {
  return user?.rol === 'admin';
}
