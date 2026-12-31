import { describe, expect, it } from 'vitest';
import { passwordError } from './password';
import { parseResetToken } from './reset-link';

describe('parseResetToken', () => {
  it('lee el token del hash #reset?token=', () => {
    expect(parseResetToken('#reset?token=abc_123-XYZ')).toBe('abc_123-XYZ');
    expect(parseResetToken('#reset?token=a%2Bb')).toBe('a+b');
  });

  it('devuelve null para otros hashes o token vacío', () => {
    expect(parseResetToken('#cotizaciones')).toBeNull();
    expect(parseResetToken('')).toBeNull();
    expect(parseResetToken('#reset?token=')).toBeNull();
    expect(parseResetToken('#reset?otro=1')).toBeNull();
  });
});

describe('passwordError', () => {
  it('exige 10 caracteres y que coincidan', () => {
    expect(passwordError('corta', 'corta')).toMatch(/10 caracteres/);
    expect(passwordError('clave-larga-1', 'clave-larga-2')).toBe('Las contraseñas no coinciden.');
    expect(passwordError('clave-larga-1', 'clave-larga-1')).toBeNull();
  });
});
