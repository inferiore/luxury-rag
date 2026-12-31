import PDFDocument from 'pdfkit';
import type { CotizacionItem } from '../entities/cotizacion-item.entity';
import type { Cotizacion } from '../entities/cotizacion.entity';
import {
  cotizacionPdfFilename,
  etiquetaTipo,
  formatFechaLarga,
  loadPdfAssets,
  pdfContentHash,
  rangoFechasViaje,
  renderCotizacionPdf,
} from './cotizacion-pdf.renderer';

const item = (over: Partial<CotizacionItem> = {}): CotizacionItem =>
  ({
    orden: 0,
    nombre: 'Pao Pao',
    descripcion: null,
    fechaServicio: '2027-01-12',
    cantidad: 2,
    precioUnitario: 390000,
    subtotal: 780000,
    producto: {
      lugarEmbarque: 'Muelle La Bodeguita · Puerta #3',
      metadata: { includes: { es: ['Cóctel de bienvenida'], en: [] } },
    },
    ...over,
  }) as CotizacionItem;

const cotizacion = (over: Partial<Cotizacion> = {}): Cotizacion =>
  ({
    id: 'q1',
    numero: 7,
    tipo: 'cotizacion',
    moneda: 'COP',
    fechaEmision: '2026-12-31',
    subtotal: 1040000,
    descuento: 100000,
    total: 940000,
    observaciones: 'Anticipo del 50% para confirmar',
    cliente: {
      nombresApellidos: 'María Gómez',
      tipoIdentificacion: 'CC',
      numeroIdentificacion: '1020',
      telefono: '+57 300 123 4567',
      email: 'maria@example.com',
      ciudad: 'Bogotá',
    },
    items: [
      item(),
      item({
        orden: 1,
        nombre: 'Tour Bahía',
        fechaServicio: '2027-01-10',
        precioUnitario: 130000,
        subtotal: 260000,
        descripcion: 'Salida 9:00 a. m.',
      }),
    ],
    ...over,
  }) as Cotizacion;

/** Textos que el layout dibuja (pdfkit codifica el texto con glifos). */
async function textosDibujados(c: Cotizacion): Promise<string[]> {
  const spy = jest.spyOn(PDFDocument.prototype, 'text');
  try {
    await renderCotizacionPdf(c, { compress: false });
    return spy.mock.calls.map((args) => String(args[0]));
  } finally {
    spy.mockRestore();
  }
}

const paginas = (pdf: Buffer) =>
  (pdf.toString('latin1').match(/\/Type \/Page\b/g) ?? []).length;

describe('cotizacion-pdf.renderer', () => {
  it('genera un PDF válido con metadatos', async () => {
    const pdf = await renderCotizacionPdf(cotizacion(), { compress: false });
    expect(Buffer.isBuffer(pdf)).toBe(true);
    expect(pdf.subarray(0, 4).toString()).toBe('%PDF');
    // El título del documento va como texto PDF (UTF-16 en hex o literal).
    expect(pdf.toString('latin1')).toContain('/Author');
    expect(paginas(pdf)).toBe(1);
  });

  it('comprime por defecto', async () => {
    const pdf = await renderCotizacionPdf(cotizacion());
    expect(pdf.toString('latin1')).toContain('/FlateDecode');
  });

  it('dibuja encabezado, cliente, líneas, totales y observaciones', async () => {
    const textos = await textosDibujados(cotizacion());
    expect(textos).toEqual(
      expect.arrayContaining([
        'LUXURY HORIZON',
        'COTIZACIÓN',
        'N° 007',
        'Fecha: 31 de diciembre de 2026',
        'María Gómez',
        'CC 1020',
        'maria@example.com',
        'Pao Pao',
        'Tour Bahía',
        'Salida 9:00 a. m.',
        'Vigencia: 48 horas desde la fecha de emisión',
        'Anticipo del 50% para confirmar',
        'TOTAL COP',
      ]),
    );
    const plano = textos.join('|').replace(/\u00a0/g, ' ');
    expect(plano).toContain('$ 940.000');
    expect(plano).toContain('– $ 100.000');
    // En cotización no se muestran embarque ni "incluye".
    expect(plano).not.toContain('Embarque: ');
    expect(plano).not.toContain('Cóctel de bienvenida');
  });

  it('sin descuento ni observaciones omite esas secciones', async () => {
    const textos = await textosDibujados(
      cotizacion({ descuento: 0, observaciones: null }),
    );
    expect(textos).not.toContain('Descuento');
    expect(textos).not.toContain('OBSERVACIONES');
  });

  it('itinerario: ordena por fecha e incluye embarque e "incluye"', async () => {
    const textos = await textosDibujados(cotizacion({ tipo: 'itinerario' }));
    expect(textos).toEqual(
      expect.arrayContaining([
        'ITINERARIO',
        'Embarque: ',
        'Muelle La Bodeguita · Puerta #3',
        'Incluye:',
        'Cóctel de bienvenida',
      ]),
    );
    expect(textos.indexOf('Tour Bahía')).toBeLessThan(
      textos.indexOf('Pao Pao'),
    );
    expect(
      textos.some((t) => t.startsWith('Fechas del viaje: 10 de ene')),
    ).toBe(true);
  });

  it('pagina cuando hay muchas líneas y repite el encabezado de la tabla', async () => {
    const muchas = Array.from({ length: 40 }, (_, i) =>
      item({ orden: i, nombre: `Tour ${i}`, fechaServicio: null }),
    );
    const c = cotizacion({ items: muchas });
    const textos = await textosDibujados(c);
    const pdf = await renderCotizacionPdf(c, { compress: false });
    const n = paginas(pdf);
    expect(n).toBeGreaterThan(1);
    expect(textos.filter((t) => t === 'TOUR / SERVICIO').length).toBe(n);
    expect(textos).toContain(`Página ${n} de ${n}`);
    expect(textos.filter((t) => /^Tour \d+$/.test(t))).toHaveLength(40);
  });

  it('sin líneas ni cliente no falla', async () => {
    const pdf = await renderCotizacionPdf(
      cotizacion({ items: [], cliente: undefined }),
    );
    expect(pdf.subarray(0, 4).toString()).toBe('%PDF');
  });

  it('cotizacionPdfFilename y etiquetaTipo según tipo y número', () => {
    expect(cotizacionPdfFilename({ tipo: 'cotizacion', numero: 7 })).toBe(
      'Cotizacion-007.pdf',
    );
    expect(cotizacionPdfFilename({ tipo: 'itinerario', numero: 1234 })).toBe(
      'Itinerario-1234.pdf',
    );
    expect(etiquetaTipo({ tipo: 'itinerario' })).toBe('Itinerario');
    expect(etiquetaTipo({ tipo: 'cotizacion' })).toBe('Cotización');
  });

  it('formatFechaLarga no se corre de día por zona horaria', () => {
    expect(formatFechaLarga('2027-01-01')).toBe('1 de enero de 2027');
    expect(formatFechaLarga(null)).toBe('');
    expect(formatFechaLarga('basura')).toBe('basura');
  });

  it('rangoFechasViaje', () => {
    expect(rangoFechasViaje([])).toBeNull();
    expect(rangoFechasViaje([item({ fechaServicio: null })])).toBeNull();
    expect(rangoFechasViaje([item({ fechaServicio: '2027-01-10' })])).toBe(
      '10 de enero de 2027',
    );
    const mismoAnio = rangoFechasViaje([
      item({ fechaServicio: '2027-01-14' }),
      item({ fechaServicio: '2027-01-10' }),
    ]);
    expect(mismoAnio).toMatch(/^10 de ene\.? – 14 de ene\.? de 2027$/);
    const otroAnio = rangoFechasViaje([
      item({ fechaServicio: '2026-12-30' }),
      item({ fechaServicio: '2027-01-02' }),
    ]);
    expect(otroAnio).toMatch(/^30 de dic\.? de 2026 – 2 de ene\.? de 2027$/);
  });

  it('pdfContentHash cambia con el contenido y es estable si no cambia', () => {
    const base = pdfContentHash(cotizacion());
    expect(base).toMatch(/^[0-9a-f]{64}$/);
    expect(pdfContentHash(cotizacion())).toBe(base);
    expect(pdfContentHash(cotizacion({ total: 1 }))).not.toBe(base);
    expect(pdfContentHash(cotizacion({ tipo: 'itinerario' }))).not.toBe(base);
    const otroCliente = cotizacion();
    otroCliente.cliente!.telefono = '+57 1';
    expect(pdfContentHash(otroCliente)).not.toBe(base);
    expect(
      pdfContentHash(cotizacion({ items: [], cliente: undefined })),
    ).toMatch(/^[0-9a-f]{64}$/);
  });

  it('pdfContentHash cambia si cambia el horario de una línea (spec 16)', () => {
    const base = pdfContentHash(cotizacion());
    expect(
      pdfContentHash(cotizacion({ items: [item({ horaInicio: '08:00' })] })),
    ).not.toBe(pdfContentHash(cotizacion({ items: [item()] })));
    expect(
      pdfContentHash(
        cotizacion({
          items: [item({ horaInicio: '08:00', horaFin: '12:00' })],
        }),
      ),
    ).not.toBe(
      pdfContentHash(
        cotizacion({
          items: [item({ horaInicio: '08:00', horaFin: '11:00' })],
        }),
      ),
    );
    expect(base).toMatch(/^[0-9a-f]{64}$/);
  });

  it('dibuja el horario de la línea bajo la fecha (spec 16)', async () => {
    const textos = await textosDibujados(
      cotizacion({
        items: [
          item({ nombre: 'City Tour', horaInicio: '08:00', horaFin: '12:00' }),
          item({
            orden: 1,
            nombre: 'City Tour',
            horaInicio: '13:00',
            horaFin: '17:00',
          }),
          item({
            orden: 2,
            nombre: 'Sin fecha',
            fechaServicio: null,
            horaInicio: '07:30',
          }),
        ],
      }),
    );
    expect(textos).toEqual(
      expect.arrayContaining(['8:00–12:00', '13:00–17:00', 'desde 7:30']),
    );
  });

  it('loadPdfAssets lee fuentes y logo una sola vez', () => {
    const a = loadPdfAssets();
    expect(loadPdfAssets()).toBe(a);
    expect(Object.keys(a.fonts)).toHaveLength(5);
    // JPEG empieza con FF D8.
    expect(a.logo.subarray(0, 2)).toEqual(Buffer.from([0xff, 0xd8]));
  });

  describe('firma de quien elaboró (spec 18)', () => {
    // PNG real de 1×1 px.
    const PNG = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
      'base64',
    );
    const elaborado = {
      nombre: 'Eder Prueba',
      firma: { mime: 'image/png' as const, content: PNG, huella: 'h1' },
    };

    it('pone el nombre en ELABORADO POR y dibuja la imagen sobre la línea', async () => {
      const textSpy = jest.spyOn(PDFDocument.prototype, 'text');
      const imageSpy = jest.spyOn(PDFDocument.prototype, 'image');
      try {
        const pdf = await renderCotizacionPdf(cotizacion(), {
          compress: false,
          elaborado,
        });
        expect(textSpy.mock.calls.map((a) => String(a[0]))).toContain(
          'Eder Prueba',
        );
        const firmas = imageSpy.mock.calls.filter((a) => a[0] === PNG);
        expect(firmas).toHaveLength(1);
        expect(firmas[0][3]).toMatchObject({ fit: [expect.any(Number), 40] });
        expect(pdf.toString('latin1')).toContain('/Subtype /Image');
      } finally {
        textSpy.mockRestore();
        imageSpy.mockRestore();
      }
    });

    it('sin elaborado conserva "Luxury Horizon"; una imagen corrupta no rompe el PDF', async () => {
      expect(await textosDibujados(cotizacion())).toContain('Luxury Horizon');
      const pdf = await renderCotizacionPdf(cotizacion(), {
        elaborado: {
          nombre: 'Eder',
          firma: { ...elaborado.firma, content: Buffer.from('no-es-png') },
        },
      });
      expect(pdf.subarray(0, 4).toString()).toBe('%PDF');
    });

    it('la huella cambia con el nombre o la firma', () => {
      const base = pdfContentHash(cotizacion(), elaborado);
      expect(pdfContentHash(cotizacion(), elaborado)).toBe(base);
      expect(pdfContentHash(cotizacion())).not.toBe(base);
      expect(
        pdfContentHash(cotizacion(), {
          ...elaborado,
          firma: { ...elaborado.firma, huella: 'h2' },
        }),
      ).not.toBe(base);
      expect(
        pdfContentHash(cotizacion(), { ...elaborado, nombre: 'Otro' }),
      ).not.toBe(base);
    });
  });
});
