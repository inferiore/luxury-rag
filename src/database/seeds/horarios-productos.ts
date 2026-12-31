import { randomUUID } from 'crypto';
import type { QueryRunner } from 'typeorm';
import { parseHoraDeTexto } from '../../modules/productos/horario';

/**
 * Datos de horario de spec 15, con SQL parametrizado del driver activo (sin
 * entidades, igual que write-productos.ts). Vive fuera de migrations/ para
 * que el glob de TypeORM no lo cargue como migración.
 */

export const CITYTOUR_SLUG = 'citytour';
export const CITYTOUR_TARDE_SLUG = 'citytour-tarde';
export const CITYTOUR_MANANA = { inicio: '08:00', fin: '12:00' };
export const CITYTOUR_TARDE = { inicio: '13:00', fin: '17:00' };

/** Columnas que se copian del City Tour original al duplicado de la tarde. */
export const COLUMNAS_COPIADAS = [
  'nombre',
  'destino',
  'neto',
  'costo_muelle',
  'precio_publico',
  'precio_dolar',
  'moneda',
  'descripcion',
  'lugar_embarque',
  'activo',
  'metadata',
] as const;

function sql(queryRunner: QueryRunner) {
  const { driver } = queryRunner.connection;
  return {
    e: (name: string) => driver.escape(name),
    p: (name: string, index: number) => driver.createParameter(name, index),
  };
}

/** El driver de Postgres devuelve jsonb como objeto; SQLite/MySQL como texto. */
function jsonParam(value: unknown): unknown {
  if (value === null || value === undefined) return null;
  return typeof value === 'string' ? value : JSON.stringify(value);
}

async function setHorario(
  queryRunner: QueryRunner,
  slug: string,
  inicio: string | null,
  fin: string | null,
): Promise<void> {
  const { e, p } = sql(queryRunner);
  await queryRunner.query(
    `UPDATE ${e('productos')} SET ${e('hora_inicio')} = ${p('inicio', 0)}, ${e('hora_fin')} = ${p('fin', 1)} WHERE ${e('slug')} = ${p('slug', 2)}`,
    [inicio, fin, slug],
  );
}

async function findBySlug(
  queryRunner: QueryRunner,
  slug: string,
): Promise<Record<string, unknown> | null> {
  const { e, p } = sql(queryRunner);
  const rows = (await queryRunner.query(
    `SELECT ${['id', ...COLUMNAS_COPIADAS].map(e).join(', ')} FROM ${e('productos')} WHERE ${e('slug')} = ${p('slug', 0)}`,
    [slug],
  )) as Record<string, unknown>[];
  return rows[0] ?? null;
}

/**
 * City Tour mañana (08:00–12:00) y su duplicado de la tarde (13:00–17:00),
 * creado solo si no existe. Idempotente. Si no hay City Tour no hace nada.
 */
export async function aplicarHorariosCityTour(
  queryRunner: QueryRunner,
): Promise<void> {
  const original = await findBySlug(queryRunner, CITYTOUR_SLUG);
  if (!original) return;
  await setHorario(
    queryRunner,
    CITYTOUR_SLUG,
    CITYTOUR_MANANA.inicio,
    CITYTOUR_MANANA.fin,
  );

  if (await findBySlug(queryRunner, CITYTOUR_TARDE_SLUG)) {
    await setHorario(
      queryRunner,
      CITYTOUR_TARDE_SLUG,
      CITYTOUR_TARDE.inicio,
      CITYTOUR_TARDE.fin,
    );
    return;
  }

  const { e, p } = sql(queryRunner);
  const columnas = [
    'id',
    'slug',
    ...COLUMNAS_COPIADAS,
    'hora_inicio',
    'hora_fin',
  ];
  const valores = [
    randomUUID(),
    CITYTOUR_TARDE_SLUG,
    ...COLUMNAS_COPIADAS.map((c) =>
      c === 'metadata' ? jsonParam(original[c]) : original[c],
    ),
    CITYTOUR_TARDE.inicio,
    CITYTOUR_TARDE.fin,
  ];
  await queryRunner.query(
    `INSERT INTO ${e('productos')} (${columnas.map(e).join(', ')}) VALUES (${columnas.map((c, i) => p(c, i)).join(', ')})`,
    valores,
  );
}

/**
 * Prellena `hora_inicio` de los productos que no la tienen con la primera
 * hora del texto de embarque. `hora_fin` no se adivina.
 */
export async function prellenarHorasDeEmbarque(
  queryRunner: QueryRunner,
): Promise<void> {
  const { e, p } = sql(queryRunner);
  const rows = (await queryRunner.query(
    `SELECT ${e('id')}, ${e('lugar_embarque')} FROM ${e('productos')} WHERE ${e('hora_inicio')} IS NULL`,
  )) as { id: string; lugar_embarque: string | null }[];
  for (const row of rows) {
    const hora = parseHoraDeTexto(row.lugar_embarque);
    if (!hora) continue;
    await queryRunner.query(
      `UPDATE ${e('productos')} SET ${e('hora_inicio')} = ${p('hora', 0)} WHERE ${e('id')} = ${p('id', 1)}`,
      [hora, row.id],
    );
  }
}

/**
 * Reversa: quita el duplicado de la tarde (sus líneas de cotización quedan
 * con producto_id NULL; conservan nombre y precio copiados) y limpia todas
 * las horas.
 */
export async function revertirHorarios(
  queryRunner: QueryRunner,
): Promise<void> {
  const { e, p } = sql(queryRunner);
  const tarde = await findBySlug(queryRunner, CITYTOUR_TARDE_SLUG);
  if (tarde) {
    await queryRunner.query(
      `UPDATE ${e('cotizacion_items')} SET ${e('producto_id')} = NULL WHERE ${e('producto_id')} = ${p('id', 0)}`,
      [tarde.id],
    );
    await queryRunner.query(
      `DELETE FROM ${e('productos')} WHERE ${e('id')} = ${p('id', 0)}`,
      [tarde.id],
    );
  }
  await queryRunner.query(
    `UPDATE ${e('productos')} SET ${e('hora_inicio')} = NULL, ${e('hora_fin')} = NULL`,
  );
}
