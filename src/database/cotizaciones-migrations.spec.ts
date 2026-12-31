import { QueryRunner, Table, TableColumn } from 'typeorm';
import { AddScopesToApiClients1798676700000 } from './migrations/1798676700000-AddScopesToApiClients';
import { CreateCotizacionesSchema1798676800000 } from './migrations/1798676800000-CreateCotizacionesSchema';
import { SeedProductosCatalogo1798676900000 } from './migrations/1798676900000-SeedProductosCatalogo';
import { FixProductosSeedColumns1798677000000 } from './migrations/1798677000000-FixProductosSeedColumns';
import { CreateUsuariosAuth1798677100000 } from './migrations/1798677100000-CreateUsuariosAuth';
import { AddPdfToCotizaciones1798677200000 } from './migrations/1798677200000-AddPdfToCotizaciones';
import { CreatePagosRecibos1798677300000 } from './migrations/1798677300000-CreatePagosRecibos';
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
    connection: {
      options: { type: driver },
      // Driver mínimo estilo Postgres: "col" y $n.
      driver: {
        escape: (name: string) => `"${name}"`,
        createParameter: (_name: string, index: number) => `$${index + 1}`,
      },
    },
    query: jest.fn().mockResolvedValue(undefined),
    addColumn: jest.fn(),
    addColumns: jest.fn(),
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
  const insertCalls = (mock: { query: jest.Mock }) =>
    mock.query.mock.calls as [string, unknown[]][];

  it('inserta cada producto con SQL parametrizado, columnas explícitas e id', async () => {
    const { runner, mock, qb } = mockQueryRunner('postgres');
    await new SeedProductosCatalogo1798676900000().up(runner);

    const calls = insertCalls(mock);
    expect(calls).toHaveLength(total);
    const [sql, params] = calls[0];
    expect(sql).toMatch(
      /^INSERT INTO "productos" \("id", "slug", "nombre", .*"metadata"\) VALUES \(\$1, \$2, .*\$13\)$/,
    );
    expect(typeof params[0]).toBe('string');
    expect(params[1]).toBe('pao-pao');
    expect(params[6]).toBe(390000); // precio_publico
    expect(params[11]).toBe(1); // activo
    expect(JSON.parse(params[12] as string)).toMatchObject({
      price_unit: 'COP / persona',
    });
    // No usa el query builder de insert (descartaba columnas con entidades).
    expect(qb.insert).not.toHaveBeenCalled();
  });

  it('omite los productos cuyo slug ya existe', async () => {
    const { runner, mock, qb } = mockQueryRunner('postgres');
    qb.getRawMany.mockResolvedValue([{ slug: 'pao-pao' }]);
    await new SeedProductosCatalogo1798676900000().up(runner);
    const slugs = insertCalls(mock).map(([, params]) => params[1]);
    expect(slugs).toHaveLength(total - 1);
    expect(slugs).not.toContain('pao-pao');
  });

  it('no inserta nada si todos ya existen', async () => {
    const { runner, mock, qb } = mockQueryRunner('postgres');
    qb.getRawMany.mockResolvedValue(
      catalogToProductoRows(CATALOGO_SNAPSHOT).map((r) => ({ slug: r.slug })),
    );
    await new SeedProductosCatalogo1798676900000().up(runner);
    expect(mock.query).not.toHaveBeenCalled();
  });

  it('down borra solo los slugs del catálogo', async () => {
    const { runner, qb } = mockQueryRunner('postgres');
    await new SeedProductosCatalogo1798676900000().down(runner);
    expect(qb.from).toHaveBeenCalledWith('productos');
    const [, params] = qb.where.mock.calls[0] as [string, { slugs: string[] }];
    expect(params.slugs).toHaveLength(total);
  });
});

describe('FixProductosSeedColumns1798677000000', () => {
  it('reescribe por slug todas las columnas del seed', async () => {
    const { runner, mock } = mockQueryRunner('postgres');
    await new FixProductosSeedColumns1798677000000().up(runner);

    const calls = mock.query.mock.calls as [string, unknown[]][];
    expect(calls).toHaveLength(catalogToProductoRows(CATALOGO_SNAPSHOT).length);
    const [sql, params] = calls[0];
    expect(sql).toMatch(
      /^UPDATE "productos" SET "slug" = \$1, .*"precio_publico" = \$6, .*"metadata" = \$12 WHERE "slug" = \$13$/,
    );
    expect(params[5]).toBe(390000);
    expect(params[12]).toBe('pao-pao');
  });

  it('down no hace nada', async () => {
    await expect(
      new FixProductosSeedColumns1798677000000().down(),
    ).resolves.toBeUndefined();
  });
});

describe('CreateUsuariosAuth1798677100000', () => {
  it('crea usuarios, sesiones y tokens con FKs en cascada y email único', async () => {
    const { runner, mock } = mockQueryRunner('postgres');
    await new CreateUsuariosAuth1798677100000().up(runner);
    const tables = mock.createTable.mock.calls.map((c) => (c as Table[])[0]);
    expect(tables.map((t) => t.name)).toEqual([
      'usuarios',
      'sesiones',
      'password_reset_tokens',
    ]);
    const [usuarios, sesiones, tokens] = tables;
    expect(usuarios.columns.find((c) => c.name === 'email')?.isUnique).toBe(
      true,
    );
    expect(
      sesiones.columns.find((c) => c.name === 'token_hash')?.isUnique,
    ).toBe(true);
    expect(sesiones.foreignKeys[0].onDelete).toBe('CASCADE');
    expect(tokens.foreignKeys[0].onDelete).toBe('CASCADE');
    expect(sesiones.columns.find((c) => c.name === 'expires_at')?.type).toBe(
      'timestamptz',
    );
  });

  it('down elimina las tablas en orden inverso', async () => {
    const { runner, mock } = mockQueryRunner('mysql');
    await new CreateUsuariosAuth1798677100000().down(runner);
    expect(mock.dropTable.mock.calls.map((c) => (c as unknown[])[0])).toEqual([
      'password_reset_tokens',
      'sesiones',
      'usuarios',
    ]);
  });
});

describe('AddPdfToCotizaciones1798677200000', () => {
  const columnsFor = async (driver: string) => {
    const { runner, mock } = mockQueryRunner(driver);
    await new AddPdfToCotizaciones1798677200000().up(runner);
    const [table, columns] = mock.addColumns.mock.calls[0] as [
      string,
      TableColumn[],
    ];
    return { table, columns };
  };

  it('agrega pdf_path, pdf_hash y pdf_generated_at opcionales a cotizaciones', async () => {
    const { table, columns } = await columnsFor('postgres');
    expect(table).toBe('cotizaciones');
    expect(columns.map((c) => [c.name, c.type, c.isNullable])).toEqual([
      ['pdf_path', 'varchar', true],
      ['pdf_hash', 'varchar', true],
      ['pdf_generated_at', 'timestamptz', true],
    ]);
  });

  it('usa timestamp portable fuera de Postgres', async () => {
    const { columns } = await columnsFor('sqljs');
    expect(columns[2].type).toBe('timestamp');
  });

  it('down quita las tres columnas', async () => {
    const { runner, mock } = mockQueryRunner('postgres');
    await new AddPdfToCotizaciones1798677200000().down(runner);
    expect(mock.dropColumn.mock.calls.map(([, c]) => c as string)).toEqual([
      'pdf_generated_at',
      'pdf_hash',
      'pdf_path',
    ]);
  });
});

describe('CreatePagosRecibos1798677300000', () => {
  it('crea cotizacion_pagos y recibos_caja con sus llaves foráneas', async () => {
    const { runner, mock } = mockQueryRunner('postgres');
    await new CreatePagosRecibos1798677300000().up(runner);
    const [pagos, recibos] = mock.createTable.mock.calls.map(
      ([t]) => t as Table,
    );
    expect(pagos.name).toBe('cotizacion_pagos');
    expect(recibos.name).toBe('recibos_caja');
    expect(pagos.columns.map((c) => c.name)).toEqual(
      expect.arrayContaining([
        'cotizacion_id',
        'metodo',
        'estado',
        'monto',
        'bold_payment_link',
        'bold_url',
        'expires_at',
        'pagado_at',
        'referencia',
        'creado_por',
      ]),
    );
    expect(
      pagos.foreignKeys.map((f) => [f.referencedTableName, f.onDelete]),
    ).toEqual([
      ['cotizaciones', 'CASCADE'],
      ['usuarios', 'SET NULL'],
    ]);
    const col = (name: string) => recibos.columns.find((c) => c.name === name)!;
    expect(col('numero').isUnique).toBe(true);
    expect(col('pago_id').isUnique).toBe(true);
    expect(col('anulado_at').type).toBe('timestamptz');
    expect(recibos.foreignKeys.map((f) => f.referencedTableName)).toEqual([
      'cotizacion_pagos',
      'cotizaciones',
    ]);
  });

  it('usa timestamp en motores que no son Postgres y down borra en orden', async () => {
    const { runner, mock } = mockQueryRunner('sqlite');
    const migration = new CreatePagosRecibos1798677300000();
    await migration.up(runner);
    const pagos = (mock.createTable.mock.calls as [Table][])[0][0];
    expect(pagos.columns.find((c) => c.name === 'pagado_at')!.type).toBe(
      'timestamp',
    );
    await migration.down(runner);
    expect(mock.dropTable.mock.calls.map(([t]) => t as string)).toEqual([
      'recibos_caja',
      'cotizacion_pagos',
    ]);
  });
});
