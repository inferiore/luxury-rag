/** Spec 18: reglas de la imagen de la firma (el backend valida de nuevo). */

export const TIPOS_FIRMA = ['image/png', 'image/jpeg'] as const;
/** Tamaño máximo del archivo elegido (se reduce antes de subirlo). */
export const MAX_ARCHIVO_FIRMA = 5 * 1024 * 1024;
/** Tamaño final de la imagen que se sube (cabe de sobra en el PDF). */
export const FIRMA_MAX_ANCHO = 600;
export const FIRMA_MAX_ALTO = 200;
/** Lo que acepta el backend (imagen decodificada). */
export const MAX_FIRMA_BYTES = 200_000;

export function validarArchivoFirma(file: { type: string; size: number }): string | null {
  if (!(TIPOS_FIRMA as readonly string[]).includes(file.type)) {
    return 'La firma debe ser una imagen PNG o JPG.';
  }
  if (file.size > MAX_ARCHIVO_FIRMA) return 'La imagen es demasiado grande (máximo 5 MB).';
  return null;
}

/** Medidas para reducir la imagen sin deformarla (nunca la agranda). */
export function escalarFirma(
  ancho: number,
  alto: number,
  maxAncho = FIRMA_MAX_ANCHO,
  maxAlto = FIRMA_MAX_ALTO,
): { width: number; height: number } {
  if (ancho <= 0 || alto <= 0) return { width: 0, height: 0 };
  const factor = Math.min(1, maxAncho / ancho, maxAlto / alto);
  return {
    width: Math.max(1, Math.round(ancho * factor)),
    height: Math.max(1, Math.round(alto * factor)),
  };
}

/** Bytes aproximados de la imagen dentro de un data URL base64. */
export function bytesDataUrl(dataUrl: string): number {
  const base64 = dataUrl.slice(dataUrl.indexOf(',') + 1);
  const relleno = base64.endsWith('==') ? 2 : base64.endsWith('=') ? 1 : 0;
  return Math.floor((base64.length * 3) / 4) - relleno;
}

export function validarDataUrlFirma(dataUrl: string): string | null {
  if (bytesDataUrl(dataUrl) > MAX_FIRMA_BYTES) {
    return 'La firma sigue pesando demasiado: usa una imagen más simple (fondo blanco o transparente).';
  }
  return null;
}
