import { QueryRunner, Table } from 'typeorm';
import { CreateCatalogoPublicaciones1798678000000 } from './migrations/1798678000000-CreateCatalogoPublicaciones';

/** Migración de spec 20 con QueryRunner mockeado (sin base de datos). */
function mockRunner(driver: string) {
  const runner = {
    connection: { options: { type: driver } },
    createTable: jest.fn<void, [Table]>(),
    dropTable: jest.fn(),
  };
  return { runner: runner as unknown as QueryRunner, mock: runner };
}

describe('CreateCatalogoPublicaciones1798678000000', () => {
  it('crea catalogo_publicaciones sin el JSON y con FK a usuarios (SET NULL)', async () => {
    const { runner, mock } = mockRunner('postgres');
    await new CreateCatalogoPublicaciones1798678000000().up(runner);
    const tabla = mock.createTable.mock.calls[0][0];
    expect(tabla.name).toBe('catalogo_publicaciones');
    expect(tabla.columns.map((c) => c.name)).toEqual([
      'id',
      'publicado_at',
      'publicado_por',
      'hash',
      'tamano_bytes',
      'cantidad_tours',
    ]);
    const col = (name: string) => tabla.columns.find((c) => c.name === name)!;
    expect(col('publicado_at').type).toBe('timestamptz');
    expect(col('publicado_por').isNullable).toBe(true);
    expect(col('hash').length).toBe('64');
    expect(
      tabla.foreignKeys.map((f) => [
        f.referencedTableName,
        f.columnNames,
        f.onDelete,
      ]),
    ).toEqual([['usuarios', ['publicado_por'], 'SET NULL']]);
    expect(tabla.indices.map((i) => i.columnNames)).toEqual([['publicado_at']]);
  });

  it('usa timestamp en motores distintos de Postgres', async () => {
    const { runner, mock } = mockRunner('sqljs');
    await new CreateCatalogoPublicaciones1798678000000().up(runner);
    const tabla = mock.createTable.mock.calls[0][0];
    expect(tabla.columns.find((c) => c.name === 'publicado_at')!.type).toBe(
      'timestamp',
    );
  });

  it('down elimina la tabla', async () => {
    const { runner, mock } = mockRunner('postgres');
    await new CreateCatalogoPublicaciones1798678000000().down(runner);
    expect(mock.dropTable).toHaveBeenCalledWith('catalogo_publicaciones', true);
  });
});
