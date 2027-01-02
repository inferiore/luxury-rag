import { QueryRunner, Table, TableColumn, TableForeignKey } from 'typeorm';
import { CreateProveedores1798677900000 } from './migrations/1798677900000-CreateProveedores';

/** Migración de spec 19 con QueryRunner mockeado (sin base de datos). */
function mockRunner(driver: string) {
  const runner = {
    connection: { options: { type: driver } },
    createTable: jest.fn<void, [Table]>(),
    addColumn: jest.fn<void, [string, TableColumn]>(),
    addColumns: jest.fn<void, [string, TableColumn[]]>(),
    createForeignKey: jest.fn<void, [string, TableForeignKey]>(),
    createIndex: jest.fn(),
    dropTable: jest.fn<void, [string, boolean]>(),
    dropIndex: jest.fn(),
    dropForeignKey: jest.fn(),
    dropColumn: jest.fn<void, [string, string]>(),
  };
  return { runner: runner as unknown as QueryRunner, mock: runner };
}

describe('CreateProveedores1798677900000', () => {
  it('crea proveedores y movimientos, y agrega las columnas a productos y líneas', async () => {
    const { runner, mock } = mockRunner('postgres');
    await new CreateProveedores1798677900000().up(runner);
    const [proveedores, movimientos] = mock.createTable.mock.calls.map(
      (c) => c[0],
    );
    expect(proveedores.name).toBe('proveedores');
    expect(proveedores.columns.map((c) => c.name)).toEqual([
      'id',
      'nombre',
      'nit',
      'contacto_nombre',
      'telefono',
      'email',
      'banco',
      'tipo_cuenta',
      'numero_cuenta',
      'titular_cuenta',
      'notas',
      'activo',
      'created_at',
      'updated_at',
    ]);
    expect(proveedores.columns.find((c) => c.name === 'created_at')?.type).toBe(
      'timestamptz',
    );

    expect(mock.addColumn.mock.calls[0][0]).toBe('productos');
    expect(mock.addColumn.mock.calls[0][1].name).toBe('proveedor_id');
    const [tablaItems, cols] = mock.addColumns.mock.calls[0];
    expect(tablaItems).toBe('cotizacion_items');
    expect(cols.map((c) => [c.name, c.type, c.isNullable])).toEqual([
      ['proveedor_id', 'uuid', true],
      ['neto_unitario', 'decimal', true],
      ['cobro_operador', 'decimal', true],
      ['cancelado', 'boolean', false],
    ]);
    expect(cols[3].default).toBe(false);
    expect(
      mock.createForeignKey.mock.calls.map(([t, fk]) => [
        t,
        fk.referencedTableName,
        fk.onDelete,
      ]),
    ).toEqual([
      ['productos', 'proveedores', 'SET NULL'],
      ['cotizacion_items', 'proveedores', 'SET NULL'],
    ]);

    expect(movimientos.name).toBe('proveedor_movimientos');
    expect(
      movimientos.foreignKeys.map((f) => [f.referencedTableName, f.onDelete]),
    ).toEqual([
      ['proveedores', 'RESTRICT'],
      ['usuarios', 'SET NULL'],
    ]);
  });

  it('usa timestamp fuera de Postgres', async () => {
    const { runner, mock } = mockRunner('sqljs');
    await new CreateProveedores1798677900000().up(runner);
    const movimientos = mock.createTable.mock.calls[1][0];
    expect(movimientos.columns.find((c) => c.name === 'anulado_at')?.type).toBe(
      'timestamp',
    );
  });

  it('down revierte todo', async () => {
    const { runner, mock } = mockRunner('postgres');
    await new CreateProveedores1798677900000().down(runner);
    expect(mock.dropTable.mock.calls.map((c) => c[0])).toEqual([
      'proveedor_movimientos',
      'proveedores',
    ]);
    expect(mock.dropColumn.mock.calls.map((c) => `${c[0]}.${c[1]}`)).toEqual([
      'cotizacion_items.cancelado',
      'cotizacion_items.cobro_operador',
      'cotizacion_items.neto_unitario',
      'cotizacion_items.proveedor_id',
      'productos.proveedor_id',
    ]);
    expect(mock.dropForeignKey).toHaveBeenCalledWith(
      'productos',
      'FK_productos_proveedor',
    );
  });
});
