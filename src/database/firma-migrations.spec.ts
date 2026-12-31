import { QueryRunner, TableColumn, TableForeignKey } from 'typeorm';
import { AddFirmaUsuarios1798677800000 } from './migrations/1798677800000-AddFirmaUsuarios';

/** Migración de spec 18 con QueryRunner mockeado (sin base de datos). */
function mockRunner(driver: string) {
  const runner = {
    connection: { options: { type: driver } },
    addColumns: jest.fn<void, [string, TableColumn[]]>(),
    addColumn: jest.fn<void, [string, TableColumn]>(),
    createForeignKey: jest.fn<void, [string, TableForeignKey]>(),
    dropForeignKey: jest.fn(),
    dropColumn: jest.fn<void, [string, string]>(),
  };
  return { runner: runner as unknown as QueryRunner, mock: runner };
}

describe('AddFirmaUsuarios1798677800000', () => {
  it('agrega la firma a usuarios y elaborado_por (FK SET NULL) a cotizaciones', async () => {
    const { runner, mock } = mockRunner('postgres');
    await new AddFirmaUsuarios1798677800000().up(runner);
    const [tabla, columnas] = mock.addColumns.mock.calls[0];
    expect(tabla).toBe('usuarios');
    expect(columnas.map((c) => [c.name, c.type, c.isNullable])).toEqual([
      ['firma_imagen', 'text', true],
      ['firma_mime', 'varchar', true],
      ['firma_updated_at', 'timestamptz', true],
    ]);
    const [tablaCot, col] = mock.addColumn.mock.calls[0];
    expect([tablaCot, col.name, col.type, col.isNullable]).toEqual([
      'cotizaciones',
      'elaborado_por',
      'uuid',
      true,
    ]);
    const [, fk] = mock.createForeignKey.mock.calls[0];
    expect([fk.referencedTableName, fk.columnNames, fk.onDelete]).toEqual([
      'usuarios',
      ['elaborado_por'],
      'SET NULL',
    ]);
  });

  it('usa timestamp fuera de Postgres', async () => {
    const { runner, mock } = mockRunner('sqljs');
    await new AddFirmaUsuarios1798677800000().up(runner);
    expect(mock.addColumns.mock.calls[0][1][2].type).toBe('timestamp');
  });

  it('down revierte en orden inverso', async () => {
    const { runner, mock } = mockRunner('postgres');
    await new AddFirmaUsuarios1798677800000().down(runner);
    expect(mock.dropForeignKey).toHaveBeenCalledWith(
      'cotizaciones',
      'FK_cotizaciones_elaborado_por',
    );
    expect(mock.dropColumn.mock.calls.map((c) => c[1])).toEqual([
      'elaborado_por',
      'firma_updated_at',
      'firma_mime',
      'firma_imagen',
    ]);
  });
});
