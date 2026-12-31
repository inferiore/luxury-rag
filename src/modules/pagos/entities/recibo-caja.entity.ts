import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  OneToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { decimalTransformer } from '../../../database/decimal.transformer';
import type { CotizacionPago } from './cotizacion-pago.entity';

const money = {
  type: 'decimal' as const,
  precision: 14,
  scale: 2,
  transformer: decimalTransformer,
};

/**
 * Recibo de caja de un pago confirmado (spec 14). Uno por pago. Guarda una
 * foto de los montos al momento de emitirlo (`totalCotizacion`,
 * `saldoPendiente`) para que el PDF no cambie si luego se edita la cotización.
 */
@Entity({ name: 'recibos_caja' })
export class ReciboCaja {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'int', unique: true })
  numero: number;

  @Column({ name: 'pago_id', type: 'uuid', unique: true })
  pagoId: string;

  @OneToOne('CotizacionPago', 'recibo', { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'pago_id' })
  pago?: CotizacionPago;

  @Column({ name: 'cotizacion_id', type: 'uuid' })
  cotizacionId: string;

  @Column(money)
  monto: number;

  @Column({ name: 'total_cotizacion', ...money })
  totalCotizacion: number;

  @Column({ name: 'saldo_pendiente', ...money })
  saldoPendiente: number;

  @Column({ type: 'varchar', length: 300 })
  concepto: string;

  // DATE como 'YYYY-MM-DD' (mismo criterio que cotizaciones.fecha_emision).
  @Column({ type: 'date' })
  fecha: string;

  @Column({ name: 'pdf_path', type: 'varchar', length: 500, nullable: true })
  pdfPath: string | null;

  @Column({ name: 'pdf_hash', type: 'varchar', length: 64, nullable: true })
  pdfHash: string | null;

  @Column({ name: 'pdf_generated_at', type: 'timestamptz', nullable: true })
  pdfGeneratedAt: Date | null;

  @Column({ name: 'enviado_at', type: 'timestamptz', nullable: true })
  enviadoAt: Date | null;

  @Column({ name: 'enviado_a', type: 'varchar', length: 500, nullable: true })
  enviadoA: string | null;

  @Column({ name: 'anulado_at', type: 'timestamptz', nullable: true })
  anuladoAt: Date | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
}
