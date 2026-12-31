import { readFileSync } from 'fs';
import { join } from 'path';

/**
 * Piezas compartidas por los PDFs corporativos (cotización/itinerario,
 * spec 12; recibo de caja, spec 14): datos de la agencia, paleta, fuentes,
 * logo y la banda de encabezado azul medianoche.
 */
export const AGENCIA = {
  nombre: 'LUXURY HORIZON',
  lema: 'Agencia de Viajes & Tours de Lujo · Cartagena, Colombia',
  nit: '12.490.717.511',
  rnt: '277252',
  email: 'luxurycolombia@gmail.com',
  telefono: '+57 312 6322306',
};

export const PDF_COLORS = {
  midnight: '#0A1A32',
  golden: '#B79A49',
  goldenLight: '#d4b86a',
  goldenDark: '#8a6d0b',
  badgeBg: '#fff8e6',
  headerMuted: '#aaaabb',
  text: '#1a1a1a',
  body: '#333333',
  muted: '#6b7280',
  label: '#999999',
  soft: '#f9f8f5',
  border: '#e8e2d4',
  rowBorder: '#ede8dc',
  white: '#ffffff',
  green: '#2d7a3a',
  red: '#b3261e',
};
const C = PDF_COLORS;

// A4 en puntos.
export const PAGE_W = 595.28;
export const PAGE_H = 841.89;
export const M = 40;
export const CW = PAGE_W - M * 2;

const FONT_FILES = {
  titulo: 'CormorantGaramond-Bold.ttf',
  tituloSemi: 'CormorantGaramond-SemiBold.ttf',
  texto: 'Jost-Regular.ttf',
  medio: 'Jost-Medium.ttf',
  negrita: 'Jost-SemiBold.ttf',
} as const;
export type FontName = keyof typeof FONT_FILES;

export const PDF_ASSETS_DIR = join(__dirname, 'assets');

interface PdfAssets {
  fonts: Record<FontName, Buffer>;
  logo: Buffer;
}

let assetsCache: PdfAssets | null = null;

/** Fuentes (OFL, subconjunto latino) y logo: se leen del disco una sola vez. */
export function loadPdfAssets(): PdfAssets {
  if (!assetsCache) {
    const fonts = {} as Record<FontName, Buffer>;
    for (const [name, file] of Object.entries(FONT_FILES)) {
      fonts[name as FontName] = readFileSync(
        join(PDF_ASSETS_DIR, 'fonts', file),
      );
    }
    assetsCache = {
      fonts,
      logo: readFileSync(join(PDF_ASSETS_DIR, 'logo.jpg')),
    };
  }
  return assetsCache;
}

/** Registra las fuentes corporativas en el documento. */
export function registerPdfFonts(doc: PDFKit.PDFDocument): void {
  const { fonts } = loadPdfAssets();
  for (const name of Object.keys(fonts) as FontName[]) {
    doc.registerFont(name, fonts[name]);
  }
}

/** Fecha larga: '2026-12-31' → '31 de diciembre de 2026'. */
export function formatFechaLarga(isoDate: string | null | undefined): string {
  if (!isoDate) return '';
  const [y, m, d] = isoDate.split('-').map(Number);
  if (!y || !m || !d) return isoDate;
  return new Intl.DateTimeFormat('es-CO', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(y, m - 1, d)));
}

export type Segment = [text: string, font: FontName, color: string];

export function setFont(
  doc: PDFKit.PDFDocument,
  name: FontName,
  size: number,
  color: string,
): void {
  doc.font(name).fontSize(size).fillColor(color);
}

/** Texto de una línea (sin salto automático). */
export function textLine(
  doc: PDFKit.PDFDocument,
  text: string,
  x: number,
  y: number,
  options: PDFKit.Mixins.TextOptions = {},
): void {
  doc.text(text, x, y, { lineBreak: false, ...options });
}

/** Varios estilos en una línea; `x` null = centrado en la página. */
export function drawSegments(
  doc: PDFKit.PDFDocument,
  parts: Segment[],
  x: number | null,
  y: number,
  size: number,
): void {
  const width = parts.reduce(
    (sum, [text, font]) =>
      sum + doc.font(font).fontSize(size).widthOfString(text),
    0,
  );
  let cx = x ?? (PAGE_W - width) / 2;
  for (const [text, font, color] of parts) {
    setFont(doc, font, size, color);
    textLine(doc, text, cx, y);
    cx += doc.widthOfString(text);
  }
}

export interface EncabezadoPdf {
  /** 'COTIZACIÓN', 'RECIBO DE CAJA'… */
  titulo: string;
  /** '007' (se antepone "N° "). */
  numero: string;
  /** Fecha ISO 'YYYY-MM-DD'. */
  fecha: string;
}

/**
 * Banda azul medianoche con logo, datos de la agencia y, a la derecha,
 * título, número y fecha del documento. Devuelve la `y` donde sigue el
 * contenido.
 */
export function drawEncabezado(
  doc: PDFKit.PDFDocument,
  { titulo, numero, fecha }: EncabezadoPdf,
): number {
  const bandH = 118;
  doc.rect(0, 0, PAGE_W, bandH).fill(C.midnight);
  doc.rect(0, bandH, PAGE_W, 3).fill(C.golden);

  const logoSize = 76;
  const logoY = (bandH - logoSize) / 2;
  doc.save();
  doc.roundedRect(M, logoY, logoSize, logoSize, 6).clip();
  doc.image(loadPdfAssets().logo, M, logoY, {
    width: logoSize,
    height: logoSize,
  });
  doc.restore();

  const bx = M + logoSize + 16;
  setFont(doc, 'titulo', 21, C.golden);
  textLine(doc, AGENCIA.nombre, bx, 30, { characterSpacing: 2.6 });
  setFont(doc, 'texto', 7.6, C.headerMuted);
  textLine(doc, AGENCIA.lema, bx, 60);
  drawSegments(
    doc,
    [
      ['NIT: ', 'texto', C.headerMuted],
      [AGENCIA.nit, 'negrita', C.golden],
      ['   ·   RNT: ', 'texto', C.headerMuted],
      [AGENCIA.rnt, 'negrita', C.golden],
    ],
    bx,
    72,
    7.6,
  );
  setFont(doc, 'texto', 7.6, C.headerMuted);
  textLine(doc, `${AGENCIA.email}   ·   ${AGENCIA.telefono}`, bx, 84);

  const rx = PAGE_W - M - 170;
  // Títulos largos ('RECIBO DE CAJA') se reducen para caber en una línea
  // sin invadir el bloque de la agencia.
  const tituloW = 196;
  setFont(doc, 'titulo', 19, C.white);
  const natural = doc.widthOfString(titulo, { characterSpacing: 2 });
  const size = natural > tituloW ? (19 * tituloW) / natural : 19;
  setFont(doc, 'titulo', size, C.white);
  textLine(doc, titulo, PAGE_W - M - tituloW, 32 + (19 - size) / 2, {
    width: tituloW,
    align: 'right',
    characterSpacing: 2,
  });
  setFont(doc, 'negrita', 9.5, C.golden);
  textLine(doc, `N° ${numero}`, rx, 60, { width: 170, align: 'right' });
  setFont(doc, 'texto', 7.8, C.headerMuted);
  textLine(doc, `Fecha: ${formatFechaLarga(fecha)}`, rx, 76, {
    width: 170,
    align: 'right',
  });

  return bandH + 3 + 18;
}
