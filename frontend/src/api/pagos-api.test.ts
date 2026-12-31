import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { blobResponse, fetchCall, installFetch, jsonResponse } from '../test/mocks';
import { API_BASE_URL } from './config';
import { descargarArchivo } from './cotizaciones';
import {
  anularPago,
  crearEnlacePago,
  descargarReciboPdf,
  enviarRecibo,
  getEventosBold,
  getPagos,
  registrarPagoManual,
  verificarPago,
} from './pagos';
import { ApiError } from './types';

let fetchMock: ReturnType<typeof installFetch>;
const ESTADO = { cotizacionId: 'q1', resumen: { total: 1, pagado: 0, saldo: 1 }, pagos: [] };

beforeEach(() => {
  fetchMock = installFetch();
  fetchMock.mockResolvedValue(jsonResponse(ESTADO));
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

describe('api/pagos', () => {
  it('getPagos', async () => {
    await expect(getPagos('q1')).resolves.toEqual(ESTADO);
    expect(lastCall()).toMatchObject({ path: '/cotizaciones/q1/pagos', method: 'GET', credentials: 'include' });
  });

  it('crearEnlacePago', async () => {
    await crearEnlacePago('q1', { monto: 400000, descripcion: 'Anticipo' });
    expect(lastCall()).toMatchObject({
      path: '/cotizaciones/q1/pagos/enlace',
      method: 'POST',
      body: { monto: 400000, descripcion: 'Anticipo' },
    });
  });

  it('registrarPagoManual', async () => {
    await registrarPagoManual('q1', { monto: 1, metodo: 'efectivo', fecha: '2026-12-31' });
    expect(lastCall()).toMatchObject({
      path: '/cotizaciones/q1/pagos/manual',
      method: 'POST',
      body: { monto: 1, metodo: 'efectivo', fecha: '2026-12-31' },
    });
  });

  it('verificarPago y anularPago', async () => {
    await verificarPago('p 1');
    expect(lastCall()).toMatchObject({ path: '/pagos/p%201/verificar', method: 'POST', body: undefined });
    await anularPago('p1');
    expect(fetchCall(fetchMock, 1).url.replace(API_BASE_URL, '')).toBe('/pagos/p1/anular');
  });

  it('enviarRecibo', async () => {
    await enviarRecibo('r1', { to: 'a@x.com', cc: [] });
    expect(lastCall()).toMatchObject({
      path: '/recibos/r1/enviar',
      method: 'POST',
      body: { to: 'a@x.com', cc: [] },
    });
  });

  it('enviarRecibo con recordatorios de calendario (spec 16)', async () => {
    await enviarRecibo('r1', { to: 'a@x.com', incluirCalendario: true });
    expect(lastCall()).toMatchObject({
      path: '/recibos/r1/enviar',
      body: { to: 'a@x.com', incluirCalendario: true },
    });
  });

  it('propaga el mensaje del backend como ApiError', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ message: 'El monto no puede superar el saldo pendiente' }, 400));
    await expect(crearEnlacePago('q1', { monto: 9 })).rejects.toMatchObject({
      message: 'El monto no puede superar el saldo pendiente',
      status: 400,
    });
  });

  it('descargarReciboPdf usa el nombre del backend o recibo.pdf', async () => {
    fetchMock.mockResolvedValueOnce(
      blobResponse(new Blob(['%PDF']), { 'Content-Disposition': 'attachment; filename="Recibo-003.pdf"' }),
    );
    await expect(descargarReciboPdf('r1')).resolves.toMatchObject({ filename: 'Recibo-003.pdf' });
    fetchMock.mockResolvedValueOnce(blobResponse(new Blob(['%PDF'])));
    await expect(descargarReciboPdf('r1')).resolves.toMatchObject({ filename: 'recibo.pdf' });
  });

  it('descargarArchivo: error HTTP y de red', async () => {
    fetchMock.mockResolvedValueOnce(blobResponse(new Blob([]), {}, 404));
    await expect(descargarArchivo('/recibos/x/pdf', 'r.pdf')).rejects.toMatchObject({ status: 404 });
    fetchMock.mockRejectedValueOnce(new TypeError('offline'));
    const err = await descargarArchivo('/x', 'r.pdf').catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect((err as ApiError).status).toBeNull();
  });

  it('getEventosBold filtra por pago y página (spec 17)', async () => {
    const PAGINA = { items: [], page: 2, limit: 20, total: 0, totalPages: 1 };
    fetchMock.mockResolvedValue(jsonResponse(PAGINA));
    await expect(getEventosBold({ pagoId: 'p 1', page: 2 })).resolves.toEqual(PAGINA);
    expect(lastCall()).toMatchObject({
      path: '/webhooks/bold/eventos?pagoId=p+1&page=2',
      method: 'GET',
      credentials: 'include',
    });
    fetchMock.mockClear();
    await getEventosBold();
    expect(lastCall().path).toBe('/webhooks/bold/eventos');
  });
});
