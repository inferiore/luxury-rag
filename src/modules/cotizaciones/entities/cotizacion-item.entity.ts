import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { decimalTransformer } from '../../../database/decimal.transformer';
import { Producto } from '../../productos/entities/producto.entity';
import { Cotizacion } from './cotizacion.entity';

@Entity({ name: 'cotizacion_items' })
export class CotizacionItem {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'cotizacion_id', type: 'uuid' })
  cotizacionId: string;

  @ManyToOne(() => Cotizacion, (c) => c.items, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'cotizacion_id' })
  cotizacion?: Cotizacion;

  @Column({ name: 'producto_id', type: 'uuid', nullable: true })
  productoId: string | null;

  @ManyToOne(() => Producto, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'producto_id' })
  producto?: Producto | null;

  @Column({ type: 'int', default: 0 })
  orden: number;

  // Copia del nombre del producto al momento de cotizar (spec 12).
  @Column({ type: 'varchar', length: 200 })
  nombre: string;

  @Column({ type: 'text', nullable: true })
  descripcion: string | null;

  @Column({ name: 'fecha_servicio', type: 'date', nullable: true })
  fechaServicio: string | null;

  /** Horario "HH:MM" 24 h copiado del producto y editable por línea (spec 16). */
  @Column({ name: 'hora_inicio', type: 'varchar', length: 5, nullable: true })
  horaInicio: string | null;

  @Column({ name: 'hora_fin', type: 'varchar', length: 5, nullable: true })
  horaFin: string | null;

  @Column({ type: 'int', default: 1 })
  cantidad: number;

  @Column({
    name: 'precio_unitario',
    type: 'decimal',
    precision: 14,
    scale: 2,
    default: 0,
    transformer: decimalTransformer,
  })
  precioUnitario: number;

  @Column({
    type: 'decimal',
    precision: 14,
    scale: 2,
    default: 0,
    transformer: decimalTransformer,
  })
  subtotal: number;

  /**
   * Spec 19 (datos internos: nunca van al PDF, recibo, email ni .ics).
   * Operador que ejecuta el servicio: se copia del tour y es editable.
   */
  @Column({ name: 'proveedor_id', type: 'uuid', nullable: true })
  proveedorId: string | null;

  /** Neto por unidad que cobra el operador; se copia del tour. NULL = "sin neto". */
  @Column({
    name: 'neto_unitario',
    type: 'decimal',
    precision: 14,
    scale: 2,
    nullable: true,
    transformer: decimalTransformer,
  })
  netoUnitario: number | null;

  /** Lo que el operador cobra directamente al cliente. NULL = caso A (el neto). */
  @Column({
    name: 'cobro_operador',
    type: 'decimal',
    precision: 14,
    scale: 2,
    nullable: true,
    transformer: decimalTransformer,
  })
  cobroOperador: number | null;

  /** Servicio que no se realizó: sale del estado de cuenta del operador. */
  @Column({ type: 'boolean', default: false })
  cancelado: boolean;
}
