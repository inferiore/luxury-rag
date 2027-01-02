import { envValidationSchema } from './env.validation';

describe('envValidationSchema — catálogo (spec 20)', () => {
  const base = {
    POSTGRES_HOST: 'localhost',
    POSTGRES_PORT: '5432',
    POSTGRES_USER: 'u',
    POSTGRES_PASSWORD: 'p',
    POSTGRES_DB: 'db',
  };

  it('las variables del catálogo son opcionales', () => {
    expect(envValidationSchema.validate(base).error).toBeUndefined();
  });

  it('acepta token, repo owner/nombre y ruta; vacías también', () => {
    expect(
      envValidationSchema.validate({
        ...base,
        GITHUB_CATALOG_TOKEN: 'github_pat_x',
        CATALOG_REPO: 'inferiore/luxuryhorizon',
        CATALOG_PATH: 'website/catalogo.json',
      }).error,
    ).toBeUndefined();
    expect(
      envValidationSchema.validate({
        ...base,
        GITHUB_CATALOG_TOKEN: '',
        CATALOG_REPO: '',
        CATALOG_PATH: '',
      }).error,
    ).toBeUndefined();
  });

  it('rechaza un CATALOG_REPO que no es owner/nombre', () => {
    expect(
      envValidationSchema.validate({ ...base, CATALOG_REPO: 'sin-barra' })
        .error,
    ).toBeDefined();
    expect(
      envValidationSchema.validate({ ...base, CATALOG_REPO: 'a/b/c' }).error,
    ).toBeDefined();
  });
});
