import type { QueryRunner } from 'typeorm';

/**
 * Tipos de columna según el motor, para que las migraciones de spec 12 sean
 * portables: Postgres (Supabase) usa jsonb/timestamptz; MySQL, SQLite y el
 * resto usan json/timestamp.
 */
export interface PortableTypes {
  json: string;
  timestamp: string;
}

export function portableTypes(queryRunner: QueryRunner): PortableTypes {
  const driver = queryRunner.connection.options.type;
  const isPostgres = driver === 'postgres' || driver === 'cockroachdb';
  return {
    json: isPostgres ? 'jsonb' : 'json',
    timestamp: isPostgres ? 'timestamptz' : 'timestamp',
  };
}
