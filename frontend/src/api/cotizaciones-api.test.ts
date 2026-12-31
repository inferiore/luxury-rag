import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fetchCall, installFetch, installMemoryStorage, jsonResponse } from '../test/mocks';
import { createCliente, searchClientes, updateCliente } from './clientes';
import { API_BASE_URL } from './config';
import {
  enviarCotizacion,
  getCotizacion,
  listCotizaciones,
  saveCotizacion,
} from './cotizaciones';
import type { UpsertCotizacionPayload } from './cotizaciones-types';
import { getProducto, searchProductos } from './productos';
import { QUOTES_KEY_STORAGE } from './quotes-key';

let fetchMock: ReturnType<typeof installFetch>;

beforeEach(() => {
  installMemoryStorage({ [QUOTES_KEY_STORAGE]: 'k' });
  fetchMock = installFetch();
  fetchMock.mockResolvedValue(jsonResponse({ id: 'x' }));
});
afterEach(() => vi.unstubAllGlobals());

const lastCall = () => {
  const { url, init } = fetchCall(fetchMock);
  return {
    path: url.replace(API_BASE_URL, ''),
    method: init.method,
    body: init.body ? (JSON.parse(init.body as string) as unknown) : undefined,
  };
};

describe('api/clientes', () => {
  it('searchClientes', async () => {
    await searchClientes('ana p');
    expect(lastCall()).toEqual({ path: '/clientes?search=ana+p', method: 'GET', body: undefined });
  });

  it('searchClientes sin término lista sin query string', async () => {
    await searchClientes('');
    expect(lastCall().path).toBe('/clientes');
  });

  it('createCliente', async () => {
    const payload = {
      nombresApellidos: 'Ana',
      telefono: '1',
      tipoIdentificacion: 'CC' as const,
      numeroIdentificacion: '1',
    };
    await createCliente(payload);
    expect(lastCall()).toEqual({ path: '/clientes', method: 'POST', body: payload });
  });

  it('updateCliente', async () => {
    await updateCliente('c 1', { ciudad: 'Cali' });
    expect(lastCall()).toEqual({
      path: '/clientes/c%201',
      method: 'PATCH',
      body: { ciudad: 'Cali' },
    });
  });
});

describe('api/productos', () => {
  it('searchProductos con destino', async () => {
    await searchProductos('bora', 'Cartagena');
    expect(lastCall().path).toBe('/productos?search=bora&destino=Cartagena');
  });

  it('getProducto', async () => {
    await getProducto('p1');
    expect(lastCall()).toEqual({ path: '/productos/p1', method: 'GET', body: undefined });
  });
});

describe('api/cotizaciones', () => {
  const payload: UpsertCotizacionPayload = {
    clienteId: 'c1',
    tipo: 'cotizacion',
    descuento: 0,
    observaciones: null,
    items: [],
  };

  it('listCotizaciones', async () => {
    await listCotizaciones('12');
    expect(lastCall().path).toBe('/cotizaciones?search=12');
  });

  it('getCotizacion', async () => {
    await getCotizacion('q1');
    expect(lastCall().path).toBe('/cotizaciones/q1');
  });

  it('saveCotizacion crea con POST si no hay id', async () => {
    await saveCotizacion(null, payload);
    expect(lastCall()).toEqual({ path: '/cotizaciones', method: 'POST', body: payload });
  });

  it('saveCotizacion actualiza con PUT si hay id', async () => {
    await saveCotizacion('q1', payload);
    expect(lastCall()).toEqual({ path: '/cotizaciones/q1', method: 'PUT', body: payload });
  });

  it('enviarCotizacion', async () => {
    await enviarCotizacion('q1', { to: 'a@x.com' });
    expect(lastCall()).toEqual({
      path: '/cotizaciones/q1/enviar',
      method: 'POST',
      body: { to: 'a@x.com' },
    });
  });
});
