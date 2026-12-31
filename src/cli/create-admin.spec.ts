import { readAdminInput } from './create-admin';

describe('readAdminInput', () => {
  const valid = {
    ADMIN_EMAIL: ' Eder@Example.com ',
    ADMIN_NAME: ' Eder ',
    ADMIN_PASSWORD: 'clave-larga-123',
  };

  it('normaliza email y nombre', () => {
    expect(readAdminInput(valid)).toEqual({
      email: 'eder@example.com',
      nombre: 'Eder',
      password: 'clave-larga-123',
    });
  });

  it('valida email, nombre y largo de la contraseña', () => {
    expect(() => readAdminInput({ ...valid, ADMIN_EMAIL: 'no-email' })).toThrow(
      'ADMIN_EMAIL',
    );
    expect(() => readAdminInput({ ...valid, ADMIN_NAME: ' ' })).toThrow(
      'ADMIN_NAME',
    );
    expect(() => readAdminInput({ ...valid, ADMIN_PASSWORD: 'corta' })).toThrow(
      'ADMIN_PASSWORD',
    );
    expect(() => readAdminInput({})).toThrow();
  });
});
