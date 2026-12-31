import { createHmac, timingSafeEqual } from 'crypto';

/** Cabecera con la que Bold firma cada notificación del webhook. */
export const BOLD_SIGNATURE_HEADER = 'x-bold-signature';

/**
 * Firma esperada de una notificación de Bold (spec 17), según
 * https://developers.bold.co/webhook: el cuerpo CRUDO de la petición se
 * codifica en base64 y sobre ese texto se calcula HMAC-SHA256 con la llave
 * secreta de la cuenta; el resultado va en hexadecimal.
 *
 * Se firma el cuerpo tal como llegó (bytes): volver a serializar el JSON
 * parseado cambiaría espacios u orden y la firma ya no coincidiría.
 */
export function calcularFirmaBold(rawBody: Buffer, secret: string): string {
  const encoded = rawBody.toString('base64');
  return createHmac('sha256', secret).update(encoded).digest('hex');
}

/**
 * Compara en tiempo constante la firma recibida con la esperada. Sin
 * secreto, sin cuerpo o sin firma devuelve `false` (nunca se acepta una
 * notificación que no se pudo verificar).
 */
export function verificarFirmaBold(
  rawBody: Buffer | undefined,
  firma: string | undefined,
  secret: string | undefined,
): boolean {
  if (!secret || !rawBody || !firma) return false;
  const esperada = Buffer.from(calcularFirmaBold(rawBody, secret), 'utf8');
  const recibida = Buffer.from(firma.trim().toLowerCase(), 'utf8');
  if (esperada.length !== recibida.length) return false;
  return timingSafeEqual(esperada, recibida);
}
