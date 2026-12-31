import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fetchCall, installFetch, jsonResponse } from '../test/mocks';
import { API_BASE_URL } from './config';
import { apiRequest, backendMessage, NETWORK_ERROR_MESSAGE, withSearch } from './http';
import { ApiError } from './types';

describe('backendMessage', () => {
  it('une los mensajes del ValidationPipe', () => {
    expect(backendMessage({ message: ['a', 'b'] }, 'x')).toBe('a. b');
  });

  it('usa el mensaje string', () => {
    expect(backendMessage({ message: 'falló' }, 'x')).toBe('falló');
  });

  it('usa el fallback si no hay mensaje', () => {
    expect(backendMessage(null, 'x')).toBe('x');
    expect(backendMessage({ message: [] }, 'x')).toBe('x');
    expect(backendMessage({ message: '' }, 'x')).toBe('x');
  });
});

describe('withSearch', () => {
  it('agrega solo los parámetros con valor', () => {
    expect(withSearch('/p', { search: ' bora ', destino: '' })).toBe('/p?search=bora');
    expect(withSearch('/p', { search: undefined })).toBe('/p');
  });

  it('codifica caracteres especiales', () => {
    expect(withSearch('/p', { search: 'café & más' })).toBe('/p?search=caf%C3%A9+%26+m%C3%A1s');
  });
});

describe('apiRequest', () => {
  let fetchMock: ReturnType<typeof installFetch>;

  beforeEach(() => {
    fetchMock = installFetch();
  });
  afterEach(() => vi.unstubAllGlobals());

  it('hace GET con la cookie de sesión (credentials include) y devuelve el JSON', async () => {
    fetchMock.mockResolvedValue(jsonResponse([{ id: 1 }]));
    await expect(apiRequest('/clientes', { errorLabel: 'x' })).resolves.toEqual([{ id: 1 }]);
    const { url, init } = fetchCall(fetchMock);
    expect(url).toBe(`${API_BASE_URL}/clientes`);
    expect(init.method).toBe('GET');
    expect(init.credentials).toBe('include');
    expect(init.headers).toEqual({});
    expect(init.body).toBeUndefined();
  });

  it('serializa el body y agrega Content-Type', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ ok: true }));
    await apiRequest('/x', { method: 'POST', body: { a: 1 }, errorLabel: 'x' });
    const { init } = fetchCall(fetchMock);
    expect(init.body).toBe('{"a":1}');
    expect(init.headers).toMatchObject({ 'Content-Type': 'application/json' });
  });

  it('devuelve undefined en respuestas 204', async () => {
    fetchMock.mockResolvedValue({ ok: true, status: 204, json: () => Promise.reject(new Error('vacío')) } as Response);
    await expect(apiRequest('/x', { method: 'POST', errorLabel: 'x' })).resolves.toBeUndefined();
  });

  it('convierte errores HTTP en ApiError con el mensaje del backend', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ message: 'Ya existe' }, 409));
    const error = await apiRequest('/x', { errorLabel: 'crear' }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ message: 'Ya existe', status: 409, isBackendError: true });
  });

  it('usa un mensaje genérico si el error no trae JSON', async () => {
    fetchMock.mockResolvedValue({
      ok: false,
      status: 500,
      json: () => Promise.reject(new Error('html')),
    } as Response);
    await expect(apiRequest('/x', { errorLabel: 'crear el cliente' })).rejects.toThrow(
      'Error 500 al crear el cliente.',
    );
  });

  it('reporta fallo de red como ApiError no-backend', async () => {
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));
    const error = await apiRequest('/x', { errorLabel: 'x' }).catch((e: unknown) => e);
    expect(error).toMatchObject({
      message: NETWORK_ERROR_MESSAGE,
      status: null,
      isBackendError: false,
    });
  });
});
