import { randomUUID } from 'crypto';
import { MigrationInterface, QueryRunner } from 'typeorm';
import {
  catalogToProductoRows,
  PRODUCTO_SEED_COLUMNS,
} from '../seeds/catalogo-to-productos';
import { CATALOGO_SNAPSHOT } from '../seeds/catalogo.snapshot';

/**
 * Spec 12: carga inicial de `productos` desde website/catalogo.json (vía el
 * snapshot src/database/seeds/catalogo.snapshot.ts). Usa el query builder de
 * TypeORM, no SQL crudo, para ser portable. Los productos que ya existan
 * por slug se omiten.
 */
export class SeedProductosCatalogo1798676900000 implements MigrationInterface {
  name = 'SeedProductosCatalogo1798676900000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    const rows = catalogToProductoRows(CATALOGO_SNAPSHOT);

    const existing: { slug: string }[] = await queryRunner.manager
      .createQueryBuilder()
      .select('p.slug', 'slug')
      .from('productos', 'p')
      .getRawMany();
    const existingSlugs = new Set(existing.map((r) => r.slug));

    const pending = rows
      .filter((row) => !existingSlugs.has(row.slug))
      // id generado aquí: solo Postgres tiene DEFAULT para uuid en la base.
      .map((row) => ({
        id: randomUUID(),
        ...row,
        metadata: JSON.stringify(row.metadata),
      }));
    if (!pending.length) return;

    // Sin entidad registrada, TypeORM no conoce las columnas: hay que
    // listarlas o genera `INSERT INTO productos VALUES (...)` sin nombres.
    await queryRunner.manager
      .createQueryBuilder()
      .insert()
      .into('productos', ['id', ...PRODUCTO_SEED_COLUMNS])
      .values(pending)
      .execute();
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    const slugs = catalogToProductoRows(CATALOGO_SNAPSHOT).map((r) => r.slug);
    await queryRunner.manager
      .createQueryBuilder()
      .delete()
      .from('productos')
      .where('slug IN (:...slugs)', { slugs })
      .execute();
  }
}
