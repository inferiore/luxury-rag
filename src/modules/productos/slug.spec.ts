import { SLUG_FALLBACK, SLUG_MAX_LENGTH, slugify, uniqueSlug } from './slug';

describe('slugify', () => {
  it('pasa a minúsculas, quita tildes y une con guiones', () => {
    expect(slugify('Tour Bahía & Islas del Rosario (VIP)')).toBe(
      'tour-bahia-islas-del-rosario-vip',
    );
    expect(slugify('Guatapé')).toBe('guatape');
    expect(slugify('Ü Über Ça')).toBe('u-uber-ca');
  });

  it('convierte la ñ en n', () => {
    expect(slugify('Peñol y Señorío')).toBe('penol-y-senorio');
    expect(slugify('ÑANDÚ')).toBe('nandu');
  });

  it('recorta guiones de los extremos y colapsa separadores', () => {
    expect(slugify('  --Pao   Pao!!--  ')).toBe('pao-pao');
    expect(slugify('a___b...c')).toBe('a-b-c');
  });

  it('devuelve vacío si no queda ningún carácter válido', () => {
    expect(slugify('¡¿!?')).toBe('');
    expect(slugify('')).toBe('');
  });

  it('respeta la longitud máxima sin terminar en guion', () => {
    const largo = slugify(`${'a'.repeat(79)} b c`);
    expect(largo.length).toBeLessThanOrEqual(SLUG_MAX_LENGTH);
    expect(largo.endsWith('-')).toBe(false);
    expect(slugify('abc def', 4)).toBe('abc');
  });
});

describe('uniqueSlug', () => {
  it('devuelve la base si está libre', () => {
    expect(uniqueSlug('pao-pao', [])).toBe('pao-pao');
    expect(uniqueSlug('pao-pao', ['pao-pao-vip'])).toBe('pao-pao');
  });

  it('agrega el primer sufijo libre si choca', () => {
    expect(uniqueSlug('pao-pao', ['pao-pao'])).toBe('pao-pao-2');
    expect(uniqueSlug('pao-pao', ['pao-pao', 'pao-pao-2', 'pao-pao-3'])).toBe(
      'pao-pao-4',
    );
  });

  it('usa el slug por defecto si la base está vacía', () => {
    expect(uniqueSlug('', [])).toBe(SLUG_FALLBACK);
    expect(uniqueSlug('', [SLUG_FALLBACK])).toBe(`${SLUG_FALLBACK}-2`);
  });

  it('recorta la base para que el sufijo quepa en 80 caracteres', () => {
    const base = 'a'.repeat(SLUG_MAX_LENGTH);
    const slug = uniqueSlug(base, [base]);
    expect(slug).toHaveLength(SLUG_MAX_LENGTH);
    expect(slug.endsWith('-2')).toBe(true);
  });
});
