import { HttpException } from '@nestjs/common';
import {
  LOGIN_MAX_FAILURES,
  LOGIN_WINDOW_MS,
  LoginThrottle,
} from './login-throttle';

describe('LoginThrottle', () => {
  let throttle: LoginThrottle;
  const t0 = 1_000_000;

  beforeEach(() => {
    throttle = new LoginThrottle();
  });

  it('permite intentar mientras no se llegue al máximo de fallos', () => {
    for (let i = 0; i < LOGIN_MAX_FAILURES - 1; i++) {
      throttle.registerFailure('a@x.com', '1.1.1.1', t0);
    }
    expect(() =>
      throttle.assertAllowed('a@x.com', '1.1.1.1', t0),
    ).not.toThrow();
  });

  it('bloquea con 429 al llegar al máximo, sin importar mayúsculas del email', () => {
    for (let i = 0; i < LOGIN_MAX_FAILURES; i++) {
      throttle.registerFailure('A@X.com', '1.1.1.1', t0);
    }
    try {
      throttle.assertAllowed('a@x.com', '1.1.1.1', t0 + 1000);
      fail('debió lanzar');
    } catch (error) {
      expect((error as HttpException).getStatus()).toBe(429);
      expect((error as Error).message).toContain('15 min');
    }
  });

  it('cuenta por separado cada IP', () => {
    for (let i = 0; i < LOGIN_MAX_FAILURES; i++) {
      throttle.registerFailure('a@x.com', '1.1.1.1', t0);
    }
    expect(() =>
      throttle.assertAllowed('a@x.com', '2.2.2.2', t0),
    ).not.toThrow();
  });

  it('libera el bloqueo cuando pasa la ventana', () => {
    for (let i = 0; i < LOGIN_MAX_FAILURES; i++) {
      throttle.registerFailure('a@x.com', 'ip', t0);
    }
    expect(() =>
      throttle.assertAllowed('a@x.com', 'ip', t0 + LOGIN_WINDOW_MS),
    ).not.toThrow();
    // una falla después de la ventana reinicia el contador
    throttle.registerFailure('a@x.com', 'ip', t0 + LOGIN_WINDOW_MS + 1);
    expect(() =>
      throttle.assertAllowed('a@x.com', 'ip', t0 + LOGIN_WINDOW_MS + 2),
    ).not.toThrow();
  });

  it('reset borra los fallos (login exitoso)', () => {
    for (let i = 0; i < LOGIN_MAX_FAILURES; i++) {
      throttle.registerFailure('a@x.com', 'ip', t0);
    }
    throttle.reset('a@x.com', 'ip');
    expect(() => throttle.assertAllowed('a@x.com', 'ip', t0)).not.toThrow();
  });
});
