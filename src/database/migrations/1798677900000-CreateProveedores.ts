import {
  MigrationInterface,
  QueryRunner,
  Table,
  TableColumn,
  TableColumnOptions,
  TableForeignKey,
  TableIndex,
} from 'typeorm';
import { portableTypes } from '../portable-types';

/**
 * Spec 19: proveedores (operadores logísticos) y su cuenta corriente.
 *
 * - `proveedores`: datos del operador y de su cuenta bancaria. Sin borrado
 *   físico (`activo`).
 * - `productos.proveedor_id`: operador fijo del tour (SET NULL).
 * - `cotizacion_items`: operador, neto unitario y cobro del operador copiados
 *   del tour y editables por línea, y `cancelado` para sacar la línea del
 *   estado de cuenta. Las líneas existentes quedan con neto NULL ("sin neto").
 * - `proveedor_movimientos`: pagos entre la agencia y el operador (se anulan,
 *   no se borran). El saldo se calcula; no se guarda.
 *
 * API de esquema de TypeORM para ser portable entre motores.
 */
export class CreateProveedores1798677900000 implements MigrationInterface {
  name = 'CreateProveedores1798677900000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    const t = portableTypes(queryRunner);
    const id: TableColumnOptions = {
      name: 'id',
      type: 'uuid',
      isPrimary: true,
      isGenerated: true,
      generationStrategy: 'uuid',
    };
    const texto = (name: string, length: number): TableColumnOptions => ({
      name,
      type: 'varchar',
      length: String(length),
      isNullable: true,
    });
    const creado: TableColumnOptions = {
      name: 'created_at',
      type: t.timestamp,
      default: 'CURRENT_TIMESTAMP',
    };

    await queryRunner.createTable(
      new Table({
        name: 'proveedores',
        columns: [
          id,
          { name: 'nombre', type: 'varchar', length: '200' },
          texto('nit', 30),
          texto('contacto_nombre', 200),
          texto('telefono', 30),
          texto('email', 200),
          texto('banco', 120),
          texto('tipo_cuenta', 30),
          texto('numero_cuenta', 40),
          texto('titular_cuenta', 200),
          { name: 'notas', type: 'text', isNullable: true },
          { name: 'activo', type: 'boolean', default: true },
          creado,
          {
            name: 'updated_at',
            type: t.timestamp,
            default: 'CURRENT_TIMESTAMP',
          },
        ],
      }),
    );

    await queryRunner.addColumn(
      'productos',
      new TableColumn({ name: 'proveedor_id', type: 'uuid', isNullable: true }),
    );
    await queryRunner.createForeignKey(
      'productos',
      new TableForeignKey({
        name: 'FK_productos_proveedor',
        columnNames: ['proveedor_id'],
        referencedTableName: 'proveedores',
        referencedColumnNames: ['id'],
        onDelete: 'SET NULL',
      }),
    );

    await queryRunner.addColumns('cotizacion_items', [
      new TableColumn({ name: 'proveedor_id', type: 'uuid', isNullable: true }),
      new TableColumn({
        name: 'neto_unitario',
        type: 'decimal',
        precision: 14,
        scale: 2,
        isNullable: true,
      }),
      new TableColumn({
        name: 'cobro_operador',
        type: 'decimal',
        precision: 14,
        scale: 2,
        isNullable: true,
      }),
      new TableColumn({ name: 'cancelado', type: 'boolean', default: false }),
    ]);
    await queryRunner.createForeignKey(
      'cotizacion_items',
      new TableForeignKey({
        name: 'FK_cotizacion_items_proveedor',
        columnNames: ['proveedor_id'],
        referencedTableName: 'proveedores',
        referencedColumnNames: ['id'],
        onDelete: 'SET NULL',
      }),
    );
    await queryRunner.createIndex(
      'cotizacion_items',
      new TableIndex({
        name: 'IDX_cotizacion_items_proveedor',
        columnNames: ['proveedor_id'],
      }),
    );

    await queryRunner.createTable(
      new Table({
        name: 'proveedor_movimientos',
        columns: [
          id,
          { name: 'proveedor_id', type: 'uuid' },
          { name: 'direccion', type: 'varchar', length: '20' },
          { name: 'monto', type: 'decimal', precision: 14, scale: 2 },
          { name: 'fecha', type: 'date' },
          { name: 'metodo', type: 'varchar', length: '20' },
          texto('referencia', 200),
          { name: 'notas', type: 'text', isNullable: true },
          { name: 'creado_por', type: 'uuid', isNullable: true },
          { name: 'anulado_at', type: t.timestamp, isNullable: true },
          creado,
        ],
        foreignKeys: [
          new TableForeignKey({
            name: 'FK_proveedor_movimientos_proveedor',
            columnNames: ['proveedor_id'],
            referencedTableName: 'proveedores',
            referencedColumnNames: ['id'],
            onDelete: 'RESTRICT',
          }),
          new TableForeignKey({
            name: 'FK_proveedor_movimientos_creado_por',
            columnNames: ['creado_por'],
            referencedTableName: 'usuarios',
            referencedColumnNames: ['id'],
            onDelete: 'SET NULL',
          }),
        ],
        indices: [
          new TableIndex({
            name: 'IDX_proveedor_movimientos_proveedor',
            columnNames: ['proveedor_id'],
          }),
        ],
      }),
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropTable('proveedor_movimientos', true);
    await queryRunner.dropIndex(
      'cotizacion_items',
      'IDX_cotizacion_items_proveedor',
    );
    await queryRunner.dropForeignKey(
      'cotizacion_items',
      'FK_cotizacion_items_proveedor',
    );
    await queryRunner.dropColumn('cotizacion_items', 'cancelado');
    await queryRunner.dropColumn('cotizacion_items', 'cobro_operador');
    await queryRunner.dropColumn('cotizacion_items', 'neto_unitario');
    await queryRunner.dropColumn('cotizacion_items', 'proveedor_id');
    await queryRunner.dropForeignKey('productos', 'FK_productos_proveedor');
    await queryRunner.dropColumn('productos', 'proveedor_id');
    await queryRunner.dropTable('proveedores', true);
  }
}
