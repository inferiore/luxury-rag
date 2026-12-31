import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { decimalTransformer } from '../../../database/decimal.transformer';
import { Cotizacion } from '../../cotizaciones/entities/cotizacion.entity';
import { Usuario } from '../../usuarios/entities/usuario.entity';
import type { ReciboCaja } from './recibo-caja.entity';

export const METODOS_PAGO = [
  'bold',
  'efectivo',
  'transferencia',
  'otro',
] as const;
export type MetodoPago = (typeof METODOS_PAGO)[number];
/** Métodos que se registran a mano (ya recibidos): todos menos Bold. */
export const METODOS_PAGO_MANUAL = [
  'efectivo',
  'transferencia',
  'otro',
] as const;
export type MetodoPagoManual = (typeof METODOS_PAGO_MANUAL)[number];

export const ESTADOS_PAGO = [
  'pendiente',
  'pagado',
  'vencido',
  'anulado',
] as const;
export type EstadoPago = (typeof ESTADOS_PAGO)[number];

/**
 * Pago (o intento de pago) de una cotización (spec 14): un enlace de Bold
 * (`pendiente` hasta verificarlo) o un pago registrado a mano (nace
 * `pagado`). Nunca se borra: se anula.
 */
@Entity({ name: 'cotizacion_pagos' })
export class CotizacionPago {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'cotizacion_id', type: 'uuid' })
  cotizacionId: string;

  @ManyToOne(() => Cotizacion, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'cotizacion_id' })
  cotizacion?: Cotizacion;

  @Column({ type: 'varchar', length: 20 })
  metodo: MetodoPago;

  @Column({ type: 'varchar', length: 20, default: 'pendiente' })
  estado: EstadoPago;

  @Column({
    type: 'decimal',
    precision: 14,
    scale: 2,
    transformer: decimalTransformer,
  })
  monto: number;

  @Column({ type: 'varchar', length: 300, nullable: true })
  descripcion: string | null;

  @Column({
    name: 'bold_payment_link',
    type: 'varchar',
    length: 100,
    nullable: true,
  })
  boldPaymentLink: string | null;

  @Column({ name: 'bold_url', type: 'varchar', length: 500, nullable: true })
  boldUrl: string | null;

  @Column({ name: 'expires_at', type: 'timestamptz', nullable: true })
  expiresAt: Date | null;

  @Column({ name: 'pagado_at', type: 'timestamptz', nullable: true })
  pagadoAt: Date | null;

  @Column({ type: 'varchar', length: 200, nullable: true })
  referencia: string | null;

  @Column({ name: 'creado_por', type: 'uuid', nullable: true })
  creadoPorId: string | null;

  @ManyToOne(() => Usuario, { onDelete: 'SET NULL' })
  @JoinColumn({ name: 'creado_por' })
  creadoPor?: Usuario | null;

  @OneToOne('ReciboCaja', 'pago')
  recibo?: ReciboCaja | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
