import type { QueryRunner } from 'typeorm';
import { decimalTransformer } from './decimal.transformer';
import { portableTypes } from './portable-types';

const runnerFor = (type: string) =>
  ({ connection: { options: { type } } }) as unknown as QueryRunner;

describe('portableTypes', () => {
  it.each(['postgres', 'cockroachdb'])('%s usa jsonb y timestamptz', (type) => {
    expect(portableTypes(runnerFor(type))).toEqual({
      json: 'jsonb',
      timestamp: 'timestamptz',
    });
  });

  it.each(['mysql', 'sqlite', 'better-sqlite3', 'mssql'])(
    '%s usa json y timestamp',
    (type) => {
      expect(portableTypes(runnerFor(type))).toEqual({
        json: 'json',
        timestamp: 'timestamp',
      });
    },
  );
});

describe('decimalTransformer', () => {
  it('convierte el string DECIMAL del driver a number', () => {
    expect(decimalTransformer.from('390000.00')).toBe(390000);
    expect(decimalTransformer.from('12.5')).toBe(12.5);
    expect(decimalTransformer.from(7)).toBe(7);
  });

  it('respeta null/undefined', () => {
    expect(decimalTransformer.from(null)).toBeNull();
    expect(decimalTransformer.from(undefined)).toBeNull();
  });

  it('escribe el valor tal cual', () => {
    expect(decimalTransformer.to(10)).toBe(10);
    expect(decimalTransformer.to(null)).toBeNull();
  });
});
