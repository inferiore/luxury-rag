import type { Cotizacion } from '../../cotizaciones/entities/cotizacion.entity';
import type { CotizacionPdfStorage } from '../../cotizaciones/pdf/cotizacion-pdf.storage';
import type { CotizacionPago } from '../entities/cotizacion-pago.entity';
import type { ReciboCaja } from '../entities/recibo-caja.entity';
import type { PagosRepository } from '../pagos.repository';
import * as renderer from './recibo-pdf.renderer';
import { ReciboPdfService, reciboPdfRelativePath } from './recibo-pdf.service';

jest.mock('./recibo-pdf.renderer', () => ({
  ...jest.requireActual<typeof renderer>('./recibo-pdf.renderer'),
  renderReciboPdf: jest.fn(),
}));
const render = renderer.renderReciboPdf as jest.MockedFunction<
  typeof renderer.renderReciboPdf
>;

describe('ReciboPdfService', () => {
  let repo: jest.Mocked<Pick<PagosRepository, 'saveReciboPdfRef'>>;
  let storage: jest.Mocked<Pick<CotizacionPdfStorage, 'read' | 'write'>>;
  let service: ReciboPdfService;
  const NUEVO = Buffer.from('%PDF-nuevo');
  const GUARDADO = Buffer.from('%PDF-guardado');
  const pago = {
    metodo: 'efectivo',
    referencia: null,
    creadoPor: null,
  } as CotizacionPago;
  const cot = {
    tipo: 'cotizacion',
    numero: 7,
    moneda: 'COP',
    cliente: null,
  } as unknown as Cotizacion;
  const recibo = (over: Partial<ReciboCaja> = {}) =>
    ({
      id: 'r1',
      numero: 3,
      cotizacionId: 'q1',
      fecha: '2026-12-31',
      concepto: 'Abono',
      monto: 10,
      totalCotizacion: 100,
      saldoPendiente: 90,
      anuladoAt: null,
      pdfPath: null,
      pdfHash: null,
      ...over,
    }) as ReciboCaja;

  beforeEach(() => {
    render.mockReset().mockResolvedValue(NUEVO);
    repo = { saveReciboPdfRef: jest.fn().mockResolvedValue(undefined) };
    storage = {
      read: jest.fn().mockResolvedValue(GUARDADO),
      write: jest.fn().mockResolvedValue(undefined),
    };
    service = new ReciboPdfService(
      repo as unknown as PagosRepository,
      storage as unknown as CotizacionPdfStorage,
    );
  });

  it('ruta junto a los PDFs de la cotización', () => {
    expect(reciboPdfRelativePath({ cotizacionId: 'q1', numero: 3 })).toBe(
      'q1/Recibo-003.pdf',
    );
  });

  it('genera, guarda en disco y registra la referencia la primera vez', async () => {
    const pdf = await service.obtener(recibo(), pago, cot);
    expect(pdf).toEqual({ filename: 'Recibo-003.pdf', content: NUEVO });
    expect(storage.write).toHaveBeenCalledWith('q1/Recibo-003.pdf', NUEVO);
    expect(repo.saveReciboPdfRef).toHaveBeenCalledWith('r1', {
      pdfPath: 'q1/Recibo-003.pdf',
      pdfHash: expect.stringMatching(/^[a-f0-9]{64}$/) as string,
      pdfGeneratedAt: expect.any(Date) as Date,
    });
  });

  it('reutiliza el archivo si la huella coincide', async () => {
    const hash = renderer.reciboPdfHash(
      renderer.buildReciboPdfData(recibo(), pago, cot),
    );
    const pdf = await service.obtener(
      recibo({ pdfPath: 'q1/Recibo-003.pdf', pdfHash: hash }),
      pago,
      cot,
    );
    expect(pdf.content).toBe(GUARDADO);
    expect(render).not.toHaveBeenCalled();
  });

  it('regenera si cambió (p. ej. se anuló) o si el archivo no está', async () => {
    const hash = renderer.reciboPdfHash(
      renderer.buildReciboPdfData(recibo(), pago, cot),
    );
    await service.obtener(
      recibo({
        pdfPath: 'q1/Recibo-003.pdf',
        pdfHash: hash,
        anuladoAt: new Date(),
      }),
      pago,
      cot,
    );
    expect(render).toHaveBeenCalledTimes(1);
    storage.read.mockResolvedValue(null);
    await service.obtener(
      recibo({ pdfPath: 'q1/Recibo-003.pdf', pdfHash: hash }),
      pago,
      cot,
    );
    expect(render).toHaveBeenCalledTimes(2);
  });
});
