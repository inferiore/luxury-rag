import { createHash } from 'crypto';

/** Tamaño máximo de la imagen de la firma (bytes, ya decodificada). */
export const MAX_FIRMA_BYTES = 200_000;
export const MIMES_FIRMA = ['image/png', 'image/jpeg'] as const;
export type MimeFirma = (typeof MIMES_FIRMA)[number];

export interface FirmaImagen {
  mime: MimeFirma;
  content: Buffer;
}

/** Firma lista para un PDF: la imagen y su huella (para invalidar PDFs en caché). */
export interface FirmaUsuario extends FirmaImagen {
  huella: string;
}

/** Tipo real según los primeros bytes (pdfkit solo dibuja PNG y JPEG). */
export function detectarMimeFirma(content: Buffer): MimeFirma | null {
  if (
    content.length > 8 &&
    content
      .subarray(0, 8)
      .equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
  ) {
    return 'image/png';
  }
  if (
    content.length > 3 &&
    content[0] === 0xff &&
    content[1] === 0xd8 &&
    content[2] === 0xff
  ) {
    return 'image/jpeg';
  }
  return null;
}

/**
 * Valida la firma que sube el usuario: un data URL `data:image/png|jpeg;
 * base64,…` cuyo contenido sea de verdad PNG o JPEG (se revisan los bytes,
 * no solo el prefijo) y de máximo `MAX_FIRMA_BYTES`. Devuelve el error en
 * español o la imagen.
 */
export function parsearFirmaDataUrl(
  dataUrl: string,
): FirmaImagen | { error: string } {
  const match =
    /^data:(image\/(?:png|jpeg|jpg));base64,([A-Za-z0-9+/=\s]+)$/.exec(
      dataUrl.trim(),
    );
  if (!match) {
    return { error: 'La firma debe ser una imagen PNG o JPG' };
  }
  const content = Buffer.from(match[2].replace(/\s/g, ''), 'base64');
  if (!content.length) return { error: 'La imagen de la firma está vacía' };
  if (content.length > MAX_FIRMA_BYTES) {
    return {
      error: `La firma pesa demasiado (máximo ${Math.round(MAX_FIRMA_BYTES / 1000)} KB)`,
    };
  }
  const mime = detectarMimeFirma(content);
  if (!mime) return { error: 'La firma debe ser una imagen PNG o JPG' };
  return { mime, content };
}

/** sha256 truncado del contenido: cambia si cambia la imagen. */
export function huellaFirma(content: Buffer): string {
  return createHash('sha256').update(content).digest('hex').slice(0, 16);
}
