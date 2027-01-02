import type { Cotizacion } from '../../cotizaciones/entities/cotizacion.entity';
import type { CotizacionPdfStorage } from '../../cotizaciones/pdf/cotizacion-pdf.storage';
import type { CotizacionPago } from '../entities/cotizacion-pago.entity';
import type { ReciboCaja } from '../entities/recibo-caja.entity';
import type { PagosRepository } from '../pagos.repository';
import type { UsuariosRepository } from '../../usuarios/usuarios.repository';
import type { Usuario } from '../../usuarios/entities/usuario.entity';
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
  let usuarios: jest.Mocked<Pick<UsuariosRepository, 'findFirma'>>;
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
    usuarios = { findFirma: jest.fn().mockResolvedValue(null) };
    service = new ReciboPdfService(
      repo as unknown as PagosRepository,
      storage as unknown as CotizacionPdfStorage,
      usuarios as unknown as UsuariosRepository,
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

  it('regenera si cambian los tours de la cotización y se los pasa al PDF', async () => {
    const conItems = (horaInicio: string) =>
      ({
        ...cot,
        items: [
          {
            orden: 0,
            nombre: 'City Tour',
            fechaServicio: '2027-01-10',
            horaInicio,
            horaFin: null,
            cantidad: 2,
            producto: null,
          },
        ],
      }) as unknown as Cotizacion;
    const guardado = recibo({
      pdfPath: 'q1/Recibo-003.pdf',
      pdfHash: renderer.reciboPdfHash(
        renderer.buildReciboPdfData(recibo(), pago, conItems('08:00')),
      ),
    });
    await expect(
      service.obtener(guardado, pago, conItems('08:00')),
    ).resolves.toMatchObject({ content: GUARDADO });
    expect(render).not.toHaveBeenCalled();
    await expect(
      service.obtener(guardado, pago, conItems('13:00')),
    ).resolves.toMatchObject({ content: NUEVO });
    expect(render).toHaveBeenCalledWith(
      expect.objectContaining({
        servicios: [
          expect.objectContaining({
            nombre: 'City Tour',
            horario: 'desde 13:00',
          }),
        ],
      }),
      { firma: null },
    );
  });

  describe('firma de quien registró el pago (spec 18)', () => {
    const FIRMA = {
      mime: 'image/png' as const,
      content: Buffer.from('png'),
      huella: 'h1',
    };
    const conFirma = {
      ...pago,
      creadoPor: {
        id: 'u1',
        nombre: 'Eder',
        firmaMime: 'image/png',
      } as Usuario,
    } as CotizacionPago;

    it('carga la firma y la pasa al PDF', async () => {
      usuarios.findFirma.mockResolvedValue(FIRMA);
      await service.obtener(recibo(), conFirma, cot);
      expect(usuarios.findFirma).toHaveBeenCalledWith('u1');
      expect(render).toHaveBeenCalledWith(
        expect.objectContaining({ elaboradoPor: 'Eder', firmaHuella: 'h1' }),
        { firma: FIRMA.content },
      );
    });

    it('sin firma cargada no la busca', async () => {
      await service.obtener(recibo(), pago, cot);
      expect(usuarios.findFirma).not.toHaveBeenCalled();
      expect(render).toHaveBeenCalledWith(
        expect.objectContaining({ firmaHuella: null }),
        { firma: null },
      );
    });

    it('cambiar la firma invalida el PDF guardado', async () => {
      usuarios.findFirma.mockResolvedValue(FIRMA);
      const data = renderer.buildReciboPdfData(recibo(), conFirma, cot, FIRMA);
      const guardado = recibo({
        pdfPath: 'q1/Recibo-003.pdf',
        pdfHash: renderer.reciboPdfHash(data),
      });
      await expect(
        service.obtener(guardado, conFirma, cot),
      ).resolves.toMatchObject({
        content: GUARDADO,
      });
      usuarios.findFirma.mockResolvedValue({ ...FIRMA, huella: 'h2' });
      await expect(
        service.obtener(guardado, conFirma, cot),
      ).resolves.toMatchObject({
        content: NUEVO,
      });
    });
  });
});
