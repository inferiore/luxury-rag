import { QueryRunner, Table, TableColumn } from 'typeorm';
import { AddScopesToApiClients1798676700000 } from './migrations/1798676700000-AddScopesToApiClients';
import { CreateCotizacionesSchema1798676800000 } from './migrations/1798676800000-CreateCotizacionesSchema';
import { SeedProductosCatalogo1798676900000 } from './migrations/1798676900000-SeedProductosCatalogo';
import { catalogToProductoRows } from './seeds/catalogo-to-productos';
import { CATALOGO_SNAPSHOT } from './seeds/catalogo.snapshot';

/**
 * Migraciones de spec 12 con QueryRunner mockeado (sin base de datos).
 * La verificación contra un motor real se hace aparte (SQLite / Supabase).
 */
function mockQueryRunner(driver: string) {
  const qb = {
    select: jest.fn().mockReturnThis(),
    from: jest.fn().mockReturnThis(),
    getRawMany: jest.fn().mockResolvedValue([]),
    insert: jest.fn().mockReturnThis(),
    into: jest.fn().mockReturnThis(),
    values: jest.fn().mockReturnThis(),
    delete: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    execute: jest.fn().mockResolvedValue(undefined),
  };
  const runner = {
    connection: { options: { type: driver } },
    addColumn: jest.fn(),
    dropColumn: jest.fn(),
    createTable: jest.fn(),
    dropTable: jest.fn(),
    manager: { createQueryBuilder: jest.fn(() => qb) },
  };
  return { runner: runner as unknown as QueryRunner, mock: runner, qb };
}

describe('AddScopesToApiClients1798676700000', () => {
  it('agrega y quita la columna scopes', async () => {
    const { runner, mock } = mockQueryRunner('postgres');
    const migration = new AddScopesToApiClients1798676700000();

    await migration.up(runner);
    const [table, column] = mock.addColumn.mock.calls[0] as [
      string,
      TableColumn,
    ];
    expect(table).toBe('api_clients');
    expect(column.name).toBe('scopes');
    expect(column.isNullable).toBe(false);

    await migration.down(runner);
    expect(mock.dropColumn).toHaveBeenCalledWith('api_clients', 'scopes');
  });
});

describe('CreateCotizacionesSchema1798676800000', () => {
  const tablesFor = async (driver: string) => {
    const { runner, mock } = mockQueryRunner(driver);
    await new CreateCotizacionesSchema1798676800000().up(runner);
    return mock.createTable.mock.calls.map(([t]) => t as Table);
  };

  it('crea las cuatro tablas en orden de dependencias', async () => {
    const tables = await tablesFor('postgres');
    expect(tables.map((t) => t.name)).toEqual([
      'clientes',
      'productos',
      'cotizaciones',
      'cotizacion_items',
    ]);
  });

  it('clientes tiene las columnas pedidas y unicidad por identificación', async () => {
    const [clientes] = await tablesFor('postgres');
    expect(clientes.columns.map((c) => c.name)).toEqual(
      expect.arrayContaining([
        'nombres_apellidos',
        'telefono',
        'email',
        'ciudad',
        'tipo_identificacion',
        'numero_identificacion',
      ]),
    );
    expect(clientes.uniques[0].columnNames).toEqual([
      'tipo_identificacion',
      'numero_identificacion',
    ]);
  });

  it('usa jsonb/timestamptz en Postgres y json/timestamp en otros motores', async () => {
    const pg = (await tablesFor('postgres'))[1];
    const mysql = (await tablesFor('mysql'))[1];
    const col = (t: Table, n: string) => t.columns.find((c) => c.name === n)!;
    expect(col(pg, 'metadata').type).toBe('jsonb');
    expect(col(pg, 'created_at').type).toBe('timestamptz');
    expect(col(mysql, 'metadata').type).toBe('json');
    expect(col(mysql, 'created_at').type).toBe('timestamp');
  });

  it('define las FKs con cascade / set null / restrict', async () => {
    const [, , cotizaciones, items] = await tablesFor('postgres');
    expect(cotizaciones.foreignKeys[0].onDelete).toBe('RESTRICT');
    expect(items.foreignKeys.map((fk) => fk.onDelete)).toEqual([
      'CASCADE',
      'SET NULL',
    ]);
  });

  it('down elimina las tablas en orden inverso', async () => {
    const { runner, mock } = mockQueryRunner('postgres');
    await new CreateCotizacionesSchema1798676800000().down(runner);
    expect(
      mock.dropTable.mock.calls.map((call) => (call as unknown[])[0]),
    ).toEqual(['cotizacion_items', 'cotizaciones', 'productos', 'clientes']);
  });
});

describe('SeedProductosCatalogo1798676900000', () => {
  const total = catalogToProductoRows(CATALOGO_SNAPSHOT).length;

  it('inserta todos los productos con columnas explícitas, id y metadata serializada', async () => {
    const { runner, qb } = mockQueryRunner('postgres');
    await new SeedProductosCatalogo1798676900000().up(runner);

    const [table, columns] = qb.into.mock.calls[0] as [string, string[]];
    expect(table).toBe('productos');
    expect(columns[0]).toBe('id');
    const values = (qb.values.mock.calls[0] as unknown[])[0] as Record<
      string,
      unknown
    >[];
    expect(values).toHaveLength(total);
    expect(typeof values[0].id).toBe('string');
    expect(typeof values[0].metadata).toBe('string');
  });

  it('omite los productos cuyo slug ya existe', async () => {
    const { runner, qb } = mockQueryRunner('postgres');
    qb.getRawMany.mockResolvedValue([{ slug: 'pao-pao' }]);
    await new SeedProductosCatalogo1798676900000().up(runner);
    const values = (qb.values.mock.calls[0] as unknown[])[0] as {
      slug: string;
    }[];
    expect(values).toHaveLength(total - 1);
    expect(values.some((v) => v.slug === 'pao-pao')).toBe(false);
  });

  it('no inserta nada si todos ya existen', async () => {
    const { runner, qb } = mockQueryRunner('postgres');
    qb.getRawMany.mockResolvedValue(
      catalogToProductoRows(CATALOGO_SNAPSHOT).map((r) => ({ slug: r.slug })),
    );
    await new SeedProductosCatalogo1798676900000().up(runner);
    expect(qb.insert).not.toHaveBeenCalled();
  });

  it('down borra solo los slugs del catálogo', async () => {
    const { runner, qb } = mockQueryRunner('postgres');
    await new SeedProductosCatalogo1798676900000().down(runner);
    expect(qb.from).toHaveBeenCalledWith('productos');
    const [, params] = qb.where.mock.calls[0] as [string, { slugs: string[] }];
    expect(params.slugs).toHaveLength(total);
  });
});
