import { toLikePattern } from './search-term';

describe('toLikePattern', () => {
  it('envuelve el término en % y lo pasa a minúsculas', () => {
    expect(toLikePattern('  Ana Pérez ')).toBe('%ana pérez%');
  });

  it('elimina los comodines de LIKE', () => {
    expect(toLikePattern('10%_\\0')).toBe('%100%');
  });

  it('devuelve null si el término está vacío o es solo comodines', () => {
    expect(toLikePattern('')).toBeNull();
    expect(toLikePattern(undefined)).toBeNull();
    expect(toLikePattern(null)).toBeNull();
    expect(toLikePattern(' %_ ')).toBeNull();
  });
});
