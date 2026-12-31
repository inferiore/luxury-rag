import type { FirmaUsuario } from '../../usuarios/firma-imagen';

/** Quién elaboró el documento (spec 18): nombre y, si la cargó, su firma. */
export interface ElaboradoPorPdf {
  nombre: string;
  firma: FirmaUsuario | null;
}

/** Alto reservado sobre la línea de firma para la imagen. */
export const FIRMA_ALTO = 40;

/** Lo que entra en la huella del PDF: si cambia el nombre o la imagen, se regenera. */
export function huellaElaborado(
  elaborado: ElaboradoPorPdf | null | undefined,
): [string, string | null] | null {
  return elaborado ? [elaborado.nombre, elaborado.firma?.huella ?? null] : null;
}

/**
 * Dibuja la imagen de la firma centrada justo encima de la línea
 * (`lineaY`) de un bloque de ancho `w`. Si la imagen no se puede dibujar,
 * el PDF sale igual sin ella (devuelve false).
 */
export function dibujarFirma(
  doc: PDFKit.PDFDocument,
  imagen: Buffer,
  x: number,
  lineaY: number,
  w: number,
): boolean {
  const ancho = Math.min(w * 0.7, 170);
  try {
    doc.image(imagen, x + (w - ancho) / 2, lineaY - FIRMA_ALTO - 2, {
      fit: [ancho, FIRMA_ALTO],
      align: 'center',
      valign: 'bottom',
    });
    return true;
  } catch {
    return false;
  }
}
