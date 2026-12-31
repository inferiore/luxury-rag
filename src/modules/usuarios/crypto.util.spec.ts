import {
  generateToken,
  hashPassword,
  hashToken,
  verifyPassword,
} from './crypto.util';

describe('hashPassword / verifyPassword', () => {
  it('genera un hash scrypt con sal distinta cada vez', async () => {
    const a = await hashPassword('una-clave-larga');
    const b = await hashPassword('una-clave-larga');
    expect(a).toMatch(/^scrypt\$16384\$8\$1\$[^$]+\$[^$]+$/);
    expect(a).not.toBe(b);
  });

  it('verifica la contraseña correcta y rechaza otra', async () => {
    const hash = await hashPassword('una-clave-larga');
    await expect(verifyPassword('una-clave-larga', hash)).resolves.toBe(true);
    await expect(verifyPassword('otra-clave-larga', hash)).resolves.toBe(false);
  });

  it('rechaza hashes con formato inválido', async () => {
    await expect(verifyPassword('x', 'texto-plano')).resolves.toBe(false);
    await expect(verifyPassword('x', 'bcrypt$1$2$3$4$5')).resolves.toBe(false);
    await expect(
      verifyPassword('x', 'scrypt$16384$8$1$c2FsdA==$'),
    ).resolves.toBe(false);
  });
});

describe('tokens', () => {
  it('generateToken produce tokens url-safe y distintos', () => {
    const t = generateToken();
    expect(t).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(generateToken()).not.toBe(t);
  });

  it('hashToken es SHA-256 hex determinístico', () => {
    expect(hashToken('abc')).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    );
  });
});
