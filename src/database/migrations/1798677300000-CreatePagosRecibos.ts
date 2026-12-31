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
 * Spec 14: pagos de cotizaciones (enlaces Bold y pagos manuales) y recibos
 * de caja. API de esquema de TypeORM para ser portable entre motores.
 */
export class CreatePagosRecibos1798677300000 implements MigrationInterface {
  name = 'CreatePagosRecibos1798677300000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    const t = portableTypes(queryRunner);
    const id: TableColumnOptions = {
      name: 'id',
      type: 'uuid',
      isPrimary: true,
      isGenerated: true,
      generationStrategy: 'uuid',
    };
    const money = (name: string): TableColumnOptions => ({
      name,
      type: 'decimal',
      precision: 14,
      scale: 2,
    });
    const ts = (name: string): TableColumnOptions => ({
      name,
      type: t.timestamp,
      isNullable: true,
    });
    const createdAt: TableColumnOptions = {
      name: 'created_at',
      type: t.timestamp,
      default: 'CURRENT_TIMESTAMP',
    };
    const cotizacionFk = (table: string) =>
      new TableForeignKey({
        name: `FK_${table}_cotizacion`,
        columnNames: ['cotizacion_id'],
        referencedTableName: 'cotizaciones',
        referencedColumnNames: ['id'],
        onDelete: 'CASCADE',
      });

    await queryRunner.createTable(
      new Table({
        name: 'cotizacion_pagos',
        columns: [
          id,
          { name: 'cotizacion_id', type: 'uuid' },
          { name: 'metodo', type: 'varchar', length: '20' },
          {
            name: 'estado',
            type: 'varchar',
            length: '20',
            default: "'pendiente'",
          },
          money('monto'),
          {
            name: 'descripcion',
            type: 'varchar',
            length: '300',
            isNullable: true,
          },
          {
            name: 'bold_payment_link',
            type: 'varchar',
            length: '100',
            isNullable: true,
          },
          {
            name: 'bold_url',
            type: 'varchar',
            length: '500',
            isNullable: true,
          },
          ts('expires_at'),
          ts('pagado_at'),
          {
            name: 'referencia',
            type: 'varchar',
            length: '200',
            isNullable: true,
          },
          { name: 'creado_por', type: 'uuid', isNullable: true },
          createdAt,
          {
            name: 'updated_at',
            type: t.timestamp,
            default: 'CURRENT_TIMESTAMP',
          },
        ],
        foreignKeys: [
          cotizacionFk('cotizacion_pagos'),
          new TableForeignKey({
            name: 'FK_cotizacion_pagos_creado_por',
            columnNames: ['creado_por'],
            referencedTableName: 'usuarios',
            referencedColumnNames: ['id'],
            onDelete: 'SET NULL',
          }),
        ],
        indices: [
          new TableIndex({
            name: 'IDX_cotizacion_pagos_cotizacion',
            columnNames: ['cotizacion_id'],
          }),
        ],
      }),
    );

    await queryRunner.createTable(
      new Table({
        name: 'recibos_caja',
        columns: [
          id,
          { name: 'numero', type: 'int', isUnique: true },
          { name: 'pago_id', type: 'uuid', isUnique: true },
          { name: 'cotizacion_id', type: 'uuid' },
          money('monto'),
          money('total_cotizacion'),
          money('saldo_pendiente'),
          { name: 'concepto', type: 'varchar', length: '300' },
          { name: 'fecha', type: 'date' },
          {
            name: 'pdf_path',
            type: 'varchar',
            length: '500',
            isNullable: true,
          },
          { name: 'pdf_hash', type: 'varchar', length: '64', isNullable: true },
          ts('pdf_generated_at'),
          ts('enviado_at'),
          {
            name: 'enviado_a',
            type: 'varchar',
            length: '500',
            isNullable: true,
          },
          ts('anulado_at'),
          createdAt,
        ],
        foreignKeys: [
          new TableForeignKey({
            name: 'FK_recibos_caja_pago',
            columnNames: ['pago_id'],
            referencedTableName: 'cotizacion_pagos',
            referencedColumnNames: ['id'],
            onDelete: 'CASCADE',
          }),
          cotizacionFk('recibos_caja'),
        ],
        indices: [
          new TableIndex({
            name: 'IDX_recibos_caja_cotizacion',
            columnNames: ['cotizacion_id'],
          }),
        ],
      }),
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropTable('recibos_caja', true);
    await queryRunner.dropTable('cotizacion_pagos', true);
  }
}
