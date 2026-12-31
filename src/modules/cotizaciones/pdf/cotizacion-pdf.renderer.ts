import { createHash } from 'crypto';
import {
  dibujarFirma,
  ElaboradoPorPdf,
  FIRMA_ALTO,
  huellaElaborado,
} from './firma-pdf';
import PDFDocument from 'pdfkit';
import {
  formatFecha,
  formatMoney,
  formatNumero,
  ordenarItems,
} from '../cotizacion-email.template';
import type { CotizacionItem } from '../entities/cotizacion-item.entity';
import { textoHorario } from '../../productos/horario';
import type { Cotizacion } from '../entities/cotizacion.entity';
import {
  AGENCIA,
  CW,
  drawEncabezado,
  formatFechaLarga,
  loadPdfAssets,
  M,
  PAGE_H,
  PAGE_W,
  PDF_ASSETS_DIR,
  PDF_COLORS,
  registerPdfFonts,
  type FontName,
  type Segment,
} from './pdf-common';

/**
 * PDF de cotizaciones e itinerarios (spec 12) con pdfkit: sin navegador, para
 * caber en el contenedor de 512 MB. Replica el diseño de
 * website/cotizacion.html (repo del sitio): banda azul medianoche con logo,
 * datos del cliente en grilla, tabla de servicios, total destacado,
 * observaciones, firmas y pie con vigencia.
 *
 * Subir PDF_TEMPLATE_VERSION cuando cambie el diseño: invalida la huella de
 * los PDFs ya guardados en disco y se regeneran en la próxima descarga.
 */
export const PDF_TEMPLATE_VERSION = 3;

export { AGENCIA, formatFechaLarga, loadPdfAssets, PDF_ASSETS_DIR };

const C = PDF_COLORS;
/** Límite inferior del contenido: debajo va el pie de página. */
const CONTENT_BOTTOM = PAGE_H - 72;

export function etiquetaTipo(cotizacion: Pick<Cotizacion, 'tipo'>): string {
  return cotizacion.tipo === 'itinerario' ? 'Itinerario' : 'Cotización';
}

/** `Cotizacion-007.pdf` / `Itinerario-007.pdf` (sin tildes: nombre de archivo seguro). */
export function cotizacionPdfFilename(
  cotizacion: Pick<Cotizacion, 'tipo' | 'numero'>,
): string {
  const base = cotizacion.tipo === 'itinerario' ? 'Itinerario' : 'Cotizacion';
  return `${base}-${formatNumero(cotizacion.numero)}.pdf`;
}

/** Rango de fechas de servicio de las líneas ('10 de ene. – 13 de ene. de 2027'), o null. */
export function rangoFechasViaje(items: CotizacionItem[]): string | null {
  const fechas = items
    .map((i) => i.fechaServicio)
    .filter((f): f is string => Boolean(f))
    .sort();
  if (!fechas.length) return null;
  const desde = fechas[0];
  const hasta = fechas[fechas.length - 1];
  if (desde === hasta) return formatFechaLarga(desde);
  const fmt = (iso: string, conAnio: boolean) => {
    const [y, m, d] = iso.split('-').map(Number);
    return new Intl.DateTimeFormat('es-CO', {
      day: 'numeric',
      month: 'short',
      ...(conAnio ? { year: 'numeric' } : {}),
      timeZone: 'UTC',
    }).format(new Date(Date.UTC(y, m - 1, d)));
  };
  const mismoAnio = desde.slice(0, 4) === hasta.slice(0, 4);
  return `${fmt(desde, !mismoAnio)} – ${fmt(hasta, true)}`;
}

/**
 * Huella (sha256) de todo lo que se dibuja en el PDF. Si cambia la
 * cotización, el cliente, el embarque/incluye de un producto o la versión de
 * la plantilla, cambia la huella y el PDF guardado deja de ser vigente.
 */
export function pdfContentHash(
  cotizacion: Cotizacion,
  elaborado?: ElaboradoPorPdf | null,
): string {
  const cliente = cotizacion.cliente;
  const contenido = {
    v: PDF_TEMPLATE_VERSION,
    tipo: cotizacion.tipo,
    numero: cotizacion.numero,
    moneda: cotizacion.moneda,
    fechaEmision: cotizacion.fechaEmision,
    subtotal: cotizacion.subtotal,
    descuento: cotizacion.descuento,
    total: cotizacion.total,
    observaciones: cotizacion.observaciones ?? null,
    cliente: cliente
      ? [
          cliente.nombresApellidos,
          cliente.tipoIdentificacion,
          cliente.numeroIdentificacion,
          cliente.telefono,
          cliente.email ?? null,
          cliente.ciudad ?? null,
        ]
      : null,
    items: (cotizacion.items ?? []).map((i) => [
      i.orden,
      i.nombre,
      i.descripcion ?? null,
      i.fechaServicio ?? null,
      i.horaInicio ?? null,
      i.horaFin ?? null,
      i.cantidad,
      i.precioUnitario,
      i.subtotal,
      i.producto?.lugarEmbarque ?? null,
      i.producto?.metadata?.includes?.es ?? [],
    ]),
    elaborado: huellaElaborado(elaborado),
  };
  return createHash('sha256').update(JSON.stringify(contenido)).digest('hex');
}

export interface RenderPdfOptions {
  /** false solo en pruebas, para inspeccionar el PDF como texto. */
  compress?: boolean;
  /** Spec 18: nombre y firma de quien elaboró la cotización. */
  elaborado?: ElaboradoPorPdf | null;
}

/** Genera el PDF de una cotización con cliente, items y productos cargados. */
export function renderCotizacionPdf(
  cotizacion: Cotizacion,
  options: RenderPdfOptions = {},
): Promise<Buffer> {
  return new Promise<Buffer>((resolve, reject) => {
    const etiqueta = etiquetaTipo(cotizacion);
    const numero = formatNumero(cotizacion.numero);
    const doc = new PDFDocument({
      size: 'A4',
      // Margen inferior 0: la paginación la controla el layout (CONTENT_BOTTOM)
      // y así pdfkit nunca agrega páginas por su cuenta al dibujar el pie.
      margins: { top: M, bottom: 0, left: M, right: M },
      bufferPages: true,
      compress: options.compress ?? true,
      lang: 'es-CO',
      info: {
        Title: `${etiqueta} N.º ${numero} — Luxury Horizon`,
        Author: 'Luxury Horizon',
        Subject: cotizacion.cliente?.nombresApellidos ?? etiqueta,
        Creator: 'Luxury Horizon',
      },
    });
    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
    try {
      new CotizacionPdfLayout(
        doc,
        cotizacion,
        options.elaborado ?? null,
      ).draw();
      doc.end();
    } catch (error) {
      reject(error instanceof Error ? error : new Error(String(error)));
    }
  });
}

const COLS = [
  { key: 'fecha', label: 'Fecha', width: 86, align: 'left' },
  { key: 'servicio', label: 'Tour / Servicio', width: 0, align: 'left' },
  { key: 'cantidad', label: 'Cant.', width: 46, align: 'center' },
  { key: 'precio', label: 'Valor unit.', width: 86, align: 'right' },
  { key: 'subtotal', label: 'Subtotal', width: 90, align: 'right' },
] as const;
const PAD_X = 8;
const PAD_Y = 8;

class CotizacionPdfLayout {
  private y = M;
  private readonly esItinerario: boolean;
  private readonly etiqueta: string;
  private readonly numero: string;
  private readonly items: CotizacionItem[];
  private readonly colX: number[];
  private readonly colW: number[];

  constructor(
    private readonly doc: PDFKit.PDFDocument,
    private readonly cotizacion: Cotizacion,
    private readonly elaborado: ElaboradoPorPdf | null,
  ) {
    registerPdfFonts(doc);
    this.esItinerario = cotizacion.tipo === 'itinerario';
    this.etiqueta = etiquetaTipo(cotizacion);
    this.numero = formatNumero(cotizacion.numero);
    this.items = ordenarItems(cotizacion.items ?? [], this.esItinerario);

    const fijo = COLS.reduce((sum, c) => sum + c.width, 0);
    this.colW = COLS.map((c) => (c.width === 0 ? CW - fijo : c.width));
    let x = M;
    this.colX = this.colW.map((w) => {
      const start = x;
      x += w;
      return start;
    });
  }

  draw(): void {
    this.drawHeader();
    this.drawBadge();
    this.drawCliente();
    this.drawTabla();
    this.drawTotales();
    this.drawObservaciones();
    this.drawFirmas();
    this.drawFooters();
  }

  // ---------------------------------------------------------------- helpers

  private font(name: FontName, size: number, color: string): this {
    this.doc.font(name).fontSize(size).fillColor(color);
    return this;
  }

  private money(value: number): string {
    return formatMoney(value, this.cotizacion.moneda);
  }

  /** Texto de una línea (sin salto automático). */
  private line(
    text: string,
    x: number,
    y: number,
    options: PDFKit.Mixins.TextOptions = {},
  ): void {
    this.doc.text(text, x, y, { lineBreak: false, ...options });
  }

  private segmentsWidth(parts: Segment[], size: number): number {
    return parts.reduce(
      (sum, [text, font]) =>
        sum + this.doc.font(font).fontSize(size).widthOfString(text),
      0,
    );
  }

  /** Varios estilos en una línea; `x` null = centrado en la página. */
  private segments(
    parts: Segment[],
    x: number | null,
    y: number,
    size: number,
  ): void {
    let cx = x ?? (PAGE_W - this.segmentsWidth(parts, size)) / 2;
    for (const [text, font, color] of parts) {
      this.font(font, size, color);
      this.line(text, cx, y);
      cx += this.doc.widthOfString(text);
    }
  }

  private sectionTitle(text: string): void {
    this.font('negrita', 7, C.golden);
    this.line(text.toUpperCase(), M, this.y, { characterSpacing: 1.8 });
    this.y += 14;
  }

  private ensureSpace(height: number): boolean {
    if (this.y + height <= CONTENT_BOTTOM) return false;
    this.newPage();
    return true;
  }

  private newPage(): void {
    this.doc.addPage();
    this.drawCompactHeader();
  }

  // ----------------------------------------------------------------- header

  private drawHeader(): void {
    this.y = drawEncabezado(this.doc, {
      titulo: this.etiqueta.toUpperCase(),
      numero: this.numero,
      fecha: this.cotizacion.fechaEmision,
    });
  }

  /** Banda reducida para las páginas siguientes. */
  private drawCompactHeader(): void {
    const { doc } = this;
    const bandH = 40;
    doc.rect(0, 0, PAGE_W, bandH).fill(C.midnight);
    doc.rect(0, bandH, PAGE_W, 2).fill(C.golden);
    this.font('titulo', 13, C.golden);
    this.line(AGENCIA.nombre, M, 13, { characterSpacing: 2 });
    this.font('negrita', 8, C.white);
    this.line(
      `${this.etiqueta.toUpperCase()} N° ${this.numero}  ·  continuación`,
      M,
      16,
      { width: CW, align: 'right' },
    );
    this.y = bandH + 2 + 20;
  }

  private drawBadge(): void {
    const texto = this.esItinerario
      ? (() => {
          const rango = rangoFechasViaje(this.items);
          return rango ? `Fechas del viaje: ${rango}` : null;
        })()
      : 'Vigencia: 48 horas desde la fecha de emisión';
    if (!texto) return;
    const { doc } = this;
    this.font('negrita', 7.4, C.goldenDark);
    const w = doc.widthOfString(texto, { characterSpacing: 0.6 }) + 28;
    const h = 18;
    const x = PAGE_W - M - w;
    doc
      .roundedRect(x, this.y, w, h, h / 2)
      .lineWidth(1.1)
      .fillAndStroke(C.badgeBg, C.golden);
    this.font('negrita', 7.4, C.goldenDark);
    this.line(texto, x + 14, this.y + 5.4, { characterSpacing: 0.6 });
    this.y += h + 6;
  }

  // ---------------------------------------------------------------- cliente

  private drawCliente(): void {
    const { doc, cotizacion } = this;
    const cliente = cotizacion.cliente;
    this.sectionTitle('Información del cliente');

    const campos: [string, string | null | undefined][] = [
      ['Cliente / Nombre', cliente?.nombresApellidos],
      [
        'Identificación',
        cliente
          ? `${cliente.tipoIdentificacion} ${cliente.numeroIdentificacion}`
          : null,
      ],
      ['Teléfono / WhatsApp', cliente?.telefono],
      ['Correo electrónico', cliente?.email],
      ['Ciudad', cliente?.ciudad],
      ['Fecha de viaje', rangoFechasViaje(this.items)],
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
      this.line(label.toUpperCase(), x, y, { characterSpacing: 0.9 });
      this.font('medio', 9, valor ? C.text : C.label);
      this.line(valor || '—', x, y + 11, {
        width: colW,
        height: 12,
        ellipsis: true,
      });
    });

    this.y += boxH + 22;
  }

  // ------------------------------------------------------------------ tabla

  private drawTabla(): void {
    this.sectionTitle(
      this.esItinerario ? 'Itinerario día a día' : 'Detalle de tours',
    );
    this.drawTableHeader();
    if (!this.items.length) {
      this.font('texto', 8.6, C.muted);
      this.line('Sin servicios.', M + PAD_X, this.y + PAD_Y);
      this.y += PAD_Y * 2 + 10;
      return;
    }
    this.items.forEach((item, index) => {
      const h = this.rowHeight(item);
      if (this.ensureSpace(h)) this.drawTableHeader();
      this.drawRow(item, h, index === this.items.length - 1);
    });
  }

  private drawTableHeader(): void {
    const { doc } = this;
    const h = 22;
    doc.rect(M, this.y, CW, h).fill(C.midnight);
    this.font('negrita', 6.6, C.golden);
    COLS.forEach((col, i) => {
      this.line(col.label.toUpperCase(), this.colX[i] + PAD_X, this.y + 8, {
        width: this.colW[i] - PAD_X * 2,
        align: col.align,
        characterSpacing: 1.1,
      });
    });
    this.y += h;
  }

  private servicioWidth(): number {
    return this.colW[1] - PAD_X * 2;
  }

  private incluye(item: CotizacionItem): string[] {
    if (!this.esItinerario) return [];
    return item.producto?.metadata?.includes?.es ?? [];
  }

  private embarque(item: CotizacionItem): string | null {
    if (!this.esItinerario) return null;
    return item.producto?.lugarEmbarque ?? null;
  }

  /** Alto del bloque "servicio" (nombre + descripción + embarque + incluye). */
  private servicioHeight(item: CotizacionItem): number {
    const { doc } = this;
    const width = this.servicioWidth();
    let h = this.font('medio', 9.2, C.midnight).doc.heightOfString(
      item.nombre,
      { width },
    );
    if (item.descripcion) {
      this.font('texto', 7.8, C.muted);
      h += 3 + doc.heightOfString(item.descripcion, { width, lineGap: 1 });
    }
    const embarque = this.embarque(item);
    if (embarque) {
      this.font('negrita', 7.8, C.body);
      h += 4 + doc.heightOfString(`Embarque: ${embarque}`, { width });
    }
    const incluye = this.incluye(item);
    if (incluye.length) {
      this.font('negrita', 7.8, C.body);
      h += 4 + doc.heightOfString('Incluye:', { width });
      this.font('texto', 7.6, C.body);
      for (const linea of incluye) {
        h += 1 + doc.heightOfString(linea, { width: width - 10 });
      }
    }
    return h;
  }

  private fechaTexto(item: CotizacionItem): string {
    return formatFecha(item.fechaServicio) || '—';
  }

  /** Horario de la línea bajo la fecha (spec 16): "8:00–12:00". */
  private horarioTexto(item: CotizacionItem): string | null {
    return textoHorario(item.horaInicio, item.horaFin);
  }

  /** Alto de la columna fecha (fecha + horario). */
  private fechaHeight(item: CotizacionItem): number {
    const width = this.colW[0] - PAD_X * 2;
    this.font('texto', 7.8, C.body);
    let h = this.doc.heightOfString(this.fechaTexto(item), { width });
    const horario = this.horarioTexto(item);
    if (horario) {
      this.font('medio', 7.8, C.golden);
      h += 2 + this.doc.heightOfString(horario, { width });
    }
    return h;
  }

  private rowHeight(item: CotizacionItem): number {
    return (
      Math.max(this.servicioHeight(item), this.fechaHeight(item), 12) +
      PAD_Y * 2
    );
  }

  private drawRow(item: CotizacionItem, h: number, last: boolean): void {
    const { doc } = this;
    const top = this.y + PAD_Y;
    const width = this.servicioWidth();

    this.font('texto', 7.8, C.body);
    doc.text(this.fechaTexto(item), this.colX[0] + PAD_X, top + 1, {
      width: this.colW[0] - PAD_X * 2,
    });
    const horario = this.horarioTexto(item);
    if (horario) {
      this.font('medio', 7.8, C.golden);
      doc.text(horario, this.colX[0] + PAD_X, doc.y + 2, {
        width: this.colW[0] - PAD_X * 2,
      });
    }

    let sy = top;
    const sx = this.colX[1] + PAD_X;
    this.font('medio', 9.2, C.midnight);
    doc.text(item.nombre, sx, sy, { width });
    sy = doc.y;
    if (item.descripcion) {
      sy += 3;
      this.font('texto', 7.8, C.muted);
      doc.text(item.descripcion, sx, sy, { width, lineGap: 1 });
      sy = doc.y;
    }
    const embarque = this.embarque(item);
    if (embarque) {
      sy += 4;
      this.font('negrita', 7.8, C.body);
      doc.text('Embarque: ', sx, sy, { width, continued: true });
      this.font('texto', 7.8, C.body);
      doc.text(embarque);
      sy = doc.y;
    }
    const incluye = this.incluye(item);
    if (incluye.length) {
      sy += 4;
      this.font('negrita', 7.8, C.body);
      doc.text('Incluye:', sx, sy, { width });
      sy = doc.y;
      this.font('texto', 7.6, C.body);
      for (const linea of incluye) {
        sy += 1;
        doc.circle(sx + 3, sy + 4.6, 1.1).fill(C.golden);
        this.font('texto', 7.6, C.body);
        doc.text(linea, sx + 10, sy, { width: width - 10 });
        sy = doc.y;
      }
    }

    this.font('texto', 8.6, C.body);
    this.line(String(item.cantidad), this.colX[2] + PAD_X, top + 1, {
      width: this.colW[2] - PAD_X * 2,
      align: 'center',
    });
    this.line(this.money(item.precioUnitario), this.colX[3] + PAD_X, top + 1, {
      width: this.colW[3] - PAD_X * 2,
      align: 'right',
    });
    this.font('medio', 8.6, C.text);
    this.line(this.money(item.subtotal), this.colX[4] + PAD_X, top + 1, {
      width: this.colW[4] - PAD_X * 2,
      align: 'right',
    });

    this.y += h;
    if (!last) {
      doc
        .moveTo(M, this.y)
        .lineTo(M + CW, this.y)
        .lineWidth(0.7)
        .strokeColor(C.rowBorder)
        .stroke();
    }
  }

  // --------------------------------------------------------------- totales

  private drawTotales(): void {
    const { doc, cotizacion } = this;
    const hayDescuento = cotizacion.descuento > 0;
    const alto = 12 + 16 + (hayDescuento ? 16 : 0) + 34;
    this.ensureSpace(alto);

    doc
      .moveTo(M, this.y)
      .lineTo(M + CW, this.y)
      .lineWidth(0.8)
      .strokeColor(C.border)
      .stroke();
    this.y += 12;

    const boxW = 290;
    const x = PAGE_W - M - boxW;
    const fila = (label: string, valor: string) => {
      this.font('texto', 9, '#555555');
      this.line(label, x, this.y, { width: 140, align: 'right' });
      this.line(valor, x + 150, this.y, { width: boxW - 166, align: 'right' });
      this.y += 16;
    };
    fila('Subtotal', this.money(cotizacion.subtotal));
    if (hayDescuento)
      fila('Descuento', `– ${this.money(cotizacion.descuento)}`);

    this.y += 4;
    const h = 28;
    doc.roundedRect(x, this.y, boxW, h, 3).fill(C.midnight);
    this.font('negrita', 9, C.golden);
    this.line(`TOTAL ${cotizacion.moneda}`, x, this.y + 9.5, {
      width: 140,
      align: 'right',
      characterSpacing: 1.2,
    });
    this.font('negrita', 12, C.white);
    this.line(this.money(cotizacion.total), x + 150, this.y + 7.5, {
      width: boxW - 166,
      align: 'right',
    });
    this.y += h + 6;

    this.font('texto', 6.8, C.label);
    this.line(
      `Precios en ${cotizacion.moneda} sujetos a disponibilidad al momento de la reserva.`,
      M,
      this.y,
      { width: CW, align: 'right' },
    );
    this.y += 18;
  }

  // ---------------------------------------------------------- observaciones

  private drawObservaciones(): void {
    const texto = this.cotizacion.observaciones?.trim();
    if (!texto) return;
    const { doc } = this;
    const padX = 16;
    const padY = 12;
    const width = CW - padX * 2 - 3;
    this.font('texto', 8.6, '#444444');
    const textH = doc.heightOfString(texto, { width, lineGap: 2.5 });
    const boxH = textH + padY * 2;
    this.ensureSpace(14 + boxH);

    this.y += 4;
    this.sectionTitle('Observaciones');
    doc.rect(M, this.y, CW, boxH).fill(C.soft);
    doc.rect(M, this.y, 3, boxH).fill(C.golden);
    this.font('texto', 8.6, '#444444');
    doc.text(texto, M + 3 + padX, this.y + padY, { width, lineGap: 2.5 });
    this.y += boxH + 10;
  }

  // ----------------------------------------------------------------- firmas

  private drawFirmas(): void {
    const { doc } = this;
    const firma = this.elaborado?.firma?.content ?? null;
    // Con firma se deja espacio para la imagen sobre la línea.
    const espacio = firma ? FIRMA_ALTO + 8 : 34;
    const alto = 52 + espacio;
    this.ensureSpace(alto);
    this.y += espacio;
    const gap = 60;
    const w = (CW - gap) / 2;
    const firmas: [string, string, string][] = [
      [
        'ACEPTADO POR',
        this.cotizacion.cliente?.nombresApellidos ?? 'Cliente',
        'Firma del cliente',
      ],
      [
        'ELABORADO POR',
        this.elaborado?.nombre ?? 'Luxury Horizon',
        'Agente de Viajes · Luxury Horizon',
      ],
    ];
    firmas.forEach(([titulo, nombre, detalle], i) => {
      const x = M + i * (w + gap);
      if (i === 1 && firma) dibujarFirma(doc, firma, x, this.y, w);
      doc
        .moveTo(x, this.y)
        .lineTo(x + w, this.y)
        .lineWidth(0.8)
        .strokeColor(C.midnight)
        .stroke();
      this.font('texto', 6.6, '#888888');
      this.line(titulo, x, this.y + 7, {
        width: w,
        align: 'center',
        characterSpacing: 1.8,
      });
      this.font('negrita', 9.4, C.midnight);
      this.line(nombre, x, this.y + 18, {
        width: w,
        align: 'center',
        height: 12,
        ellipsis: true,
      });
      this.font('texto', 7.2, C.golden);
      this.line(detalle, x, this.y + 32, { width: w, align: 'center' });
    });
    this.y += 46;
  }

  // ------------------------------------------------------------------ pie

  private drawFooters(): void {
    const { doc } = this;
    const range = doc.bufferedPageRange();
    const condicion: Segment[] = this.esItinerario
      ? [
          ['Itinerario sujeto a disponibilidad · ', 'texto', '#999999'],
          [
            'Reserva confirmada únicamente con el pago del depósito',
            'texto',
            '#999999',
          ],
        ]
      : [
          ['Esta cotización tiene vigencia de ', 'texto', '#999999'],
          ['48 horas', 'negrita', C.golden],
          [
            ' · Reserva confirmada únicamente con el pago del depósito',
            'texto',
            '#999999',
          ],
        ];
    for (let i = 0; i < range.count; i++) {
      doc.switchToPage(range.start + i);
      const top = PAGE_H - 56;
      doc
        .moveTo(M, top)
        .lineTo(M + CW, top)
        .lineWidth(0.8)
        .strokeColor(C.border)
        .stroke();
      this.segments(condicion, null, top + 10, 7);
      this.segments(
        [
          ['Luxury Horizon', 'negrita', C.golden],
          [
            ` · ${AGENCIA.email} · ${AGENCIA.telefono} · Cartagena, Colombia`,
            'texto',
            '#999999',
          ],
        ],
        null,
        top + 22,
        7,
      );
      if (range.count > 1) {
        this.font('texto', 6.6, '#aaaaaa');
        this.line(`Página ${i + 1} de ${range.count}`, M, top + 36, {
          width: CW,
          align: 'right',
        });
      }
    }
  }
}
