import { HttpException, HttpStatus, Injectable } from '@nestjs/common';

export const LOGIN_MAX_FAILURES = 5;
export const LOGIN_WINDOW_MS = 15 * 60 * 1000;

interface Attempts {
  count: number;
  windowStart: number;
}

/**
 * Limita intentos fallidos de login por email+IP (spec 13). En memoria del
 * proceso, misma filosofía que RateLimitGuard: se reinicia con cada deploy.
 */
@Injectable()
export class LoginThrottle {
  private readonly attempts = new Map<string, Attempts>();

  private key(email: string, ip: string): string {
    return `${email.trim().toLowerCase()}|${ip}`;
  }

  /** Lanza 429 si ya se agotaron los intentos de la ventana actual. */
  assertAllowed(email: string, ip: string, now = Date.now()): void {
    const state = this.attempts.get(this.key(email, ip));
    if (!state) return;
    if (now - state.windowStart >= LOGIN_WINDOW_MS) {
      this.attempts.delete(this.key(email, ip));
      return;
    }
    if (state.count >= LOGIN_MAX_FAILURES) {
      const minutes = Math.ceil(
        (state.windowStart + LOGIN_WINDOW_MS - now) / 60000,
      );
      throw new HttpException(
        `Demasiados intentos fallidos. Intenta de nuevo en ${minutes} min.`,
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
  }

  registerFailure(email: string, ip: string, now = Date.now()): void {
    const key = this.key(email, ip);
    const state = this.attempts.get(key);
    if (!state || now - state.windowStart >= LOGIN_WINDOW_MS) {
      this.attempts.set(key, { count: 1, windowStart: now });
    } else {
      state.count += 1;
    }
  }

  reset(email: string, ip: string): void {
    this.attempts.delete(this.key(email, ip));
  }
}
