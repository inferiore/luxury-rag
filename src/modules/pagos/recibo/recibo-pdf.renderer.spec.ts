import PDFDocument from 'pdfkit';
import type { Cotizacion } from '../../cotizaciones/entities/cotizacion.entity';
import type { CotizacionItem } from '../../cotizaciones/entities/cotizacion-item.entity';
import type { CotizacionPago } from '../entities/cotizacion-pago.entity';
import type { ReciboCaja } from '../entities/recibo-caja.entity';
import {
  buildReciboPdfData,
  ReciboPdfData,
  reciboPdfFilename,
  reciboPdfHash,
  renderReciboPdf,
  RECIBO_TEMPLATE_VERSION,
  ServicioRecibo,
  serviciosRecibo,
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
  servicios: [],
  ...over,
});

const servicio = (over: Partial<ServicioRecibo> = {}): ServicioRecibo => ({
  fecha: '2027-01-10',
  horario: '8:00–12:00',
  nombre: 'City Tour Cartagena',
  cantidad: 2,
  embarque: 'Muelle de la Bodeguita',
  ...over,
});

const item = (over: Partial<CotizacionItem> = {}): CotizacionItem =>
  ({
    orden: 0,
    nombre: 'Tour',
    fechaServicio: null,
    horaInicio: null,
    horaFin: null,
    cantidad: 1,
    precioUnitario: 100,
    subtotal: 100,
    producto: null,
    ...over,
  }) as CotizacionItem;

const paginas = (pdf: Buffer) =>
  (pdf.toString('latin1').match(/\/Type \/Page\b/g) ?? []).length;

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

  describe('servicios / itinerario', () => {
    it('versión de plantilla 3 (los recibos guardados se regeneran)', () => {
      expect(RECIBO_TEMPLATE_VERSION).toBe(3);
    });

    it('serviciosRecibo ordena por fecha y hora, sin fecha al final', () => {
      const s = serviciosRecibo([
        item({ orden: 0, nombre: 'Sin fecha' }),
        item({
          orden: 1,
          nombre: 'City Tour tarde',
          fechaServicio: '2027-01-10',
          horaInicio: '13:00',
          horaFin: '17:00',
        }),
        item({
          orden: 2,
          nombre: 'Islas',
          fechaServicio: '2027-01-11',
          horaInicio: '07:30',
          producto: { lugarEmbarque: 'Muelle La Bodeguita' } as never,
        }),
        item({
          orden: 3,
          nombre: 'City Tour mañana',
          fechaServicio: '2027-01-10',
          horaInicio: '08:00',
          horaFin: '12:00',
          cantidad: 3,
        }),
      ]);
      expect(s.map((x) => x.nombre)).toEqual([
        'City Tour mañana',
        'City Tour tarde',
        'Islas',
        'Sin fecha',
      ]);
      expect(s[0]).toEqual({
        fecha: '2027-01-10',
        horario: '8:00–12:00',
        nombre: 'City Tour mañana',
        cantidad: 3,
        embarque: null,
      });
      expect(s[2]).toMatchObject({
        horario: 'desde 7:30',
        embarque: 'Muelle La Bodeguita',
      });
      expect(s[3]).toMatchObject({ fecha: null, horario: null });
    });

    it('buildReciboPdfData toma los servicios de la cotización (sin precios)', () => {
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
        { metodo: 'efectivo', referencia: null, creadoPor: null },
        {
          tipo: 'itinerario',
          numero: 1,
          moneda: 'COP',
          cliente: null,
          items: [item({ nombre: 'Rosario', fechaServicio: '2027-01-12' })],
        } as unknown as Cotizacion,
      );
      expect(d.servicios).toEqual([
        {
          fecha: '2027-01-12',
          horario: null,
          nombre: 'Rosario',
          cantidad: 1,
          embarque: null,
        },
      ]);
      expect(JSON.stringify(d.servicios)).not.toContain('100');
    });

    it('cotización sin items: servicios vacío y sin sección', async () => {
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
        { metodo: 'efectivo', referencia: null, creadoPor: null },
        {
          tipo: 'cotizacion',
          numero: 1,
          moneda: 'COP',
          cliente: null,
        } as unknown as Cotizacion,
      );
      expect(d.servicios).toEqual([]);
      const t = await textos(data());
      expect(t).not.toContain('SERVICIOS / ITINERARIO');
      const pdf = await renderReciboPdf(data(), { compress: false });
      expect(paginas(pdf)).toBe(1);
    });

    it('dibuja fecha, horario, tour, cantidad y embarque, sin precios por línea', async () => {
      const d = data({
        servicios: [
          servicio(),
          servicio({
            fecha: '2027-01-11',
            horario: 'desde 7:30',
            nombre: 'Islas del Rosario',
            cantidad: 4,
            embarque: null,
          }),
        ],
      });
      const t = await textos(d);
      expect(t).toEqual(
        expect.arrayContaining([
          'SERVICIOS / ITINERARIO',
          'City Tour Cartagena',
          '8:00–12:00',
          'Islas del Rosario',
          'desde 7:30',
          '2',
          '4',
          'Muelle de la Bodeguita',
          'Abono a la cotización N.º 007',
          'TOTAL PAGADO',
        ]),
      );
      expect(t.indexOf('City Tour Cartagena')).toBeLessThan(
        t.indexOf('Islas del Rosario'),
      );
      expect(t).not.toContain('VALOR UNIT.');
      expect(t).not.toContain('SUBTOTAL');
      // Página 1 = el recibo de siempre (con firmas); el anexo va en la 2.
      expect(t.indexOf('FIRMA DEL CLIENTE')).toBeLessThan(
        t.indexOf('SERVICIOS / ITINERARIO'),
      );
      expect(t).toContain(
        'Anexo al recibo de caja N.º 012 · Cotización N.º 007',
      );
      expect(t).toContain('Página 2 de 2');
      const pdf = await renderReciboPdf(d, { compress: false });
      expect(paginas(pdf)).toBe(2);
    });

    it('líneas sin fecha se muestran como "Sin fecha"', async () => {
      const t = await textos(
        data({
          servicios: [servicio({ fecha: null, horario: null, embarque: null })],
        }),
      );
      expect(t).toContain('Sin fecha');
      expect(t).toContain('City Tour Cartagena');
    });

    it('muchas líneas: pagina sin cortar filas, repite encabezado y numera', async () => {
      const servicios = Array.from({ length: 40 }, (_, i) =>
        servicio({ nombre: `Tour número ${i + 1}` }),
      );
      const d = data({ servicios });
      const pdf = await renderReciboPdf(d, { compress: false });
      const n = paginas(pdf);
      expect(n).toBeGreaterThan(2);
      const t = await textos(d);
      for (let i = 1; i <= 40; i++) expect(t).toContain(`Tour número ${i}`);
      expect(t).toContain(`Página ${n} de ${n}`);
      expect(
        t.filter((x) => x.includes('RECIBO DE CAJA N° 012  ·  continuación'))
          .length,
      ).toBe(n - 1);
      // El encabezado de la tabla se repite en cada página con servicios.
      expect(t.filter((x) => x === 'TOUR / SERVICIO').length).toBeGreaterThan(
        1,
      );
      expect(t).toContain('FIRMA DEL CLIENTE');
    });

    it('ninguna fila queda por debajo del límite del contenido', async () => {
      const spy = jest.spyOn(PDFDocument.prototype, 'text');
      try {
        await renderReciboPdf(
          data({
            servicios: Array.from({ length: 60 }, (_, i) =>
              servicio({ nombre: `Tour ${i}` }),
            ),
          }),
          { compress: false },
        );
        const ys = spy.mock.calls
          .filter((a) => /^Tour \d+$/.test(String(a[0])))
          .map((a) => Number(a[2]));
        expect(ys).toHaveLength(60);
        for (const y of ys) expect(y).toBeLessThan(841.89 - 72);
      } finally {
        spy.mockRestore();
      }
    });

    it('recibo anulado también muestra los servicios', async () => {
      const t = await textos(data({ anulado: true, servicios: [servicio()] }));
      expect(t).toContain('ANULADO');
      expect(t).toContain('City Tour Cartagena');
      expect(t).toContain('RECIBO DE CAJA N° 012  ·  continuación  ·  ANULADO');
    });

    it('la huella cambia si cambian las líneas', () => {
      const base = reciboPdfHash(data({ servicios: [servicio()] }));
      expect(reciboPdfHash(data({ servicios: [servicio()] }))).toBe(base);
      expect(
        reciboPdfHash(
          data({ servicios: [servicio({ horario: '13:00–17:00' })] }),
        ),
      ).not.toBe(base);
      expect(
        reciboPdfHash(data({ servicios: [servicio({ cantidad: 3 })] })),
      ).not.toBe(base);
      expect(reciboPdfHash(data())).not.toBe(base);
    });
  });
});
