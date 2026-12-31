import PDFDocument from 'pdfkit';
import type { Cotizacion } from '../../cotizaciones/entities/cotizacion.entity';
import type { CotizacionPago } from '../entities/cotizacion-pago.entity';
import type { ReciboCaja } from '../entities/recibo-caja.entity';
import {
  buildReciboPdfData,
  ReciboPdfData,
  reciboPdfFilename,
  reciboPdfHash,
  renderReciboPdf,
} from './recibo-pdf.renderer';

const data = (over: Partial<ReciboPdfData> = {}): ReciboPdfData => ({
  numero: 12,
  fecha: '2026-12-31',
  concepto: 'Abono a la cotización N.º 007',
  monto: 2_038_000,
  totalCotizacion: 3_000_000,
  saldoPendiente: 462_000,
  moneda: 'COP',
  metodo: 'efectivo',
  referencia: 'Caja 1',
  anulado: false,
  documento: 'Cotización N.º 007',
  cliente: {
    nombre: 'María Gómez',
    identificacion: 'CC 1020',
    telefono: '+57 300 123 4567',
    email: 'maria@example.com',
    ciudad: 'Bogotá',
  },
  elaboradoPor: 'Alejandra Pérez',
  firmaHuella: null,
  ...over,
});

async function textos(d: ReciboPdfData): Promise<string[]> {
  const spy = jest.spyOn(PDFDocument.prototype, 'text');
  try {
    await renderReciboPdf(d, { compress: false });
    return spy.mock.calls.map((args) =>
      String(args[0]).replace(/\u00a0/g, ' '),
    );
  } finally {
    spy.mockRestore();
  }
}

describe('recibo-pdf.renderer', () => {
  it('genera un PDF de una página con metadatos', async () => {
    const pdf = await renderReciboPdf(data(), { compress: false });
    expect(pdf.subarray(0, 4).toString()).toBe('%PDF');
    const raw = pdf.toString('latin1');
    expect((raw.match(/\/Type \/Page\b/g) ?? []).length).toBe(1);
    expect(raw).toContain('Luxury Horizon');
  });

  it('dibuja encabezado, sello, valor en letras, saldo, método y firmas', async () => {
    const t = await textos(data());
    expect(t).toEqual(
      expect.arrayContaining([
        'RECIBO DE CAJA',
        'N° 012',
        'PAGADO',
        'María Gómez',
        'DOS MILLONES TREINTA Y OCHO MIL PESOS M/CTE',
        '($ 2.038.000)',
        'Abono a la cotización N.º 007',
        'Caja 1',
        'TOTAL PAGADO',
        'Pagado anteriormente',
        'Saldo pendiente',
        '$ 462.000',
        'Efectivo',
        'FIRMA DEL CLIENTE',
        'Alejandra Pérez',
      ]),
    );
    expect(t.join('|')).not.toContain('ANULADO');
  });

  it('pago total: saldo en cero como pagado y sin "pagado anteriormente"', async () => {
    const t = await textos(
      data({ monto: 3_000_000, saldoPendiente: 0, referencia: null }),
    );
    expect(t).toContain('$ 0 · Pagado');
    expect(t).toContain('—');
    expect(t).not.toContain('Pagado anteriormente');
  });

  it('recibo anulado lleva sello y aviso de ANULADO', async () => {
    const t = await textos(
      data({ anulado: true, cliente: null, elaboradoPor: null }),
    );
    expect(t).toContain('ANULADO');
    expect(t.some((x) => x.includes('fue ANULADO'))).toBe(true);
    expect(t).toContain('Luxury Horizon');
  });

  it('nombre de archivo y huella', () => {
    expect(reciboPdfFilename(12)).toBe('Recibo-012.pdf');
    expect(reciboPdfHash(data())).toMatch(/^[a-f0-9]{64}$/);
    expect(reciboPdfHash(data())).toBe(reciboPdfHash(data()));
    expect(reciboPdfHash(data({ anulado: true }))).not.toBe(
      reciboPdfHash(data()),
    );
  });

  it('buildReciboPdfData arma los datos desde recibo, pago y cotización', () => {
    const d = buildReciboPdfData(
      {
        numero: 3,
        fecha: '2026-12-30',
        concepto: 'Abono',
        monto: 10,
        totalCotizacion: 100,
        saldoPendiente: 90,
        anuladoAt: null,
      } as ReciboCaja,
      {
        metodo: 'bold',
        referencia: 'PSE · TX',
        creadoPor: { nombre: 'Eder' },
      } as CotizacionPago,
      {
        tipo: 'itinerario',
        numero: 7,
        moneda: 'COP',
        cliente: {
          nombresApellidos: 'Ana',
          tipoIdentificacion: 'CC',
          numeroIdentificacion: '1',
          telefono: '3',
          email: null,
          ciudad: null,
        },
      } as unknown as Cotizacion,
    );
    expect(d).toMatchObject({
      numero: 3,
      metodo: 'bold',
      referencia: 'PSE · TX',
      anulado: false,
      documento: 'Itinerario N.º 007',
      elaboradoPor: 'Eder',
      cliente: { nombre: 'Ana', identificacion: 'CC 1', email: null },
    });
  });

  describe('firma (spec 18)', () => {
    const PNG = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
      'base64',
    );

    it('dibuja la firma sobre la línea de ELABORADO POR', async () => {
      const imageSpy = jest.spyOn(PDFDocument.prototype, 'image');
      try {
        const pdf = await renderReciboPdf(data({ firmaHuella: 'h1' }), {
          compress: false,
          firma: PNG,
        });
        expect(imageSpy.mock.calls.filter((a) => a[0] === PNG)).toHaveLength(1);
        expect(pdf.toString('latin1')).toContain('/Subtype /Image');
      } finally {
        imageSpy.mockRestore();
      }
    });

    it('sin firma no dibuja imagen de firma; corrupta no rompe el PDF', async () => {
      const imageSpy = jest.spyOn(PDFDocument.prototype, 'image');
      try {
        await renderReciboPdf(data());
        expect(
          imageSpy.mock.calls.filter(
            (a) => Buffer.isBuffer(a[0]) && a[0] === PNG,
          ),
        ).toHaveLength(0);
      } finally {
        imageSpy.mockRestore();
      }
      const pdf = await renderReciboPdf(data(), { firma: Buffer.from('x') });
      expect(pdf.subarray(0, 4).toString()).toBe('%PDF');
    });

    it('la huella de la firma cambia el hash del recibo', () => {
      expect(reciboPdfHash(data({ firmaHuella: 'h1' }))).not.toBe(
        reciboPdfHash(data({ firmaHuella: 'h2' })),
      );
    });

    it('buildReciboPdfData toma la huella de la firma', () => {
      const d = buildReciboPdfData(
        {
          numero: 1,
          fecha: '2026-12-31',
          concepto: 'x',
          monto: 1,
          totalCotizacion: 1,
          saldoPendiente: 0,
          anuladoAt: null,
        } as ReciboCaja,
        {
          metodo: 'efectivo',
          referencia: null,
          creadoPor: null,
        },
        {
          tipo: 'cotizacion',
          numero: 1,
          moneda: 'COP',
          cliente: null,
        } as unknown as Cotizacion,
        { mime: 'image/png', content: PNG, huella: 'h9' },
      );
      expect(d.firmaHuella).toBe('h9');
    });
  });
});
