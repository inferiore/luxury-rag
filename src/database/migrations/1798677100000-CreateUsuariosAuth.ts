import {
  MigrationInterface,
  QueryRunner,
  Table,
  TableColumnOptions,
  TableForeignKey,
  TableIndex,
} from 'typeorm';
import { portableTypes } from '../portable-types';

/**
 * Spec 13: usuarios, sesiones y tokens de recuperación de contraseña.
 * API de esquema de TypeORM para ser portable entre motores.
 */
export class CreateUsuariosAuth1798677100000 implements MigrationInterface {
  name = 'CreateUsuariosAuth1798677100000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    const t = portableTypes(queryRunner);
    const id: TableColumnOptions = {
      name: 'id',
      type: 'uuid',
      isPrimary: true,
      isGenerated: true,
      generationStrategy: 'uuid',
    };
    const createdAt: TableColumnOptions = {
      name: 'created_at',
      type: t.timestamp,
      default: 'CURRENT_TIMESTAMP',
    };
    const userFk = (table: string) =>
      new TableForeignKey({
        name: `FK_${table}_usuario`,
        columnNames: ['usuario_id'],
        referencedTableName: 'usuarios',
        referencedColumnNames: ['id'],
        onDelete: 'CASCADE',
      });

    await queryRunner.createTable(
      new Table({
        name: 'usuarios',
        columns: [
          id,
          { name: 'email', type: 'varchar', length: '200', isUnique: true },
          { name: 'nombre', type: 'varchar', length: '200' },
          { name: 'password_hash', type: 'varchar', length: '255' },
          { name: 'rol', type: 'varchar', length: '20', default: "'asesor'" },
          { name: 'activo', type: 'boolean', default: true },
          { name: 'ultimo_login_at', type: t.timestamp, isNullable: true },
          createdAt,
          {
            name: 'updated_at',
            type: t.timestamp,
            default: 'CURRENT_TIMESTAMP',
          },
        ],
      }),
    );

    await queryRunner.createTable(
      new Table({
        name: 'sesiones',
        columns: [
          id,
          { name: 'usuario_id', type: 'uuid' },
          { name: 'token_hash', type: 'varchar', length: '64', isUnique: true },
          { name: 'expires_at', type: t.timestamp },
          createdAt,
        ],
        foreignKeys: [userFk('sesiones')],
        indices: [
          new TableIndex({
            name: 'IDX_sesiones_usuario',
            columnNames: ['usuario_id'],
          }),
        ],
      }),
    );

    await queryRunner.createTable(
      new Table({
        name: 'password_reset_tokens',
        columns: [
          id,
          { name: 'usuario_id', type: 'uuid' },
          { name: 'token_hash', type: 'varchar', length: '64', isUnique: true },
          { name: 'expires_at', type: t.timestamp },
          { name: 'used_at', type: t.timestamp, isNullable: true },
          createdAt,
        ],
        foreignKeys: [userFk('password_reset_tokens')],
        indices: [
          new TableIndex({
            name: 'IDX_password_reset_tokens_usuario',
            columnNames: ['usuario_id'],
          }),
        ],
      }),
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropTable('password_reset_tokens', true);
    await queryRunner.dropTable('sesiones', true);
    await queryRunner.dropTable('usuarios', true);
  }
}
