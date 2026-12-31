import { MigrationInterface, QueryRunner } from 'typeorm';
import { catalogToProductoRows } from '../seeds/catalogo-to-productos';
import { CATALOGO_SNAPSHOT } from '../seeds/catalogo.snapshot';
import { insertProductos } from '../seeds/write-productos';

/**
 * Spec 12: carga inicial de `productos` desde website/catalogo.json (vía el
 * snapshot src/database/seeds/catalogo.snapshot.ts). SQL parametrizado por el
 * driver activo para ser portable e independiente de las entidades (ver
 * write-productos.ts). Los productos que ya existan por slug se omiten.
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

    await insertProductos(
      queryRunner,
      rows.filter((row) => !existingSlugs.has(row.slug)),
    );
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
