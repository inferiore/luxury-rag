import type { CotizacionesRepository } from '../cotizaciones.repository';
import type { Cotizacion } from '../entities/cotizacion.entity';
import * as renderer from './cotizacion-pdf.renderer';
import {
  CotizacionPdfService,
  cotizacionPdfRelativePath,
} from './cotizacion-pdf.service';
import type { CotizacionPdfStorage } from './cotizacion-pdf.storage';
import type { UsuariosRepository } from '../../usuarios/usuarios.repository';
import type { Usuario } from '../../usuarios/entities/usuario.entity';

jest.mock('./cotizacion-pdf.renderer', () => ({
  ...jest.requireActual<typeof renderer>('./cotizacion-pdf.renderer'),
  renderCotizacionPdf: jest.fn(),
}));

const render = renderer.renderCotizacionPdf as jest.MockedFunction<
  typeof renderer.renderCotizacionPdf
>;

describe('CotizacionPdfService', () => {
  let service: CotizacionPdfService;
  let repository: jest.Mocked<Pick<CotizacionesRepository, 'savePdfRef'>>;
  let storage: jest.Mocked<
    Pick<CotizacionPdfStorage, 'read' | 'write' | 'remove'>
  >;
  let usuarios: jest.Mocked<Pick<UsuariosRepository, 'findById' | 'findFirma'>>;
  const updatedAt = new Date('2027-01-01T00:00:00Z');
  const NUEVO = Buffer.from('%PDF-nuevo');
  const GUARDADO = Buffer.from('%PDF-guardado');

  const cotizacion = (over: Partial<Cotizacion> = {}) =>
    ({
      id: 'q1',
      numero: 7,
      tipo: 'cotizacion',
      moneda: 'COP',
      fechaEmision: '2027-01-01',
      subtotal: 100,
      descuento: 0,
      total: 100,
      observaciones: null,
      cliente: undefined,
      items: [],
      pdfPath: null,
      pdfHash: null,
      pdfGeneratedAt: null,
      updatedAt,
      ...over,
    }) as Cotizacion;

  /** Cotización cuyo PDF guardado corresponde a su contenido actual. */
  const vigente = (over: Partial<Cotizacion> = {}) => {
    const c = cotizacion(over);
    c.pdfPath = cotizacionPdfRelativePath(c);
    c.pdfHash = renderer.pdfContentHash(c);
    return c;
  };

  beforeEach(() => {
    render.mockReset().mockResolvedValue(NUEVO);
    repository = { savePdfRef: jest.fn().mockResolvedValue(undefined) };
    storage = {
      read: jest.fn().mockResolvedValue(GUARDADO),
      write: jest.fn().mockResolvedValue(undefined),
      remove: jest.fn().mockResolvedValue(undefined),
    };
    usuarios = {
      findById: jest.fn().mockResolvedValue(null),
      findFirma: jest.fn().mockResolvedValue(null),
    };
    service = new CotizacionPdfService(
      repository as unknown as CotizacionesRepository,
      storage as unknown as CotizacionPdfStorage,
      usuarios as unknown as UsuariosRepository,
    );
  });

  it('cotizacionPdfRelativePath = <id>/<archivo>', () => {
    expect(cotizacionPdfRelativePath(cotizacion())).toBe(
      'q1/Cotizacion-007.pdf',
    );
    expect(cotizacionPdfRelativePath(cotizacion({ tipo: 'itinerario' }))).toBe(
      'q1/Itinerario-007.pdf',
    );
  });

  it('sin PDF previo lo genera, lo guarda en disco y registra la referencia', async () => {
    const c = cotizacion();
    const pdf = await service.obtener(c);

    expect(pdf).toEqual({ filename: 'Cotizacion-007.pdf', content: NUEVO });
    expect(render).toHaveBeenCalledWith(c, { elaborado: null });
    expect(storage.write).toHaveBeenCalledWith('q1/Cotizacion-007.pdf', NUEVO);
    expect(repository.savePdfRef).toHaveBeenCalledWith(
      'q1',
      {
        pdfPath: 'q1/Cotizacion-007.pdf',
        pdfHash: renderer.pdfContentHash(c),
        pdfGeneratedAt: expect.any(Date),
      },
      updatedAt,
    );
    expect(storage.read).not.toHaveBeenCalled();
    expect(storage.remove).not.toHaveBeenCalled();
  });

  it('si el PDF guardado está vigente lo sirve desde disco sin regenerar', async () => {
    const pdf = await service.obtener(vigente());
    expect(pdf).toEqual({ filename: 'Cotizacion-007.pdf', content: GUARDADO });
    expect(storage.read).toHaveBeenCalledWith('q1/Cotizacion-007.pdf');
    expect(render).not.toHaveBeenCalled();
    expect(storage.write).not.toHaveBeenCalled();
    expect(repository.savePdfRef).not.toHaveBeenCalled();
  });

  it('regenera si la cotización cambió desde el último PDF', async () => {
    const c = vigente();
    c.total = 999;
    const pdf = await service.obtener(c);
    expect(pdf.content).toBe(NUEVO);
    expect(storage.read).not.toHaveBeenCalled();
    expect(storage.write).toHaveBeenCalledWith('q1/Cotizacion-007.pdf', NUEVO);
    expect(repository.savePdfRef.mock.calls[0][1].pdfHash).toBe(
      renderer.pdfContentHash(c),
    );
  });

  it('regenera si el archivo ya no está en disco', async () => {
    storage.read.mockResolvedValue(null);
    const pdf = await service.obtener(vigente());
    expect(pdf.content).toBe(NUEVO);
    expect(storage.write).toHaveBeenCalled();
  });

  it('si cambió el tipo borra el PDF con el nombre anterior', async () => {
    const c = vigente();
    c.tipo = 'itinerario';
    const pdf = await service.obtener(c);
    expect(pdf.filename).toBe('Itinerario-007.pdf');
    expect(storage.write).toHaveBeenCalledWith('q1/Itinerario-007.pdf', NUEVO);
    expect(storage.remove).toHaveBeenCalledWith('q1/Cotizacion-007.pdf');
  });

  it('un fallo al borrar el PDF anterior no impide devolver el nuevo', async () => {
    storage.remove.mockRejectedValue(new Error('EACCES'));
    const c = vigente();
    c.tipo = 'itinerario';
    await expect(service.obtener(c)).resolves.toMatchObject({
      content: NUEVO,
    });
  });

  it('si la generación falla no escribe ni registra nada', async () => {
    render.mockRejectedValue(new Error('fuente corrupta'));
    await expect(service.obtener(cotizacion())).rejects.toThrow(
      'fuente corrupta',
    );
    expect(storage.write).not.toHaveBeenCalled();
    expect(repository.savePdfRef).not.toHaveBeenCalled();
  });

  it('si no se puede escribir en disco no registra la referencia', async () => {
    storage.write.mockRejectedValue(new Error('ENOSPC'));
    await expect(service.obtener(cotizacion())).rejects.toThrow('ENOSPC');
    expect(repository.savePdfRef).not.toHaveBeenCalled();
  });

  describe('elaborado por (spec 18)', () => {
    const FIRMA = {
      mime: 'image/png' as const,
      content: Buffer.from('png'),
      huella: 'h1',
    };

    it('pasa al PDF el nombre y la firma de quien guardó la cotización', async () => {
      usuarios.findById.mockResolvedValue({
        id: 'u1',
        nombre: 'Eder',
        firmaMime: 'image/png',
      } as Usuario);
      usuarios.findFirma.mockResolvedValue(FIRMA);
      const c = cotizacion({ elaboradoPorId: 'u1' });
      await service.obtener(c);
      expect(usuarios.findFirma).toHaveBeenCalledWith('u1');
      expect(render).toHaveBeenCalledWith(c, {
        elaborado: { nombre: 'Eder', firma: FIRMA },
      });
    });

    it('sin firma cargada no la busca; sin usuario no hay elaborado', async () => {
      usuarios.findById.mockResolvedValueOnce({
        id: 'u1',
        nombre: 'Eder',
        firmaMime: null,
      } as Usuario);
      await service.obtener(cotizacion({ elaboradoPorId: 'u1' }));
      expect(usuarios.findFirma).not.toHaveBeenCalled();
      expect(render).toHaveBeenLastCalledWith(expect.anything(), {
        elaborado: { nombre: 'Eder', firma: null },
      });
      await service.obtener(cotizacion({ elaboradoPorId: 'u-borrado' }));
      expect(render).toHaveBeenLastCalledWith(expect.anything(), {
        elaborado: null,
      });
    });

    it('un cambio de firma invalida el PDF guardado', async () => {
      usuarios.findById.mockResolvedValue({
        id: 'u1',
        nombre: 'Eder',
        firmaMime: 'image/png',
      } as Usuario);
      usuarios.findFirma.mockResolvedValue(FIRMA);
      const c = cotizacion({ elaboradoPorId: 'u1' });
      c.pdfPath = cotizacionPdfRelativePath(c);
      c.pdfHash = renderer.pdfContentHash(c, { nombre: 'Eder', firma: FIRMA });
      await expect(service.obtener(c)).resolves.toMatchObject({
        content: GUARDADO,
      });
      usuarios.findFirma.mockResolvedValue({ ...FIRMA, huella: 'h2' });
      await expect(service.obtener(c)).resolves.toMatchObject({
        content: NUEVO,
      });
    });
  });
});
