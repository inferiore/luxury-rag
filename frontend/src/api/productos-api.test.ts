import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fetchCall, installFetch, jsonResponse } from '../test/mocks';
import { API_BASE_URL } from './config';
import {
  createProducto,
  listDestinos,
  listProductosAdmin,
  updateProducto,
} from './productos';
import { ApiError } from './types';

let fetchMock: ReturnType<typeof installFetch>;

beforeEach(() => {
  fetchMock = installFetch();
  fetchMock.mockResolvedValue(jsonResponse({ id: 'p1' }));
});
afterEach(() => vi.unstubAllGlobals());

const lastCall = () => {
  const { url, init } = fetchCall(fetchMock);
  return {
    path: url.replace(API_BASE_URL, ''),
    method: init.method,
    body: init.body ? (JSON.parse(init.body as string) as unknown) : undefined,
    credentials: init.credentials,
  };
};

describe('api/productos — administrador de tours', () => {
  it('listProductosAdmin sin filtros', async () => {
    const page = { items: [], total: 0, page: 1, limit: 20, totalPages: 1 };
    fetchMock.mockResolvedValueOnce(jsonResponse(page));
    await expect(listProductosAdmin()).resolves.toEqual(page);
    expect(lastCall()).toMatchObject({
      path: '/productos/admin/listado',
      method: 'GET',
      credentials: 'include',
    });
  });

  it('listProductosAdmin con filtros, estado y paginación', async () => {
    await listProductosAdmin({
      search: ' pao ',
      destino: 'Cartagena',
      activo: false,
      page: 2,
      limit: 20,
    });
    expect(lastCall().path).toBe(
      '/productos/admin/listado?search=pao&destino=Cartagena&activo=false&page=2&limit=20',
    );
    fetchMock.mockClear();
    await listProductosAdmin({ activo: true, destino: '' });
    expect(lastCall().path).toBe('/productos/admin/listado?activo=true');
  });

  it('listDestinos', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse(['Cartagena', 'Medellín']));
    await expect(listDestinos()).resolves.toEqual(['Cartagena', 'Medellín']);
    expect(lastCall()).toMatchObject({ path: '/productos/destinos', method: 'GET' });
  });

  it('createProducto hace POST con el payload', async () => {
    const payload = { nombre: 'Nuevo', destino: 'Cartagena', precioPublico: 100 };
    await createProducto(payload);
    expect(lastCall()).toMatchObject({ path: '/productos', method: 'POST', body: payload });
  });

  it('updateProducto hace PATCH al id codificado', async () => {
    await updateProducto('a/b', { activo: false });
    expect(lastCall()).toMatchObject({
      path: '/productos/a%2Fb',
      method: 'PATCH',
      body: { activo: false },
    });
  });

  it('propaga el mensaje de error del backend (403 asesor, 409 slug)', async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse({ message: 'Ya existe un tour con el slug mi-tour' }, 409),
    );
    const error = await createProducto({ nombre: 'x', destino: 'y', precioPublico: 1 }).catch(
      (e: unknown) => e,
    );
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).message).toBe('Ya existe un tour con el slug mi-tour');
    fetchMock.mockResolvedValueOnce(jsonResponse({}, 403));
    await expect(updateProducto('p1', { activo: true })).rejects.toThrow(
      'Error 403 al actualizar el tour.',
    );
  });
});
