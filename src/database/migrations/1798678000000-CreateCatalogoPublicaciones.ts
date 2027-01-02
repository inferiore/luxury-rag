import {
  MigrationInterface,
  QueryRunner,
  Table,
  TableForeignKey,
  TableIndex,
} from 'typeorm';
import { portableTypes } from '../portable-types';

/**
 * Spec 20: historial de publicaciones del catálogo del sitio (archivo
 * compartido en la VM). Sin el JSON: solo huella, tamaño y cantidad de tours.
 * API de esquema de TypeORM para ser portable entre motores.
 */
export class CreateCatalogoPublicaciones1798678000000 implements MigrationInterface {
  name = 'CreateCatalogoPublicaciones1798678000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    const t = portableTypes(queryRunner);
    await queryRunner.createTable(
      new Table({
        name: 'catalogo_publicaciones',
        columns: [
          {
            name: 'id',
            type: 'uuid',
            isPrimary: true,
            isGenerated: true,
            generationStrategy: 'uuid',
          },
          {
            name: 'publicado_at',
            type: t.timestamp,
            default: 'CURRENT_TIMESTAMP',
          },
          { name: 'publicado_por', type: 'uuid', isNullable: true },
          { name: 'hash', type: 'varchar', length: '64' },
          { name: 'tamano_bytes', type: 'int' },
          { name: 'cantidad_tours', type: 'int' },
        ],
        foreignKeys: [
          new TableForeignKey({
            name: 'FK_catalogo_publicaciones_publicado_por',
            columnNames: ['publicado_por'],
            referencedTableName: 'usuarios',
            referencedColumnNames: ['id'],
            onDelete: 'SET NULL',
          }),
        ],
        indices: [
          new TableIndex({
            name: 'IDX_catalogo_publicaciones_publicado_at',
            columnNames: ['publicado_at'],
          }),
        ],
      }),
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropTable('catalogo_publicaciones', true);
  }
}
