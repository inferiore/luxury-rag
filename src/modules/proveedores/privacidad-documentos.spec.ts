import PDFDocument from 'pdfkit';
import { calendarioParaEmail } from '../cotizaciones/calendario/calendario-email';
import { generarCalendario } from '../cotizaciones/calendario/calendario';
import { buildCotizacionEmail } from '../cotizaciones/cotizacion-email.template';
import type { CotizacionItem } from '../cotizaciones/entities/cotizacion-item.entity';
import type { Cotizacion } from '../cotizaciones/entities/cotizacion.entity';
import {
  pdfContentHash,
  renderCotizacionPdf,
} from '../cotizaciones/pdf/cotizacion-pdf.renderer';
import type { CotizacionPago } from '../pagos/entities/cotizacion-pago.entity';
import type { ReciboCaja } from '../pagos/entities/recibo-caja.entity';
import { buildReciboEmail } from '../pagos/recibo/recibo-email.template';
import {
  buildReciboPdfData,
  reciboPdfHash,
  renderReciboPdf,
  serviciosRecibo,
} from '../pagos/recibo/recibo-pdf.renderer';

/**
 * Spec 19: el neto, el operador y la ganancia son internos. Nunca salen en
 * lo que recibe el cliente: PDF de cotización, recibo de caja, emails ni .ics.
 * Se usan montos "raros" para detectarlos en cualquier formato.
 */
const OPERADOR_ID = '9e7c3a51-5d1f-4b2a-8c6e-0f1d2c3b4a59';
const NETO = 43217; // neto unitario
const COBRO = 61357; // lo que cobra el operador
const GANANCIA = 85000 - NETO; // 41.783 por unidad
const GANANCIA_TOTAL = GANANCIA * 2; // 83.566

const PROHIBIDOS = [
  OPERADOR_ID,
  ...[NETO, NETO * 2, COBRO, GANANCIA, GANANCIA_TOTAL].flatMap((n) => [
    String(n),
    n.toLocaleString('es-CO'),
    n.toLocaleString('en-US'),
  ]),
  'neto',
  'Neto',
  'NETO',
  'Operador',
  'operador',
  'Ganancia',
  'ganancia',
];

const item = (over: Partial<CotizacionItem> = {}): CotizacionItem =>
  ({
    id: 'i1',
    orden: 0,
    nombre: 'Tour Islas del Rosario',
    descripcion: null,
    fechaServicio: '2027-01-12',
    horaInicio: '08:00',
    horaFin: '16:00',
    cantidad: 2,
    precioUnitario: 85000,
    subtotal: 170000,
    productoId: 'prod-1',
    producto: {
      lugarEmbarque: 'Muelle La Bodeguita',
      neto: NETO,
      proveedorId: OPERADOR_ID,
      metadata: { includes: { es: ['Almuerzo'], en: [] } },
    },
    proveedorId: OPERADOR_ID,
    netoUnitario: NETO,
    cobroOperador: COBRO,
    cancelado: false,
    ...over,
  }) as CotizacionItem;

const cotizacion = (items: CotizacionItem[] = [item()]): Cotizacion =>
  ({
    id: 'q1',
    numero: 7,
    tipo: 'itinerario',
    moneda: 'COP',
    fechaEmision: '2026-12-31',
    subtotal: 170000,
    descuento: 0,
    total: 170000,
    observaciones: null,
    cliente: {
      nombresApellidos: 'María Gómez',
      tipoIdentificacion: 'CC',
      numeroIdentificacion: '1020',
      telefono: '+57 3001234567',
      email: 'maria@example.com',
      ciudad: 'Bogotá',
    },
    items,
  }) as Cotizacion;

function expectSinDatosInternos(texto: string) {
  for (const prohibido of PROHIBIDOS) {
    expect({ prohibido, aparece: texto.includes(prohibido) }).toEqual({
      prohibido,
      aparece: false,
    });
  }
}

async function textosDibujados(render: () => Promise<Buffer>): Promise<string> {
  const spy = jest.spyOn(PDFDocument.prototype, 'text');
  try {
    const pdf = await render();
    return [
      ...spy.mock.calls.map((a) => String(a[0]).replace(/\u00a0/g, ' ')),
      pdf.toString('latin1'),
    ].join('\n');
  } finally {
    spy.mockRestore();
  }
}

const recibo = {
  numero: 3,
  monto: 170000,
  totalCotizacion: 170000,
  saldoPendiente: 0,
  concepto: 'Pago total del itinerario N.º 007',
  fecha: '2027-01-02',
  anuladoAt: null,
} as ReciboCaja;
const pago = {
  metodo: 'efectivo',
  referencia: null,
  creadoPor: null,
} as unknown as CotizacionPago;

describe('privacidad de los datos del operador (spec 19)', () => {
  it('el PDF de la cotización no dibuja neto, operador ni ganancia', async () => {
    const texto = await textosDibujados(() =>
      renderCotizacionPdf(cotizacion(), { compress: false }),
    );
    expect(texto).toContain('Tour Islas del Rosario');
    expectSinDatosInternos(texto);
  });

  it('la huella del PDF no cambia por los campos internos (no se regenera)', () => {
    const base = pdfContentHash(cotizacion());
    expect(
      pdfContentHash(
        cotizacion([
          item({
            proveedorId: null,
            netoUnitario: 1,
            cobroOperador: null,
            cancelado: true,
          }),
        ]),
      ),
    ).toBe(base);
  });

  it('el recibo de caja (datos, huella y PDF) no incluye neto, operador ni ganancia', async () => {
    const servicios = serviciosRecibo([item()]);
    expect(Object.keys(servicios[0]).sort()).toEqual([
      'cantidad',
      'embarque',
      'fecha',
      'horario',
      'nombre',
    ]);
    const data = buildReciboPdfData(recibo, pago, cotizacion());
    expectSinDatosInternos(JSON.stringify(data));
    const otraVenta = buildReciboPdfData(
      recibo,
      pago,
      cotizacion([
        item({ netoUnitario: 1, cobroOperador: 0, proveedorId: null }),
      ]),
    );
    expect(reciboPdfHash(otraVenta)).toBe(reciboPdfHash(data));
    const texto = await textosDibujados(() =>
      renderReciboPdf(data, { compress: false }),
    );
    expect(texto).toContain('Tour Islas del Rosario');
    expectSinDatosInternos(texto);
  });

  it('los emails de cotización y de recibo no los mencionan', () => {
    const cot = cotizacion();
    const calendario = calendarioParaEmail(cot);
    const emailCot = buildCotizacionEmail(cot, calendario?.seccion);
    const emailRecibo = buildReciboEmail(recibo, cot, calendario?.seccion);
    for (const email of [emailCot, emailRecibo]) {
      expectSinDatosInternos(`${email.subject}\n${email.html}\n${email.text}`);
    }
  });

  it('el .ics del itinerario no los incluye', () => {
    const calendario = generarCalendario(
      cotizacion(),
      new Date('2027-01-01T00:00:00Z'),
    );
    expect(calendario).not.toBeNull();
    const ics = calendario!.content.toString('utf8');
    expect(ics).toContain('Tour Islas del Rosario');
    expectSinDatosInternos(ics);
  });
});
