import {
  clearSessionCookieOptions,
  clientIp,
  readCookie,
  SESSION_TTL_MS,
  sessionCookieOptions,
} from './session-cookie';

describe('readCookie', () => {
  it('lee la cookie pedida entre varias', () => {
    expect(
      readCookie(
        { headers: { cookie: 'a=1; lh_session=abc%3D; b=2' } },
        'lh_session',
      ),
    ).toBe('abc=');
  });

  it('devuelve null si no hay header, no existe o está vacía', () => {
    expect(readCookie({ headers: {} }, 'x')).toBeNull();
    expect(readCookie({ headers: { cookie: 'a=1' } }, 'x')).toBeNull();
    expect(readCookie({ headers: { cookie: 'x=' } }, 'x')).toBeNull();
  });

  it('tolera valores con codificación inválida', () => {
    expect(readCookie({ headers: { cookie: 'x=%E0%A4%A' } }, 'x')).toBeNull();
  });
});

describe('opciones de la cookie', () => {
  it('sesión: httpOnly, SameSite=Lax, path / y 7 días', () => {
    expect(sessionCookieOptions(true)).toEqual({
      httpOnly: true,
      secure: true,
      sameSite: 'lax',
      path: '/',
      maxAge: SESSION_TTL_MS,
    });
    expect(sessionCookieOptions(false).secure).toBe(false);
  });

  it('borrado: mismas opciones sin maxAge', () => {
    expect(clearSessionCookieOptions(true)).toEqual({
      httpOnly: true,
      secure: true,
      sameSite: 'lax',
      path: '/',
    });
  });
});

describe('clientIp', () => {
  it('usa CF-Connecting-IP si existe', () => {
    expect(
      clientIp({ headers: { 'cf-connecting-ip': '9.9.9.9' }, ip: '10.0.0.1' }),
    ).toBe('9.9.9.9');
  });

  it('si no, la IP del socket o "desconocida"', () => {
    expect(clientIp({ headers: {}, ip: '10.0.0.1' })).toBe('10.0.0.1');
    expect(clientIp({ headers: {}, ip: undefined })).toBe('desconocida');
  });
});
