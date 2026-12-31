import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { blobResponse, installFetch } from '../test/mocks';
import { descargarYGuardarPdf, guardarArchivo } from './descargas';

function instalarDom() {
  const link = {
    href: '',
    download: '',
    rel: '',
    style: { display: '' },
    click: vi.fn(),
    remove: vi.fn(),
  };
  const appendChild = vi.fn();
  vi.stubGlobal('document', {
    createElement: vi.fn(() => link),
    body: { appendChild },
  });
  const createObjectURL = vi.fn(() => 'blob:mock-1');
  const revokeObjectURL = vi.fn();
  vi.stubGlobal('URL', { createObjectURL, revokeObjectURL });
  return { link, appendChild, createObjectURL, revokeObjectURL };
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('guardarArchivo', () => {
  it('crea un enlace temporal con download, lo pulsa y libera la URL', () => {
    const dom = instalarDom();
    const blob = new Blob(['%PDF']);
    guardarArchivo(blob, 'Cotizacion-007.pdf');

    expect(dom.createObjectURL).toHaveBeenCalledWith(blob);
    expect(dom.link).toMatchObject({ href: 'blob:mock-1', download: 'Cotizacion-007.pdf' });
    expect(dom.appendChild).toHaveBeenCalledWith(dom.link);
    expect(dom.link.click).toHaveBeenCalledOnce();
    expect(dom.link.remove).toHaveBeenCalledOnce();
    expect(dom.revokeObjectURL).not.toHaveBeenCalled();
    vi.runAllTimers();
    expect(dom.revokeObjectURL).toHaveBeenCalledWith('blob:mock-1');
  });
});

describe('descargarYGuardarPdf', () => {
  it('descarga el PDF de la cotización y lo guarda con el nombre del backend', async () => {
    const dom = instalarDom();
    const fetchMock = installFetch();
    fetchMock.mockResolvedValueOnce(
      blobResponse(new Blob(['%PDF']), {
        'Content-Disposition': 'attachment; filename="Itinerario-008.pdf"',
      }),
    );
    await expect(descargarYGuardarPdf('q1')).resolves.toBe('Itinerario-008.pdf');
    expect(dom.link.download).toBe('Itinerario-008.pdf');
    expect(dom.link.click).toHaveBeenCalledOnce();
  });

  it('si la descarga falla no toca el DOM', async () => {
    const dom = instalarDom();
    installFetch().mockRejectedValueOnce(new TypeError('offline'));
    await expect(descargarYGuardarPdf('q1')).rejects.toThrow();
    expect(dom.createObjectURL).not.toHaveBeenCalled();
  });
});
