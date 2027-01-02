import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { decimalTransformer } from '../../../database/decimal.transformer';
import { Usuario } from '../../usuarios/entities/usuario.entity';
import { Proveedor } from './proveedor.entity';

/**
 * `agencia_a_proveedor`: la agencia le paga al operador (baja lo que le debe).
 * `proveedor_a_agencia`: el operador le paga a la agencia (baja lo que debe).
 */
export const DIRECCIONES_MOVIMIENTO = [
  'agencia_a_proveedor',
  'proveedor_a_agencia',
] as const;
export type DireccionMovimiento = (typeof DIRECCIONES_MOVIMIENTO)[number];

export const METODOS_MOVIMIENTO = [
  'transferencia',
  'efectivo',
  'otro',
] as const;
export type MetodoMovimiento = (typeof METODOS_MOVIMIENTO)[number];

/** Pago entre la agencia y un operador (spec 19). Se anula, no se borra. */
@Entity({ name: 'proveedor_movimientos' })
export class ProveedorMovimiento {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'proveedor_id', type: 'uuid' })
  proveedorId: string;

  @ManyToOne(() => Proveedor, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'proveedor_id' })
  proveedor?: Proveedor;

  @Column({ type: 'varchar', length: 20 })
  direccion: DireccionMovimiento;

  @Column({
    type: 'decimal',
    precision: 14,
    scale: 2,
    transformer: decimalTransformer,
  })
  monto: number;

  // DATE como string 'YYYY-MM-DD' para evitar corrimientos de zona horaria.
  @Column({ type: 'date' })
  fecha: string;

  @Column({ type: 'varchar', length: 20 })
  metodo: MetodoMovimiento;

  @Column({ type: 'varchar', length: 200, nullable: true })
  referencia: string | null;

  @Column({ type: 'text', nullable: true })
  notas: string | null;

  @Column({ name: 'creado_por', type: 'uuid', nullable: true })
  creadoPorId: string | null;

  @ManyToOne(() => Usuario, { onDelete: 'SET NULL' })
  @JoinColumn({ name: 'creado_por' })
  creadoPor?: Usuario | null;

  @Column({ name: 'anulado_at', type: 'timestamptz', nullable: true })
  anuladoAt: Date | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
}
