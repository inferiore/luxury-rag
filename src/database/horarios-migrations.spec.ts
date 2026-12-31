import { QueryRunner, TableColumn } from 'typeorm';
import { AddHorarioToProductos1798677400000 } from './migrations/1798677400000-AddHorarioToProductos';
import { SeedHorariosProductos1798677500000 } from './migrations/1798677500000-SeedHorariosProductos';
import { AddHorarioToCotizacionItems1798677600000 } from './migrations/1798677600000-AddHorarioToCotizacionItems';
import {
  CITYTOUR_TARDE_SLUG,
  COLUMNAS_COPIADAS,
} from './seeds/horarios-productos';

/** QueryRunner mockeado: `query` responde según el SQL. Sin base de datos. */
function mockRunner(responder: (sql: string, params?: unknown[]) => unknown) {
  const query = jest.fn((sql: string, params?: unknown[]) =>
    Promise.resolve(responder(sql, params)),
  );
  const runner = {
    connection: {
      options: { type: 'postgres' },
      driver: {
        escape: (name: string) => `"${name}"`,
        createParameter: (_name: string, index: number) => `$${index + 1}`,
      },
    },
    query,
    addColumns: jest.fn(),
    dropColumn: jest.fn(),
  };
  return { runner: runner as unknown as QueryRunner, query, mock: runner };
}

const original = {
  id: 'ct-1',
  nombre: 'City Tour',
  destino: 'Cartagena',
  neto: null,
  costo_muelle: null,
  precio_publico: '180000.00',
  precio_dolar: null,
  moneda: 'COP',
  descripcion: 'Recorrido por la ciudad',
  lugar_embarque: 'Recogida en hotel',
  activo: true,
  metadata: { catalog_id: 'cartagena', images: ['https://x/1.webp'] },
};

describe('AddHorarioToProductos1798677400000', () => {
  it('agrega hora_inicio y hora_fin varchar(5) nullable y las quita', async () => {
    const { runner, mock } = mockRunner(() => undefined);
    const migration = new AddHorarioToProductos1798677400000();
    await migration.up(runner);
    const [table, columns] = mock.addColumns.mock.calls[0] as [
      string,
      TableColumn[],
    ];
    expect(table).toBe('productos');
    expect(
      columns.map((c) => [c.name, c.type, c.length, c.isNullable]),
    ).toEqual([
      ['hora_inicio', 'varchar', '5', true],
      ['hora_fin', 'varchar', '5', true],
    ]);
    await migration.down(runner);
    expect(mock.dropColumn).toHaveBeenCalledWith('productos', 'hora_fin');
    expect(mock.dropColumn).toHaveBeenCalledWith('productos', 'hora_inicio');
  });
});

describe('AddHorarioToCotizacionItems1798677600000', () => {
  it('agrega hora_inicio y hora_fin varchar(5) nullable a cotizacion_items y las quita', async () => {
    const { runner, mock } = mockRunner(() => undefined);
    const migration = new AddHorarioToCotizacionItems1798677600000();
    await migration.up(runner);
    const [table, columns] = mock.addColumns.mock.calls[0] as [
      string,
      TableColumn[],
    ];
    expect(table).toBe('cotizacion_items');
    expect(
      columns.map((c) => [c.name, c.type, c.length, c.isNullable]),
    ).toEqual([
      ['hora_inicio', 'varchar', '5', true],
      ['hora_fin', 'varchar', '5', true],
    ]);
    await migration.down(runner);
    expect(mock.dropColumn).toHaveBeenCalledWith(
      'cotizacion_items',
      'hora_fin',
    );
    expect(mock.dropColumn).toHaveBeenCalledWith(
      'cotizacion_items',
      'hora_inicio',
    );
  });
});

describe('SeedHorariosProductos1798677500000', () => {
  const migration = new SeedHorariosProductos1798677500000();

  it('pone el horario de la mañana, crea el duplicado de la tarde y prellena horas', async () => {
    const { runner, query } = mockRunner((sql, params) => {
      if (sql.startsWith('SELECT') && params?.[0] === 'citytour')
        return [original];
      if (sql.startsWith('SELECT') && params?.[0] === CITYTOUR_TARDE_SLUG)
        return [];
      if (sql.includes('IS NULL'))
        return [
          { id: 'a', lugar_embarque: 'Muelle · 7:30 a.m.' },
          { id: 'b', lugar_embarque: 'Torre del Reloj · 4:40 p.m.' },
          { id: 'c', lugar_embarque: 'Muelle La Bodeguita — Puerta #3' },
          { id: 'd', lugar_embarque: null },
        ];
      return undefined;
    });
    await migration.up(runner);

    const calls = query.mock.calls as [string, unknown[] | undefined][];
    expect(calls[1]).toEqual([
      'UPDATE "productos" SET "hora_inicio" = $1, "hora_fin" = $2 WHERE "slug" = $3',
      ['08:00', '12:00', 'citytour'],
    ]);

    const insert = calls.find(([sql]) => sql.startsWith('INSERT'));
    expect(insert?.[0]).toBe(
      `INSERT INTO "productos" ("id", "slug", ${COLUMNAS_COPIADAS.map((c) => `"${c}"`).join(', ')}, "hora_inicio", "hora_fin") VALUES (${Array.from({ length: COLUMNAS_COPIADAS.length + 4 }, (_, i) => `$${i + 1}`).join(', ')})`,
    );
    const valores = insert?.[1] as unknown[];
    expect(valores[1]).toBe('citytour-tarde');
    expect(valores[2]).toBe('City Tour');
    expect(valores[2 + COLUMNAS_COPIADAS.indexOf('precio_publico')]).toBe(
      '180000.00',
    );
    // metadata (objeto en Postgres) se serializa a JSON.
    expect(valores[2 + COLUMNAS_COPIADAS.indexOf('metadata')]).toBe(
      JSON.stringify(original.metadata),
    );
    expect(valores.slice(-2)).toEqual(['13:00', '17:00']);
    expect(valores[0]).not.toBe(original.id);

    const prellenado = calls
      .filter(([sql]) => sql.includes('SET "hora_inicio" = $1 WHERE "id"'))
      .map(([, params]) => params);
    expect(prellenado).toEqual([
      ['07:30', 'a'],
      ['16:40', 'b'],
    ]);
  });

  it('es idempotente: si ya existe el duplicado no lo vuelve a crear', async () => {
    const { runner, query } = mockRunner((sql, params) => {
      if (sql.startsWith('SELECT') && params?.[0] === 'citytour')
        return [original];
      if (sql.startsWith('SELECT') && params?.[0] === CITYTOUR_TARDE_SLUG)
        return [{ ...original, id: 'ct-2' }];
      if (sql.includes('IS NULL')) return [];
      return undefined;
    });
    await migration.up(runner);
    const calls = query.mock.calls as [string, unknown[] | undefined][];
    expect(calls.some(([sql]) => sql.startsWith('INSERT'))).toBe(false);
    expect(calls).toContainEqual([
      'UPDATE "productos" SET "hora_inicio" = $1, "hora_fin" = $2 WHERE "slug" = $3',
      ['13:00', '17:00', 'citytour-tarde'],
    ]);
  });

  it('sin City Tour solo prellena horas', async () => {
    const { runner, query } = mockRunner((sql) =>
      sql.startsWith('SELECT') ? [] : undefined,
    );
    await migration.up(runner);
    const calls = query.mock.calls as [string, unknown[] | undefined][];
    expect(calls.map(([sql]) => sql.split(' ')[0])).toEqual([
      'SELECT',
      'SELECT',
    ]);
  });

  it('metadata en texto (SQLite) se copia tal cual', async () => {
    const texto = '{"images":[]}';
    const { runner, query } = mockRunner((sql, params) => {
      if (sql.startsWith('SELECT') && params?.[0] === 'citytour')
        return [{ ...original, metadata: texto }];
      return sql.startsWith('SELECT') ? [] : undefined;
    });
    await migration.up(runner);
    const insert = (query.mock.calls as [string, unknown[]][]).find(([sql]) =>
      sql.startsWith('INSERT'),
    );
    expect(insert?.[1][2 + COLUMNAS_COPIADAS.indexOf('metadata')]).toBe(texto);
  });

  it('down desvincula y borra el duplicado y limpia las horas', async () => {
    const { runner, query } = mockRunner((sql, params) =>
      sql.startsWith('SELECT') && params?.[0] === CITYTOUR_TARDE_SLUG
        ? [{ id: 'ct-2' }]
        : undefined,
    );
    await migration.down(runner);
    const calls = query.mock.calls as [string, unknown[] | undefined][];
    expect(calls.slice(1)).toEqual([
      [
        'UPDATE "cotizacion_items" SET "producto_id" = NULL WHERE "producto_id" = $1',
        ['ct-2'],
      ],
      ['DELETE FROM "productos" WHERE "id" = $1', ['ct-2']],
      [
        'UPDATE "productos" SET "hora_inicio" = NULL, "hora_fin" = NULL',
        undefined,
      ],
    ]);
  });

  it('down sin duplicado solo limpia las horas', async () => {
    const { runner, query } = mockRunner((sql) =>
      sql.startsWith('SELECT') ? [] : undefined,
    );
    await migration.down(runner);
    expect(query).toHaveBeenCalledTimes(2);
  });
});
