import { envValidationSchema } from './env.validation';

describe('envValidationSchema — catálogo (spec 20)', () => {
  const base = {
    POSTGRES_HOST: 'localhost',
    POSTGRES_PORT: '5432',
    POSTGRES_USER: 'u',
    POSTGRES_PASSWORD: 'p',
    POSTGRES_DB: 'db',
  };

  it('CATALOG_PUBLISH_DIR es opcional', () => {
    expect(envValidationSchema.validate(base).error).toBeUndefined();
  });

  it('acepta una ruta o vacía', () => {
    expect(
      envValidationSchema.validate({
        ...base,
        CATALOG_PUBLISH_DIR: '/app/catalogo-publicado',
      }).error,
    ).toBeUndefined();
    expect(
      envValidationSchema.validate({ ...base, CATALOG_PUBLISH_DIR: '' }).error,
    ).toBeUndefined();
  });
});
