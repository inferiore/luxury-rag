import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fetchCall, installFetch, jsonResponse } from '../test/mocks';
import {
  changePassword,
  firmaUrl,
  forgotPassword,
  guardarFirma,
  login,
  logout,
  me,
  resetPassword,
} from './auth';
import { API_BASE_URL } from './config';
import { createUsuario, listUsuarios, setUsuarioPassword, updateUsuario } from './usuarios';

let fetchMock: ReturnType<typeof installFetch>;

beforeEach(() => {
  fetchMock = installFetch();
  fetchMock.mockResolvedValue(jsonResponse({ id: 'u1' }));
});
afterEach(() => vi.unstubAllGlobals());

const lastCall = () => {
  const { url, init } = fetchCall(fetchMock, fetchMock.mock.calls.length - 1);
  return {
    path: url.replace(API_BASE_URL, ''),
    method: init.method,
    credentials: init.credentials,
    body: init.body ? (JSON.parse(init.body as string) as unknown) : undefined,
  };
};

describe('api/auth — firma (spec 18)', () => {
  it('guardarFirma envía el data URL por PUT con credenciales', async () => {
    await expect(guardarFirma('data:image/png;base64,AA')).resolves.toEqual({ id: 'u1' });
    expect(lastCall()).toEqual({
      path: '/usuarios/me/firma',
      method: 'PUT',
      credentials: 'include',
      body: { imagen: 'data:image/png;base64,AA' },
    });
  });

  it('guardarFirma(null) quita la firma', async () => {
    await guardarFirma(null);
    expect(lastCall().body).toEqual({ imagen: null });
  });

  it('firmaUrl solo si tiene firma, versionada por fecha', () => {
    expect(firmaUrl({ tieneFirma: false })).toBeNull();
    expect(firmaUrl({ tieneFirma: true, firmaUpdatedAt: '2026-12-31T10:00:00Z' })).toBe(
      `${API_BASE_URL}/usuarios/me/firma?v=2026-12-31T10%3A00%3A00Z`,
    );
  });
});

describe('api/auth', () => {
  it('login envía email y contraseña con credenciales', async () => {
    await expect(login('a@x.com', 'clave')).resolves.toEqual({ id: 'u1' });
    expect(lastCall()).toEqual({
      path: '/auth/login',
      method: 'POST',
      credentials: 'include',
      body: { email: 'a@x.com', password: 'clave' },
    });
  });

  it('logout y me', async () => {
    fetchMock.mockResolvedValue({ ok: true, status: 204, json: () => Promise.reject(new Error()) } as Response);
    await expect(logout()).resolves.toBeUndefined();
    expect(lastCall()).toMatchObject({ path: '/auth/logout', method: 'POST' });
    fetchMock.mockResolvedValue(jsonResponse({ id: 'u1' }));
    await me();
    expect(lastCall()).toMatchObject({ path: '/auth/me', method: 'GET', credentials: 'include' });
  });

  it('me propaga el 401 como ApiError', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ message: 'Inicia sesión para continuar' }, 401));
    await expect(me()).rejects.toMatchObject({ status: 401, message: 'Inicia sesión para continuar' });
  });

  it('cambiar, olvidar y restablecer contraseña', async () => {
    await changePassword('vieja', 'nueva-clave-1');
    expect(lastCall()).toMatchObject({
      path: '/auth/password/change',
      body: { currentPassword: 'vieja', newPassword: 'nueva-clave-1' },
    });
    await forgotPassword('a@x.com');
    expect(lastCall()).toMatchObject({ path: '/auth/password/forgot', body: { email: 'a@x.com' } });
    await resetPassword('tok', 'nueva-clave-1');
    expect(lastCall()).toMatchObject({
      path: '/auth/password/reset',
      body: { token: 'tok', password: 'nueva-clave-1' },
    });
  });
});

describe('api/usuarios', () => {
  it('list, create, update y setPassword', async () => {
    await listUsuarios();
    expect(lastCall()).toMatchObject({ path: '/usuarios', method: 'GET' });
    const payload = { email: 'l@x.com', nombre: 'Luis', rol: 'asesor' as const, password: 'clave-larga-1' };
    await createUsuario(payload);
    expect(lastCall()).toMatchObject({ path: '/usuarios', method: 'POST', body: payload });
    await updateUsuario('u 2', { activo: false });
    expect(lastCall()).toMatchObject({ path: '/usuarios/u%202', method: 'PATCH', body: { activo: false } });
    await setUsuarioPassword('u2', 'clave-larga-1');
    expect(lastCall()).toMatchObject({
      path: '/usuarios/u2/password',
      method: 'POST',
      body: { password: 'clave-larga-1' },
    });
  });
});
