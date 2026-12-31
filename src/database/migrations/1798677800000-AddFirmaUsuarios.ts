import {
  MigrationInterface,
  QueryRunner,
  TableColumn,
  TableForeignKey,
} from 'typeorm';
import { portableTypes } from '../portable-types';

/**
 * Spec 18: firma (imagen PNG/JPEG en base64) de cada usuario para los PDF, y
 * quién elaboró cada cotización (último usuario que la guardó), para poner
 * su nombre y su firma en "ELABORADO POR". API de esquema de TypeORM.
 */
export class AddFirmaUsuarios1798677800000 implements MigrationInterface {
  name = 'AddFirmaUsuarios1798677800000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    const t = portableTypes(queryRunner);
    await queryRunner.addColumns('usuarios', [
      new TableColumn({ name: 'firma_imagen', type: 'text', isNullable: true }),
      new TableColumn({
        name: 'firma_mime',
        type: 'varchar',
        length: '20',
        isNullable: true,
      }),
      new TableColumn({
        name: 'firma_updated_at',
        type: t.timestamp,
        isNullable: true,
      }),
    ]);
    await queryRunner.addColumn(
      'cotizaciones',
      new TableColumn({
        name: 'elaborado_por',
        type: 'uuid',
        isNullable: true,
      }),
    );
    await queryRunner.createForeignKey(
      'cotizaciones',
      new TableForeignKey({
        name: 'FK_cotizaciones_elaborado_por',
        columnNames: ['elaborado_por'],
        referencedTableName: 'usuarios',
        referencedColumnNames: ['id'],
        onDelete: 'SET NULL',
      }),
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropForeignKey(
      'cotizaciones',
      'FK_cotizaciones_elaborado_por',
    );
    await queryRunner.dropColumn('cotizaciones', 'elaborado_por');
    await queryRunner.dropColumn('usuarios', 'firma_updated_at');
    await queryRunner.dropColumn('usuarios', 'firma_mime');
    await queryRunner.dropColumn('usuarios', 'firma_imagen');
  }
}
