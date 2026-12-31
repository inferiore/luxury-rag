import {
  MigrationInterface,
  QueryRunner,
  Table,
  TableColumnOptions,
  TableForeignKey,
  TableIndex,
  TableUnique,
} from 'typeorm';
import { portableTypes } from '../portable-types';

/**
 * Spec 12: clientes, productos, cotizaciones y cotizacion_items.
 * Definido con la API de esquema de TypeORM (no SQL crudo) para que sea
 * portable entre motores. Equivalente SQL para clientes SQL manuales:
 * db/sql/12-cotizaciones.sql.
 */
export class CreateCotizacionesSchema1798676800000 implements MigrationInterface {
  name = 'CreateCotizacionesSchema1798676800000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    const t = portableTypes(queryRunner);

    const id: TableColumnOptions = {
      name: 'id',
      type: 'uuid',
      isPrimary: true,
      isGenerated: true,
      generationStrategy: 'uuid',
    };
    const timestamps: TableColumnOptions[] = [
      { name: 'created_at', type: t.timestamp, default: 'CURRENT_TIMESTAMP' },
      { name: 'updated_at', type: t.timestamp, default: 'CURRENT_TIMESTAMP' },
    ];
    const money = (name: string, nullable = false): TableColumnOptions => ({
      name,
      type: 'decimal',
      precision: 14,
      scale: 2,
      isNullable: nullable,
      ...(nullable ? {} : { default: 0 }),
    });

    await queryRunner.createTable(
      new Table({
        name: 'clientes',
        columns: [
          id,
          { name: 'nombres_apellidos', type: 'varchar', length: '200' },
          { name: 'telefono', type: 'varchar', length: '30' },
          { name: 'email', type: 'varchar', length: '200', isNullable: true },
          { name: 'ciudad', type: 'varchar', length: '120', isNullable: true },
          { name: 'tipo_identificacion', type: 'varchar', length: '20' },
          { name: 'numero_identificacion', type: 'varchar', length: '30' },
          ...timestamps,
        ],
        uniques: [
          new TableUnique({
            name: 'UQ_clientes_identificacion',
            columnNames: ['tipo_identificacion', 'numero_identificacion'],
          }),
        ],
        indices: [
          new TableIndex({
            name: 'IDX_clientes_nombres_apellidos',
            columnNames: ['nombres_apellidos'],
          }),
          new TableIndex({
            name: 'IDX_clientes_numero_identificacion',
            columnNames: ['numero_identificacion'],
          }),
        ],
      }),
    );

    await queryRunner.createTable(
      new Table({
        name: 'productos',
        columns: [
          id,
          { name: 'slug', type: 'varchar', length: '80', isUnique: true },
          { name: 'nombre', type: 'varchar', length: '200' },
          { name: 'destino', type: 'varchar', length: '80' },
          money('neto', true),
          money('costo_muelle', true),
          money('precio_publico'),
          money('precio_dolar', true),
          { name: 'moneda', type: 'varchar', length: '3', default: "'COP'" },
          { name: 'descripcion', type: 'text', isNullable: true },
          { name: 'lugar_embarque', type: 'text', isNullable: true },
          { name: 'activo', type: 'boolean', default: true },
          { name: 'metadata', type: t.json, isNullable: true },
          ...timestamps,
        ],
        indices: [
          new TableIndex({
            name: 'IDX_productos_nombre',
            columnNames: ['nombre'],
          }),
          new TableIndex({
            name: 'IDX_productos_destino',
            columnNames: ['destino'],
          }),
        ],
      }),
    );

    await queryRunner.createTable(
      new Table({
        name: 'cotizaciones',
        columns: [
          id,
          { name: 'numero', type: 'int', isUnique: true },
          {
            name: 'tipo',
            type: 'varchar',
            length: '20',
            default: "'cotizacion'",
          },
          {
            name: 'estado',
            type: 'varchar',
            length: '20',
            default: "'borrador'",
          },
          { name: 'cliente_id', type: 'uuid' },
          { name: 'moneda', type: 'varchar', length: '3', default: "'COP'" },
          { name: 'fecha_emision', type: 'date' },
          money('subtotal'),
          money('descuento'),
          money('total'),
          { name: 'observaciones', type: 'text', isNullable: true },
          { name: 'enviada_at', type: t.timestamp, isNullable: true },
          {
            name: 'enviada_a',
            type: 'varchar',
            length: '200',
            isNullable: true,
          },
          ...timestamps,
        ],
        foreignKeys: [
          new TableForeignKey({
            name: 'FK_cotizaciones_cliente',
            columnNames: ['cliente_id'],
            referencedTableName: 'clientes',
            referencedColumnNames: ['id'],
            onDelete: 'RESTRICT',
          }),
        ],
        indices: [
          new TableIndex({
            name: 'IDX_cotizaciones_cliente',
            columnNames: ['cliente_id'],
          }),
        ],
      }),
    );

    await queryRunner.createTable(
      new Table({
        name: 'cotizacion_items',
        columns: [
          id,
          { name: 'cotizacion_id', type: 'uuid' },
          { name: 'producto_id', type: 'uuid', isNullable: true },
          { name: 'orden', type: 'int', default: 0 },
          { name: 'nombre', type: 'varchar', length: '200' },
          { name: 'descripcion', type: 'text', isNullable: true },
          { name: 'fecha_servicio', type: 'date', isNullable: true },
          { name: 'cantidad', type: 'int', default: 1 },
          money('precio_unitario'),
          money('subtotal'),
        ],
        foreignKeys: [
          new TableForeignKey({
            name: 'FK_cotizacion_items_cotizacion',
            columnNames: ['cotizacion_id'],
            referencedTableName: 'cotizaciones',
            referencedColumnNames: ['id'],
            onDelete: 'CASCADE',
          }),
          new TableForeignKey({
            name: 'FK_cotizacion_items_producto',
            columnNames: ['producto_id'],
            referencedTableName: 'productos',
            referencedColumnNames: ['id'],
            onDelete: 'SET NULL',
          }),
        ],
        indices: [
          new TableIndex({
            name: 'IDX_cotizacion_items_cotizacion',
            columnNames: ['cotizacion_id'],
          }),
        ],
      }),
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropTable('cotizacion_items', true);
    await queryRunner.dropTable('cotizaciones', true);
    await queryRunner.dropTable('productos', true);
    await queryRunner.dropTable('clientes', true);
  }
}
