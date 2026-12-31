/**
 * Lee el token del enlace de recuperación: `#reset?token=…` (spec 13).
 * Devuelve null si el hash no es un enlace de reset.
 */
export function parseResetToken(hash: string): string | null {
  const match = /^#reset\?(.*)$/.exec(hash);
  if (!match) return null;
  const token = new URLSearchParams(match[1]).get('token');
  return token?.trim() ? token.trim() : null;
}
