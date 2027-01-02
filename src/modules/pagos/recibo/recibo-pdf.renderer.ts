import { createHash } from 'crypto';
import PDFDocument from 'pdfkit';
import {
  formatFecha,
  formatMoney,
  formatNumero,
} from '../../cotizaciones/cotizacion-email.template';
import type { Cotizacion } from '../../cotizaciones/entities/cotizacion.entity';
import type { CotizacionItem } from '../../cotizaciones/entities/cotizacion-item.entity';
import { textoHorario } from '../../productos/horario';
import {
  AGENCIA,
  CW,
  drawEncabezado,
  drawSegments,
  formatFechaLarga,
  M,
  PAGE_H,
  PAGE_W,
  PDF_COLORS as C,
  registerPdfFonts,
  setFont,
  textLine,
  type FontName,
} from '../../cotizaciones/pdf/pdf-common';
import type {
  CotizacionPago,
  MetodoPago,
} from '../entities/cotizacion-pago.entity';
import type { ReciboCaja } from '../entities/recibo-caja.entity';
import { numeroALetras } from '../numero-a-letras';
import { dibujarFirma, FIRMA_ALTO } from '../../cotizaciones/pdf/firma-pdf';
import type { FirmaUsuario } from '../../usuarios/firma-imagen';

/**
 * PDF del recibo de caja (spec 14) con pdfkit. Replica el diseño de
 * website/recibo-pago.html (repo del sitio) con la misma paleta, fuentes y
 * encabezado que el PDF de cotizaciones: sello PAGADO (o ANULADO), datos
 * del cliente, "recibimos de … la suma de" en letras, detalle, totales con
 * saldo pendiente, método de pago, firmas y pie. Desde la página 2, anexo
 * "Servicios / Itinerario" con los tours de la cotización (sin precios),
 * paginado sin cortar filas (mismo criterio que el PDF de cotización).
 *
 * Subir RECIBO_TEMPLATE_VERSION cuando cambie el diseño: invalida la huella
 * de los PDFs guardados y se regeneran en la próxima descarga.
 */
export const RECIBO_TEMPLATE_VERSION = 3;

/** Una línea de la sección "Servicios / Itinerario" (sin precios: el recibo no es factura). */
export interface ServicioRecibo {
  /** 'YYYY-MM-DD' o null. */
  fecha: string | null;
  /** '8:00–12:00', 'desde 7:30' o null. */
  horario: string | null;
  nombre: string;
  cantidad: number;
  embarque: string | null;
}

/** Todo lo que se dibuja en el recibo (y nada más: es la base de la huella). */
export interface ReciboPdfData {
  numero: number;
  fecha: string;
  concepto: string;
  monto: number;
  totalCotizacion: number;
  saldoPendiente: number;
  moneda: string;
  metodo: MetodoPago;
  referencia: string | null;
  anulado: boolean;
  /** 'Cotización N.º 007' / 'Itinerario N.º 007'. */
  documento: string;
  cliente: {
    nombre: string;
    identificacion: string;
    telefono: string;
    email: string | null;
    ciudad: string | null;
  } | null;
  elaboradoPor: string | null;
  /** Spec 18: huella de la firma de quien registró el pago (la imagen va en las opciones). */
  firmaHuella: string | null;
  /**
   * Tours de la cotización ordenados por fecha y hora. A diferencia de los
   * montos (foto del momento de emisión), se leen de la cotización actual.
   */
  servicios: ServicioRecibo[];
}

/**
 * Líneas de la cotización para el recibo: por fecha (sin fecha al final),
 * luego por hora de inicio y luego por el orden de la cotización: el orden de
 * `ordenarItems` (fecha, orden) más la hora, igual que los eventos del .ics.
 */
export function serviciosRecibo(items: CotizacionItem[]): ServicioRecibo[] {
  return [...items]
    .sort(
      (a, b) =>
        (a.fechaServicio ?? '9999-99-99').localeCompare(
          b.fechaServicio ?? '9999-99-99',
        ) ||
        (a.horaInicio ?? '').localeCompare(b.horaInicio ?? '') ||
        a.orden - b.orden,
    )
    .map((item) => ({
      fecha: item.fechaServicio ?? null,
      horario: textoHorario(item.horaInicio, item.horaFin),
      nombre: item.nombre,
      cantidad: item.cantidad,
      embarque: item.producto?.lugarEmbarque ?? null,
    }));
}

export function buildReciboPdfData(
  recibo: ReciboCaja,
  pago: Pick<CotizacionPago, 'metodo' | 'referencia' | 'creadoPor'>,
  cotizacion: Cotizacion,
  firma: FirmaUsuario | null = null,
): ReciboPdfData {
  const cliente = cotizacion.cliente;
  const etiqueta =
    cotizacion.tipo === 'itinerario' ? 'Itinerario' : 'Cotización';
  return {
    numero: recibo.numero,
    fecha: recibo.fecha,
    concepto: recibo.concepto,
    monto: recibo.monto,
    totalCotizacion: recibo.totalCotizacion,
    saldoPendiente: recibo.saldoPendiente,
    moneda: cotizacion.moneda || 'COP',
    metodo: pago.metodo,
    referencia: pago.referencia ?? null,
    anulado: Boolean(recibo.anuladoAt),
    documento: `${etiqueta} N.º ${formatNumero(cotizacion.numero)}`,
    cliente: cliente
      ? {
          nombre: cliente.nombresApellidos,
          identificacion: `${cliente.tipoIdentificacion} ${cliente.numeroIdentificacion}`,
          telefono: cliente.telefono,
          email: cliente.email ?? null,
          ciudad: cliente.ciudad ?? null,
        }
      : null,
    elaboradoPor: pago.creadoPor?.nombre ?? null,
    firmaHuella: firma?.huella ?? null,
    servicios: serviciosRecibo(cotizacion.items ?? []),
  };
}

/** `Recibo-012.pdf`. */
export function reciboPdfFilename(numero: number): string {
  return `Recibo-${formatNumero(numero)}.pdf`;
}

/** Huella (sha256) del contenido del recibo y la versión de la plantilla. */
export function reciboPdfHash(data: ReciboPdfData): string {
  return createHash('sha256')
    .update(JSON.stringify({ v: RECIBO_TEMPLATE_VERSION, ...data }))
    .digest('hex');
}

export interface RenderReciboOptions {
  /** false solo en pruebas, para inspeccionar el PDF como texto. */
  compress?: boolean;
  /** Spec 18: imagen de la firma de quien registró el pago. */
  firma?: Buffer | null;
}

export function renderReciboPdf(
  data: ReciboPdfData,
  options: RenderReciboOptions = {},
): Promise<Buffer> {
  return new Promise<Buffer>((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      margins: { top: M, bottom: 0, left: M, right: M },
      bufferPages: true,
      compress: options.compress ?? true,
      lang: 'es-CO',
      info: {
        Title: `Recibo de caja N.º ${formatNumero(data.numero)} — Luxury Horizon`,
        Author: 'Luxury Horizon',
        Subject: data.cliente?.nombre ?? 'Recibo de caja',
        Creator: 'Luxury Horizon',
      },
    });
    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
    try {
      new ReciboPdfLayout(doc, data, options.firma ?? null).draw();
      doc.end();
    } catch (error) {
      reject(error instanceof Error ? error : new Error(String(error)));
    }
  });
}

/** Píldoras de método de pago (la del pago queda resaltada). */
const PILDORAS: { metodo: MetodoPago; label: string }[] = [
  { metodo: 'efectivo', label: 'Efectivo' },
  { metodo: 'transferencia', label: 'Transferencia bancaria' },
  { metodo: 'bold', label: 'Bold · Tarjeta / PSE' },
  { metodo: 'otro', label: 'Otro' },
];

const COLS = [
  { label: 'Concepto', width: 0, align: 'left' },
  { label: 'Fecha de pago', width: 112, align: 'left' },
  { label: 'Referencia', width: 110, align: 'left' },
  { label: 'Valor', width: 96, align: 'right' },
] as const;
const PAD_X = 10;
const PAD_Y = 10;

/** Columnas de "Servicios / Itinerario" (sin valores: el recibo no es factura). */
const SERV_COLS = [
  { label: 'Fecha y horario', width: 150, align: 'left' },
  { label: 'Tour / Servicio', width: 0, align: 'left' },
  { label: 'Cant.', width: 46, align: 'center' },
] as const;
const SERV_PAD_X = 8;
const SERV_PAD_Y = 5;
const SERV_HEAD_H = 18;
/** Límite inferior del contenido: debajo va el pie de página. */
const CONTENT_BOTTOM = PAGE_H - 72;

class ReciboPdfLayout {
  private y = M;

  constructor(
    private readonly doc: PDFKit.PDFDocument,
    private readonly data: ReciboPdfData,
    private readonly firma: Buffer | null,
  ) {
    registerPdfFonts(doc);
  }

  draw(): void {
    this.y = drawEncabezado(this.doc, {
      titulo: 'RECIBO DE CAJA',
      numero: formatNumero(this.data.numero),
      fecha: this.data.fecha,
    });
    this.drawSello();
    this.drawCliente();
    this.drawRecibimos();
    this.drawDetalle();
    this.drawTotales();
    this.drawMetodo();
    this.drawAnulado();
    this.drawFirmas();
    this.drawServicios();
    this.drawFooters();
  }

  private font(name: FontName, size: number, color: string): void {
    setFont(this.doc, name, size, color);
  }

  private money(value: number): string {
    return formatMoney(value, this.data.moneda);
  }

  private sectionTitle(text: string): void {
    this.font('negrita', 7, C.golden);
    textLine(this.doc, text.toUpperCase(), M, this.y, {
      characterSpacing: 1.8,
    });
    this.y += 14;
  }

  /** Pasa de página si no cabe `height`; devuelve true si agregó una. */
  private ensureSpace(height: number): boolean {
    if (this.y + height <= CONTENT_BOTTOM) return false;
    this.doc.addPage();
    this.drawCompactHeader();
    return true;
  }

  /** Banda reducida para las páginas siguientes (como en el PDF de cotización). */
  private drawCompactHeader(): void {
    const { doc } = this;
    const bandH = 40;
    doc.rect(0, 0, PAGE_W, bandH).fill(C.midnight);
    doc.rect(0, bandH, PAGE_W, 2).fill(C.golden);
    this.font('titulo', 13, C.golden);
    textLine(doc, AGENCIA.nombre, M, 13, { characterSpacing: 2 });
    this.font('negrita', 8, C.white);
    const anulado = this.data.anulado ? '  ·  ANULADO' : '';
    textLine(
      doc,
      `RECIBO DE CAJA N° ${formatNumero(this.data.numero)}  ·  continuación${anulado}`,
      M,
      16,
      { width: CW, align: 'right' },
    );
    this.y = bandH + 2 + 20;
  }

  /** Sello girado como en el recibo del sitio: PAGADO (verde) o ANULADO (rojo). */
  private drawSello(): void {
    const { doc } = this;
    const texto = this.data.anulado ? 'ANULADO' : 'PAGADO';
    const color = this.data.anulado ? C.red : C.green;
    this.font('titulo', 18, color);
    const w = doc.widthOfString(texto, { characterSpacing: 4 }) + 40;
    const h = 32;
    const x = PAGE_W - M - w - 6;
    const y = this.y - 4;
    doc.save();
    doc.opacity(0.88);
    doc.rotate(-4, { origin: [x + w / 2, y + h / 2] });
    doc.rect(x, y, w, h).lineWidth(2.4).strokeColor(color).stroke();
    this.font('titulo', 18, color);
    textLine(doc, texto, x, y + 7, {
      width: w,
      align: 'center',
      characterSpacing: 4,
    });
    doc.restore();
    this.y += h + 16;
  }

  private drawCliente(): void {
    const { doc } = this;
    const cliente = this.data.cliente;
    this.sectionTitle('Información del cliente');
    const campos: [string, string | null | undefined][] = [
      ['Cliente / Nombre', cliente?.nombre],
      ['Identificación', cliente?.identificacion],
      ['Teléfono / WhatsApp', cliente?.telefono],
      ['Correo electrónico', cliente?.email],
      ['Ciudad', cliente?.ciudad],
      ['Documento', this.data.documento],
    ];
    const padX = 16;
    const padY = 12;
    const rowH = 32;
    const cols = 3;
    const gap = 18;
    const colW = (CW - padX * 2 - gap * (cols - 1)) / cols;
    const rows = Math.ceil(campos.length / cols);
    const boxH = padY * 2 + rows * rowH - 6;
    doc
      .roundedRect(M, this.y, CW, boxH, 4)
      .lineWidth(0.8)
      .fillAndStroke(C.soft, C.border);
    campos.forEach(([label, valor], i) => {
      const x = M + padX + (i % cols) * (colW + gap);
      const y = this.y + padY + Math.floor(i / cols) * rowH;
      this.font('texto', 6.4, C.label);
      textLine(doc, label.toUpperCase(), x, y, { characterSpacing: 0.9 });
      this.font('medio', 9, valor ? C.text : C.label);
      textLine(doc, valor || '—', x, y + 11, {
        width: colW,
        height: 12,
        ellipsis: true,
      });
    });
    this.y += boxH + 20;
  }

  /** "Recibimos de … la suma de: <LETRAS> (valor)". */
  private drawRecibimos(): void {
    const { doc } = this;
    const padX = 16;
    const padY = 12;
    const width = CW - padX * 2 - 3;
    const letras = numeroALetras(this.data.monto);
    const nombre = this.data.cliente?.nombre ?? 'el cliente';
    this.font('titulo', 13, C.midnight);
    const letrasH = doc.heightOfString(letras, { width, lineGap: 1 });
    const boxH = padY * 2 + 16 + letrasH + 4 + 12;

    doc.rect(M, this.y, CW, boxH).fill(C.soft);
    doc.rect(M, this.y, 3, boxH).fill(C.golden);
    const x = M + 3 + padX;
    let y = this.y + padY;
    drawSegments(
      doc,
      [
        ['Recibimos de ', 'texto', C.body],
        [nombre, 'negrita', C.midnight],
        [' la suma de:', 'texto', C.body],
      ],
      x,
      y,
      8.8,
    );
    y += 16;
    this.font('titulo', 13, C.midnight);
    doc.text(letras, x, y, { width, lineGap: 1 });
    y = doc.y + 4;
    this.font('negrita', 9.4, C.goldenDark);
    textLine(doc, `(${this.money(this.data.monto)})`, x, y);
    this.y += boxH + 20;
  }

  private drawDetalle(): void {
    const { doc } = this;
    this.sectionTitle('Detalle del pago');
    const fijo = COLS.reduce((s, c) => s + c.width, 0);
    const widths = COLS.map((c) => (c.width === 0 ? CW - fijo : c.width));
    const xs: number[] = [];
    widths.reduce((x, w) => {
      xs.push(x);
      return x + w;
    }, M);

    const headH = 22;
    doc.rect(M, this.y, CW, headH).fill(C.midnight);
    this.font('negrita', 6.6, C.golden);
    COLS.forEach((col, i) => {
      textLine(doc, col.label.toUpperCase(), xs[i] + PAD_X, this.y + 8, {
        width: widths[i] - PAD_X * 2,
        align: col.align,
        characterSpacing: 1.1,
      });
    });
    this.y += headH;

    const conceptoW = widths[0] - PAD_X * 2;
    const refW = widths[2] - PAD_X * 2;
    const referencia = this.data.referencia || '—';
    this.font('medio', 9, C.midnight);
    const conceptoH = doc.heightOfString(this.data.concepto, {
      width: conceptoW,
    });
    this.font('texto', 8.2, C.body);
    const refH = doc.heightOfString(referencia, { width: refW });
    const rowH = Math.max(conceptoH, refH, 12) + PAD_Y * 2;
    const top = this.y + PAD_Y;

    this.font('medio', 9, C.midnight);
    doc.text(this.data.concepto, xs[0] + PAD_X, top, { width: conceptoW });
    this.font('texto', 8.2, C.body);
    textLine(doc, formatFechaLarga(this.data.fecha), xs[1] + PAD_X, top + 1, {
      width: widths[1] - PAD_X * 2,
    });
    doc.text(referencia, xs[2] + PAD_X, top + 1, { width: refW });
    this.font('medio', 9, C.text);
    textLine(doc, this.money(this.data.monto), xs[3] + PAD_X, top + 1, {
      width: widths[3] - PAD_X * 2,
      align: 'right',
    });
    this.y += rowH;
    doc
      .moveTo(M, this.y)
      .lineTo(M + CW, this.y)
      .lineWidth(0.8)
      .strokeColor(C.border)
      .stroke();
    this.y += 12;
  }

  private drawTotales(): void {
    const { doc, data } = this;
    const boxW = 300;
    const x = PAGE_W - M - boxW;
    const anterior = Math.max(
      0,
      data.totalCotizacion - data.saldoPendiente - data.monto,
    );
    const fila = (label: string, valor: string) => {
      this.font('texto', 9, '#555555');
      textLine(doc, label, x, this.y, { width: 150, align: 'right' });
      textLine(doc, valor, x + 160, this.y, {
        width: boxW - 176,
        align: 'right',
      });
      this.y += 16;
    };
    fila('Valor total', this.money(data.totalCotizacion));
    if (anterior > 0) fila('Pagado anteriormente', this.money(anterior));

    this.y += 4;
    const h = 28;
    doc.roundedRect(x, this.y, boxW, h, 3).fill(C.midnight);
    this.font('negrita', 9, C.golden);
    textLine(doc, 'TOTAL PAGADO', x, this.y + 9.5, {
      width: 150,
      align: 'right',
      characterSpacing: 1.2,
    });
    this.font('negrita', 12, C.white);
    textLine(doc, this.money(data.monto), x + 160, this.y + 7.5, {
      width: boxW - 176,
      align: 'right',
    });
    this.y += h + 8;

    const saldo = Math.max(0, data.saldoPendiente);
    this.font('negrita', 9.4, saldo > 0 ? C.goldenDark : C.green);
    textLine(doc, 'Saldo pendiente', x, this.y, { width: 150, align: 'right' });
    textLine(
      doc,
      saldo > 0 ? this.money(saldo) : `${this.money(0)} · Pagado`,
      x + 160,
      this.y,
      { width: boxW - 176, align: 'right' },
    );
    this.y += 24;
  }

  private drawMetodo(): void {
    const { doc } = this;
    this.sectionTitle('Método de pago');
    let x = M;
    const h = 20;
    for (const { metodo, label } of PILDORAS) {
      const activo = metodo === this.data.metodo;
      this.font('negrita', 7.6, activo ? C.white : C.golden);
      const w = doc.widthOfString(label, { characterSpacing: 0.8 }) + 28;
      doc.roundedRect(x, this.y, w, h, h / 2).lineWidth(1.1);
      if (activo) doc.fillAndStroke(C.golden, C.golden);
      else doc.strokeColor(C.golden).stroke();
      this.font('negrita', 7.6, activo ? C.white : C.golden);
      textLine(doc, label, x + 14, this.y + 6, { characterSpacing: 0.8 });
      x += w + 10;
    }
    this.y += h + 18;
  }

  private drawAnulado(): void {
    if (!this.data.anulado) return;
    const { doc } = this;
    const h = 30;
    doc.rect(M, this.y, CW, h).fill('#fdecea');
    doc.rect(M, this.y, 3, h).fill(C.red);
    this.font('negrita', 8.6, C.red);
    textLine(
      doc,
      'Este recibo fue ANULADO y no es válido como comprobante de pago.',
      M + 19,
      this.y + 10.5,
    );
    this.y += h + 10;
  }

  /** Ancho útil de cada columna de servicios y su x inicial. */
  private servCols(): { x: number[]; w: number[] } {
    const fijo = SERV_COLS.reduce((s, c) => s + c.width, 0);
    const w = SERV_COLS.map((c) => (c.width === 0 ? CW - fijo : c.width));
    const x: number[] = [];
    w.reduce((acc, ancho) => {
      x.push(acc);
      return acc + ancho;
    }, M);
    return { x, w };
  }

  private drawServiciosHeader(): void {
    const { doc } = this;
    const { x, w } = this.servCols();
    doc.rect(M, this.y, CW, SERV_HEAD_H).fill(C.midnight);
    this.font('negrita', 6.4, C.golden);
    SERV_COLS.forEach((col, i) => {
      textLine(doc, col.label.toUpperCase(), x[i] + SERV_PAD_X, this.y + 6, {
        width: w[i] - SERV_PAD_X * 2,
        align: col.align,
        characterSpacing: 1.1,
      });
    });
    this.y += SERV_HEAD_H;
  }

  /** Alto de una fila: nombre (puede partirse) + embarque opcional. */
  private servicioRowHeight(s: ServicioRecibo): number {
    const { doc } = this;
    const nombreW = this.servCols().w[1] - SERV_PAD_X * 2;
    this.font('medio', 8.4, C.midnight);
    let h = doc.heightOfString(s.nombre, { width: nombreW });
    if (s.embarque) {
      this.font('texto', 7.2, C.body);
      h +=
        1 + doc.heightOfString(`Embarque: ${s.embarque}`, { width: nombreW });
    }
    return Math.max(h, 10) + SERV_PAD_Y * 2;
  }

  private drawServicioRow(s: ServicioRecibo, h: number, last: boolean): void {
    const { doc } = this;
    const { x, w } = this.servCols();
    const top = this.y + SERV_PAD_Y;
    const nombreW = w[1] - SERV_PAD_X * 2;

    // Fecha y horario en una sola línea: "dom, 10 ene 2027  8:00–12:00".
    const fecha = formatFecha(s.fecha) || 'Sin fecha';
    this.font('texto', 7.6, s.fecha ? C.body : C.label);
    textLine(doc, fecha, x[0] + SERV_PAD_X, top + 1);
    if (s.horario) {
      const fx = x[0] + SERV_PAD_X + doc.widthOfString(fecha) + 6;
      this.font('medio', 7.6, C.golden);
      textLine(doc, s.horario, fx, top + 1);
    }

    this.font('medio', 8.4, C.midnight);
    doc.text(s.nombre, x[1] + SERV_PAD_X, top, { width: nombreW });
    if (s.embarque) {
      const sy = doc.y + 1;
      this.font('negrita', 7.2, C.body);
      doc.text('Embarque: ', x[1] + SERV_PAD_X, sy, {
        width: nombreW,
        continued: true,
      });
      this.font('texto', 7.2, C.body);
      doc.text(s.embarque);
    }

    this.font('texto', 8.4, C.body);
    textLine(doc, String(s.cantidad), x[2] + SERV_PAD_X, top + 0.5, {
      width: w[2] - SERV_PAD_X * 2,
      align: 'center',
    });

    this.y += h;
    doc
      .moveTo(M, this.y)
      .lineTo(M + CW, this.y)
      .lineWidth(last ? 0.8 : 0.6)
      .strokeColor(last ? C.border : C.rowBorder)
      .stroke();
  }

  /**
   * Anexo "Servicios / Itinerario" desde la página 2: la página 1 queda como
   * el recibo de siempre (completo y firmado) y los tours de la cotización
   * (fecha, horario, nombre, cantidad y embarque, sin precios) van después.
   * Nunca corta una fila: si no cabe, sigue en otra página con el encabezado
   * de la tabla repetido. Sin líneas no se agrega la página.
   */
  private drawServicios(): void {
    const servicios = this.data.servicios ?? [];
    if (!servicios.length) return;
    const { doc } = this;
    doc.addPage();
    this.drawCompactHeader();
    this.sectionTitle('Servicios / Itinerario');
    this.font('texto', 8, C.muted);
    textLine(
      doc,
      `Anexo al recibo de caja N.º ${formatNumero(this.data.numero)} · ${this.data.documento}`,
      M,
      this.y - 2,
    );
    this.y += 16;
    this.drawServiciosHeader();
    servicios.forEach((s, i) => {
      const h = this.servicioRowHeight(s);
      if (this.ensureSpace(h)) this.drawServiciosHeader();
      this.drawServicioRow(s, h, i === servicios.length - 1);
    });
  }

  private drawFirmas(): void {
    const { doc } = this;
    // Las firmas van al pie del contenido, como en el recibo del sitio.
    // Con firma se deja espacio para la imagen sobre la línea.
    const espacio = this.firma ? FIRMA_ALTO + 12 : 40;
    this.y = Math.max(this.y + espacio, PAGE_H - 160);
    const gap = 60;
    const w = (CW - gap) / 2;
    const firmas: [string, string, string][] = [
      [
        'FIRMA DEL CLIENTE',
        this.data.cliente?.nombre ?? 'Cliente',
        'Recibí conforme',
      ],
      [
        'ELABORADO POR',
        this.data.elaboradoPor ?? 'Luxury Horizon',
        'Agente de Viajes · Luxury Horizon',
      ],
    ];
    firmas.forEach(([titulo, nombre, detalle], i) => {
      const x = M + i * (w + gap);
      if (i === 1 && this.firma) dibujarFirma(doc, this.firma, x, this.y, w);
      doc
        .moveTo(x, this.y)
        .lineTo(x + w, this.y)
        .lineWidth(0.8)
        .strokeColor(C.midnight)
        .stroke();
      this.font('texto', 6.6, '#888888');
      textLine(doc, titulo, x, this.y + 7, {
        width: w,
        align: 'center',
        characterSpacing: 1.8,
      });
      this.font('negrita', 9.4, C.midnight);
      textLine(doc, nombre, x, this.y + 18, {
        width: w,
        align: 'center',
        height: 12,
        ellipsis: true,
      });
      this.font('texto', 7.2, C.golden);
      textLine(doc, detalle, x, this.y + 32, { width: w, align: 'center' });
    });
  }

  private drawFooters(): void {
    const { doc } = this;
    const range = doc.bufferedPageRange();
    for (let i = 0; i < range.count; i++) {
      doc.switchToPage(range.start + i);
      this.drawFooter();
      if (range.count > 1) {
        this.font('texto', 6.6, '#aaaaaa');
        textLine(doc, `Página ${i + 1} de ${range.count}`, M, PAGE_H - 20, {
          width: CW,
          align: 'right',
        });
      }
    }
  }

  private drawFooter(): void {
    const { doc } = this;
    const top = PAGE_H - 56;
    doc
      .moveTo(M, top)
      .lineTo(M + CW, top)
      .lineWidth(0.8)
      .strokeColor(C.border)
      .stroke();
    drawSegments(
      doc,
      [
        [
          'Este recibo es válido como comprobante de pago · ',
          'texto',
          '#999999',
        ],
        ['Luxury Horizon', 'negrita', C.golden],
        [' · Agencia de Viajes & Tours de Lujo', 'texto', '#999999'],
      ],
      null,
      top + 10,
      7,
    );
    drawSegments(
      doc,
      [
        [
          `${AGENCIA.email} · ${AGENCIA.telefono} · Cartagena, Colombia`,
          'texto',
          '#999999',
        ],
      ],
      null,
      top + 22,
      7,
    );
  }
}
