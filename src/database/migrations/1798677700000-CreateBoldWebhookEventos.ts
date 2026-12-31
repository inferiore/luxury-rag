import {
  MigrationInterface,
  QueryRunner,
  Table,
  TableForeignKey,
  TableIndex,
} from 'typeorm';
import { portableTypes } from '../portable-types';

/**
 * Spec 17: registro de las notificaciones del webhook de Bold. API de
 * esquema de TypeORM para ser portable entre motores.
 */
export class CreateBoldWebhookEventos1798677700000 implements MigrationInterface {
  name = 'CreateBoldWebhookEventos1798677700000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    const t = portableTypes(queryRunner);
    await queryRunner.createTable(
      new Table({
        name: 'bold_webhook_eventos',
        columns: [
          {
            name: 'id',
            type: 'uuid',
            isPrimary: true,
            isGenerated: true,
            generationStrategy: 'uuid',
          },
          {
            name: 'recibido_at',
            type: t.timestamp,
            default: 'CURRENT_TIMESTAMP',
          },
          { name: 'tipo', type: 'varchar', length: '50', isNullable: true },
          {
            name: 'evento_id',
            type: 'varchar',
            length: '100',
            isNullable: true,
            isUnique: true,
          },
          {
            name: 'payment_link',
            type: 'varchar',
            length: '100',
            isNullable: true,
          },
          { name: 'firma_valida', type: 'boolean' },
          {
            name: 'resultado',
            type: 'varchar',
            length: '20',
            default: "'pendiente'",
          },
          { name: 'detalle', type: 'varchar', length: '500', isNullable: true },
          { name: 'pago_id', type: 'uuid', isNullable: true },
          { name: 'payload', type: t.json, isNullable: true },
        ],
        foreignKeys: [
          new TableForeignKey({
            name: 'FK_bold_webhook_eventos_pago',
            columnNames: ['pago_id'],
            referencedTableName: 'cotizacion_pagos',
            referencedColumnNames: ['id'],
            onDelete: 'SET NULL',
          }),
        ],
        indices: [
          new TableIndex({
            name: 'IDX_bold_webhook_eventos_pago',
            columnNames: ['pago_id'],
          }),
          new TableIndex({
            name: 'IDX_bold_webhook_eventos_recibido',
            columnNames: ['recibido_at'],
          }),
        ],
      }),
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropTable('bold_webhook_eventos', true);
  }
}
