import { randomUUID } from 'crypto';
import type { QueryRunner } from 'typeorm';
import {
  PRODUCTO_SEED_COLUMNS,
  type ProductoSeedRow,
} from './catalogo-to-productos';

/**
 * Escribe filas de `productos` con SQL parametrizado generado por el driver
 * activo (placeholders `$1` en Postgres, `?` en MySQL/SQLite; nombres de
 * columna escapados por el driver).
 *
 * No se usa el query builder con `.into('productos')` porque, cuando la
 * entidad Producto está registrada en el DataSource (producción), TypeORM
 * resuelve la tabla a esa entidad y espera propiedades camelCase
 * (precioPublico…): las claves snake_case se descartan en silencio y las
 * columnas quedan en su DEFAULT. Este camino no depende de las entidades.
 */
function toParams(row: ProductoSeedRow): unknown[] {
  return PRODUCTO_SEED_COLUMNS.map((column) => {
    const value = row[column];
    if (column === 'metadata') return JSON.stringify(value);
    if (column === 'activo') return value ? 1 : 0;
    return value;
  });
}

export async function insertProductos(
  queryRunner: QueryRunner,
  rows: ProductoSeedRow[],
): Promise<void> {
  const { driver } = queryRunner.connection;
  const columns = ['id', ...PRODUCTO_SEED_COLUMNS];
  const sql = `INSERT INTO ${driver.escape('productos')} (${columns
    .map((c) => driver.escape(c))
    .join(', ')}) VALUES (${columns
    .map((c, i) => driver.createParameter(c, i))
    .join(', ')})`;

  for (const row of rows) {
    // id generado aquí: solo Postgres tiene DEFAULT para uuid en la base.
    await queryRunner.query(sql, [randomUUID(), ...toParams(row)]);
  }
}

/** Actualiza por slug todas las columnas del seed (no toca id ni timestamps). */
export async function updateProductosBySlug(
  queryRunner: QueryRunner,
  rows: ProductoSeedRow[],
): Promise<void> {
  const { driver } = queryRunner.connection;
  const sets = PRODUCTO_SEED_COLUMNS.map(
    (c, i) => `${driver.escape(c)} = ${driver.createParameter(c, i)}`,
  ).join(', ');
  const slugParam = driver.createParameter(
    'where_slug',
    PRODUCTO_SEED_COLUMNS.length,
  );
  const sql = `UPDATE ${driver.escape('productos')} SET ${sets} WHERE ${driver.escape('slug')} = ${slugParam}`;

  for (const row of rows) {
    await queryRunner.query(sql, [...toParams(row), row.slug]);
  }
}
