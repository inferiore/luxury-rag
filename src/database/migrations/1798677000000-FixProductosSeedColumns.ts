import { MigrationInterface, QueryRunner } from 'typeorm';
import { catalogToProductoRows } from '../seeds/catalogo-to-productos';
import { CATALOGO_SNAPSHOT } from '../seeds/catalogo.snapshot';
import { updateProductosBySlug } from '../seeds/write-productos';

/**
 * Corrige los productos cargados por la primera versión de
 * SeedProductosCatalogo1798676900000: con la entidad Producto registrada,
 * TypeORM descartó las columnas snake_case y quedaron precio 0, sin
 * embarque, descripción ni metadata. Reescribe esas columnas por slug con
 * los valores del catálogo. En una base nueva (seed ya corregido) es un
 * no-op en la práctica: escribe los mismos valores.
 *
 * Solo toca productos del catálogo por slug; neto, costo del muelle y precio
 * dólar del catálogo son null, así que si alguien ya los completó a mano
 * después del seed se sobrescribirían — al correr esta migración todavía no
 * existía forma de editarlos con datos reales (precio_publico estaba en 0).
 */
export class FixProductosSeedColumns1798677000000 implements MigrationInterface {
  name = 'FixProductosSeedColumns1798677000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await updateProductosBySlug(
      queryRunner,
      catalogToProductoRows(CATALOGO_SNAPSHOT),
    );
  }

  public async down(): Promise<void> {
    // Sin reversa: restaurar los valores erróneos (precio 0) no tiene sentido.
  }
}
