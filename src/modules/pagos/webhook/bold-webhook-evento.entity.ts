import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { CotizacionPago } from '../entities/cotizacion-pago.entity';

export const RESULTADOS_EVENTO_BOLD = [
  'pendiente',
  'procesado',
  'ignorado',
  'error',
] as const;
export type ResultadoEventoBold = (typeof RESULTADOS_EVENTO_BOLD)[number];

/**
 * Notificación recibida en `POST /webhooks/bold` (spec 17). Se registran
 * todas, también las de firma inválida (con `evento_id` nulo para que una
 * falsificación no ocupe el id de la notificación real).
 */
@Entity({ name: 'bold_webhook_eventos' })
export class BoldWebhookEvento {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @CreateDateColumn({ name: 'recibido_at', type: 'timestamptz' })
  recibidoAt: Date;

  /** SALE_APPROVED, SALE_REJECTED, VOID_APPROVED, VOID_REJECTED… */
  @Column({ type: 'varchar', length: 50, nullable: true })
  tipo: string | null;

  /** `id` del evento de Bold (único: deduplica reintentos). */
  @Column({
    name: 'evento_id',
    type: 'varchar',
    length: 100,
    nullable: true,
    unique: true,
  })
  eventoId: string | null;

  /** `data.metadata.reference`: id del enlace (`LNK_…`). */
  @Column({
    name: 'payment_link',
    type: 'varchar',
    length: 100,
    nullable: true,
  })
  paymentLink: string | null;

  @Column({ name: 'firma_valida', type: 'boolean' })
  firmaValida: boolean;

  @Column({ type: 'varchar', length: 20, default: 'pendiente' })
  resultado: ResultadoEventoBold;

  @Column({ type: 'varchar', length: 500, nullable: true })
  detalle: string | null;

  @Column({ name: 'pago_id', type: 'uuid', nullable: true })
  pagoId: string | null;

  @ManyToOne(() => CotizacionPago, { onDelete: 'SET NULL' })
  @JoinColumn({ name: 'pago_id' })
  pago?: CotizacionPago | null;

  @Column({ type: 'jsonb', nullable: true })
  payload: unknown;
}
