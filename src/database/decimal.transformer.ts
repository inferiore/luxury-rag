import type { ValueTransformer } from 'typeorm';

/**
 * El driver pg devuelve DECIMAL como string para no perder precisión. Los
 * montos de spec 12 caben de sobra en un number (COP sin decimales, USD con
 * dos), así que se convierten al leer.
 */
export const decimalTransformer: ValueTransformer = {
  to: (value: number | null | undefined) => value,
  from: (value: string | number | null | undefined) =>
    value === null || value === undefined ? null : Number(value),
};
