import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fetchCall, installFetch, jsonResponse } from '../test/mocks';
import { API_BASE_URL } from './config';
import {
  anularMovimiento,
  crearMovimiento,
  createProveedor,
  getEstadoCuenta,
  getResumenProveedores,
  listOperadores,
  listProveedores,
  updateProveedor,
} from './proveedores';
import { ApiError } from './types';

let fetchMock: ReturnType<typeof installFetch>;

beforeEach(() => {
  fetchMock = installFetch();
  fetchMock.mockResolvedValue(jsonResponse({ id: 'x' }));
});
afterEach(() => vi.unstubAllGlobals());

const call = (n = 0) => {
  const { url, init } = fetchCall(fetchMock, n);
  return {
    path: url.replace(API_BASE_URL, ''),
    method: init.method,
    body: init.body ? (JSON.parse(init.body as string) as unknown) : undefined,
    credentials: init.credentials,
  };
};

describe('api/proveedores (spec 19)', () => {
  it('listProveedores sin y con filtros', async () => {
    await listProveedores();
    expect(call()).toMatchObject({ path: '/proveedores', method: 'GET', credentials: 'include' });
    await listProveedores({ search: 'islas', activo: true, page: 2, limit: 20 });
    expect(call(1).path).toBe('/proveedores?search=islas&activo=true&page=2&limit=20');
  });

  it('listOperadores pide hasta 100 y devuelve los items', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ items: [{ id: 'p1' }], total: 1 }));
    await expect(listOperadores()).resolves.toEqual([{ id: 'p1' }]);
    expect(call().path).toBe('/proveedores?limit=100');
  });

  it('resumen, crear y editar', async () => {
    await getResumenProveedores();
    expect(call().path).toBe('/proveedores/resumen');
    await createProveedor({ nombre: 'Islas Tours' });
    expect(call(1)).toMatchObject({
      path: '/proveedores',
      method: 'POST',
      body: { nombre: 'Islas Tours' },
    });
    await updateProveedor('p/1', { activo: false });
    expect(call(2)).toMatchObject({
      path: '/proveedores/p%2F1',
      method: 'PATCH',
      body: { activo: false },
    });
  });

  it('estado de cuenta con y sin rango (vacíos no se envían)', async () => {
    await getEstadoCuenta('p1');
    expect(call().path).toBe('/proveedores/p1/estado-cuenta');
    await getEstadoCuenta('p1', { desde: '2027-01-01', hasta: '' });
    expect(call(1).path).toBe('/proveedores/p1/estado-cuenta?desde=2027-01-01');
  });

  it('registrar y anular pagos', async () => {
    await crearMovimiento('p1', {
      direccion: 'proveedor_a_agencia',
      monto: 35000,
      metodo: 'efectivo',
      fecha: '2027-01-01',
    });
    expect(call()).toMatchObject({
      path: '/proveedores/p1/movimientos',
      method: 'POST',
      body: { direccion: 'proveedor_a_agencia', monto: 35000 },
    });
    await anularMovimiento('m1');
    expect(call(1)).toMatchObject({ path: '/proveedores/movimientos/m1/anular', method: 'POST' });
  });

  it('un 403 llega como ApiError con el mensaje del backend', async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse({ message: 'No tienes permiso para esta acción' }, 403),
    );
    const err = await getResumenProveedores().catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect((err as ApiError).status).toBe(403);
  });
});
