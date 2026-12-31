import { MigrationInterface, QueryRunner, TableColumn } from 'typeorm';
import { portableTypes } from '../portable-types';

/**
 * Spec 12: referencia al último PDF generado de cada cotización (archivo en
 * PDF_STORAGE_DIR). Columnas en `cotizaciones` y no una tabla de historial:
 * solo interesa el PDF vigente, que se sobrescribe cuando cambia el contenido.
 */
export class AddPdfToCotizaciones1798677200000 implements MigrationInterface {
  name = 'AddPdfToCotizaciones1798677200000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    const t = portableTypes(queryRunner);
    await queryRunner.addColumns('cotizaciones', [
      new TableColumn({
        name: 'pdf_path',
        type: 'varchar',
        length: '500',
        isNullable: true,
      }),
      new TableColumn({
        name: 'pdf_hash',
        type: 'varchar',
        length: '64',
        isNullable: true,
      }),
      new TableColumn({
        name: 'pdf_generated_at',
        type: t.timestamp,
        isNullable: true,
      }),
    ]);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropColumn('cotizaciones', 'pdf_generated_at');
    await queryRunner.dropColumn('cotizaciones', 'pdf_hash');
    await queryRunner.dropColumn('cotizaciones', 'pdf_path');
  }
}
