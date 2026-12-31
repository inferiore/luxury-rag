import { beforeEach, describe, expect, it } from 'vitest';
import type { UsuarioDto } from '../api/auth-types';
import { ApiError } from '../api/types';
import { handleSessionExpiry } from '../lib/session-expiry';
import { isAdmin, useAuthStore } from './authStore';

const user = (rol: 'admin' | 'asesor') => ({ id: 'u1', nombre: 'Ana', rol }) as UsuarioDto;

beforeEach(() => useAuthStore.setState({ status: 'loading', user: null }));

describe('authStore', () => {
  it('arranca cargando, setUser autentica y clear vuelve a anónimo', () => {
    expect(useAuthStore.getState().status).toBe('loading');
    useAuthStore.getState().setUser(user('asesor'));
    expect(useAuthStore.getState()).toMatchObject({ status: 'authenticated', user: { id: 'u1' } });
    useAuthStore.getState().clear();
    expect(useAuthStore.getState()).toMatchObject({ status: 'anonymous', user: null });
  });

  it('isAdmin', () => {
    expect(isAdmin(user('admin'))).toBe(true);
    expect(isAdmin(user('asesor'))).toBe(false);
    expect(isAdmin(null)).toBe(false);
  });
});

describe('handleSessionExpiry', () => {
  it('un 401 cierra la sesión en la UI', () => {
    useAuthStore.getState().setUser(user('asesor'));
    handleSessionExpiry(new ApiError('Inicia sesión', 401, true));
    expect(useAuthStore.getState().status).toBe('anonymous');
  });

  it('otros errores no tocan la sesión', () => {
    useAuthStore.getState().setUser(user('asesor'));
    handleSessionExpiry(new ApiError('Prohibido', 403, true));
    handleSessionExpiry(new Error('red'));
    expect(useAuthStore.getState().status).toBe('authenticated');
  });
});
