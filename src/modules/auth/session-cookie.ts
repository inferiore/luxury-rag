import type { CookieOptions, Request } from 'express';

export const SESSION_COOKIE = 'lh_session';
export const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

/** Lee una cookie del header (sin depender de cookie-parser). */
export function readCookie(
  req: Pick<Request, 'headers'>,
  name: string,
): string | null {
  const header = req.headers?.cookie;
  if (!header) return null;
  for (const part of header.split(';')) {
    const index = part.indexOf('=');
    if (index < 0) continue;
    if (part.slice(0, index).trim() === name) {
      try {
        return decodeURIComponent(part.slice(index + 1).trim()) || null;
      } catch {
        return null;
      }
    }
  }
  return null;
}

/**
 * httpOnly: JS del navegador no la puede leer. SameSite=Lax: no viaja en
 * POST desde otros sitios. Secure cuando la app se sirve por HTTPS.
 */
export function sessionCookieOptions(secure: boolean): CookieOptions {
  return {
    httpOnly: true,
    secure,
    sameSite: 'lax',
    path: '/',
    maxAge: SESSION_TTL_MS,
  };
}

/** Mismas opciones sin maxAge: el navegador solo borra la cookie si coinciden path/flags. */
export function clearSessionCookieOptions(secure: boolean): CookieOptions {
  return { httpOnly: true, secure, sameSite: 'lax', path: '/' };
}

/**
 * IP del visitante para limitar intentos de login. Producción pasa por
 * Cloudflare (CF-Connecting-IP) y nginx; sin ese header, la IP del socket.
 */
export function clientIp(req: Pick<Request, 'headers' | 'ip'>): string {
  const cf = req.headers?.['cf-connecting-ip'];
  if (typeof cf === 'string' && cf) return cf;
  return req.ip ?? 'desconocida';
}
