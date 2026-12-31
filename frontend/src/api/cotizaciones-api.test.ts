import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { blobResponse, fetchCall, installFetch, jsonResponse } from '../test/mocks';
import { createCliente, listClientes, searchClientes, updateCliente } from './clientes';
import { API_BASE_URL } from './config';
import {
  descargarCalendarioIcs,
  descargarCotizacionPdf,
  enviarCotizacion,
  filenameFromDisposition,
  getCotizacion,
  listCotizaciones,
  saveCotizacion,
} from './cotizaciones';
import type { UpsertCotizacionPayload } from './cotizaciones-types';
import { getProducto, searchProductos } from './productos';
import { ApiError } from './types';

let fetchMock: ReturnType<typeof installFetch>;

beforeEach(() => {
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

  it('listClientes envía filtros y paginación', async () => {
    await listClientes({
      search: ' ana ',
      ciudad: 'Cali',
      tipoIdentificacion: 'CC',
      page: 2,
      limit: 20,
    });
    expect(lastCall()).toEqual({
      path: '/clientes/listado?search=ana&ciudad=Cali&tipoIdentificacion=CC&page=2&limit=20',
      method: 'GET',
      body: undefined,
    });
  });

  it('listClientes omite filtros vacíos', async () => {
    await listClientes({ search: '', tipoIdentificacion: '' });
    expect(lastCall().path).toBe('/clientes/listado');
    await listClientes();
    expect(fetchCall(fetchMock, 1).url.replace(API_BASE_URL, '')).toBe('/clientes/listado');
  });

  it('listClientes devuelve la respuesta paginada', async () => {
    const page = { items: [], page: 1, limit: 20, total: 0, totalPages: 1 };
    fetchMock.mockResolvedValueOnce(jsonResponse(page));
    await expect(listClientes({ page: 1 })).resolves.toEqual(page);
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

  it('enviarCotizacion con recordatorios de calendario (spec 16)', async () => {
    await enviarCotizacion('q1', { to: 'a@x.com', incluirCalendario: true });
    expect(lastCall()).toEqual({
      path: '/cotizaciones/q1/enviar',
      method: 'POST',
      body: { to: 'a@x.com', incluirCalendario: true },
    });
  });
});

describe('descargarCalendarioIcs', () => {
  it('descarga el .ics con la cookie y el nombre del backend', async () => {
    const blob = new Blob(['BEGIN:VCALENDAR'], { type: 'text/calendar' });
    fetchMock.mockResolvedValueOnce(
      blobResponse(blob, { 'Content-Disposition': 'attachment; filename="itinerario-007.ics"' }),
    );
    await expect(descargarCalendarioIcs('q 1')).resolves.toEqual({
      blob,
      filename: 'itinerario-007.ics',
    });
    const { url, init } = fetchCall(fetchMock);
    expect(url).toBe(`${API_BASE_URL}/cotizaciones/q%201/calendario.ics`);
    expect(init.credentials).toBe('include');
  });

  it('sin Content-Disposition usa itinerario.ics', async () => {
    fetchMock.mockResolvedValueOnce(blobResponse(new Blob(['x'])));
    await expect(descargarCalendarioIcs('q1')).resolves.toMatchObject({
      filename: 'itinerario.ics',
    });
  });

  it('propaga el 400 del backend y usa un mensaje propio si no hay JSON', async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse({ message: 'La cotización no tiene líneas con fecha de servicio' }, 400),
    );
    await expect(descargarCalendarioIcs('q1')).rejects.toMatchObject({
      message: 'La cotización no tiene líneas con fecha de servicio',
      status: 400,
    });
    fetchMock.mockResolvedValueOnce(blobResponse(new Blob([]), {}, 500));
    await expect(descargarCalendarioIcs('q1')).rejects.toMatchObject({
      message: 'Error 500 al descargar el calendario.',
    });
  });
});

describe('filenameFromDisposition', () => {
  it('lee filename entre comillas o sin ellas', () => {
    expect(filenameFromDisposition('attachment; filename="Cotizacion-007.pdf"', 'x')).toBe(
      'Cotizacion-007.pdf',
    );
    expect(filenameFromDisposition('attachment; filename=Itinerario-008.pdf', 'x')).toBe(
      'Itinerario-008.pdf',
    );
  });

  it("prefiere filename* (UTF-8'')", () => {
    expect(
      filenameFromDisposition(
        "attachment; filename=\"a.pdf\"; filename*=UTF-8''Cotizaci%C3%B3n-1.pdf",
        'x',
      ),
    ).toBe('Cotización-1.pdf');
  });

  it('usa el fallback si no hay cabecera, nombre o la codificación es inválida', () => {
    expect(filenameFromDisposition(null, 'fallback.pdf')).toBe('fallback.pdf');
    expect(filenameFromDisposition('attachment', 'fallback.pdf')).toBe('fallback.pdf');
    expect(filenameFromDisposition("attachment; filename*=UTF-8''%E0%A4%A", 'f.pdf')).toBe(
      'f.pdf',
    );
  });
});

describe('descargarCotizacionPdf', () => {
  it('pide el PDF con la cookie de sesión y devuelve blob y nombre', async () => {
    const blob = new Blob(['%PDF-1.3'], { type: 'application/pdf' });
    fetchMock.mockResolvedValueOnce(
      blobResponse(blob, { 'Content-Disposition': 'attachment; filename="Cotizacion-007.pdf"' }),
    );
    await expect(descargarCotizacionPdf('q 1')).resolves.toEqual({
      blob,
      filename: 'Cotizacion-007.pdf',
    });
    const { url, init } = fetchCall(fetchMock);
    expect(url).toBe(`${API_BASE_URL}/cotizaciones/q%201/pdf`);
    expect(init.credentials).toBe('include');
  });

  it('sin Content-Disposition usa un nombre por defecto', async () => {
    fetchMock.mockResolvedValueOnce(blobResponse(new Blob(['x'])));
    await expect(descargarCotizacionPdf('q1')).resolves.toMatchObject({
      filename: 'cotizacion.pdf',
    });
  });

  it('propaga el mensaje del backend como ApiError', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ message: 'Cotización q1 no existe' }, 404));
    await expect(descargarCotizacionPdf('q1')).rejects.toMatchObject({
      message: 'Cotización q1 no existe',
      status: 404,
      isBackendError: true,
    });
  });

  it('error sin JSON usa un mensaje genérico (401 vuelve al login)', async () => {
    fetchMock.mockResolvedValueOnce(blobResponse(new Blob([]), {}, 401));
    const error = await descargarCotizacionPdf('q1').catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 401, message: 'Error 401 al descargar el PDF.' });
  });

  it('fallo de red', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    await expect(descargarCotizacionPdf('q1')).rejects.toMatchObject({
      status: null,
      isBackendError: false,
    });
  });
});
