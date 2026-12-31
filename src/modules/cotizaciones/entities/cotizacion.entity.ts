import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { decimalTransformer } from '../../../database/decimal.transformer';
import { Cliente } from '../../clientes/entities/cliente.entity';
import { Usuario } from '../../usuarios/entities/usuario.entity';
import { CotizacionItem } from './cotizacion-item.entity';

export const TIPOS_COTIZACION = ['cotizacion', 'itinerario'] as const;
export type TipoCotizacion = (typeof TIPOS_COTIZACION)[number];
export type EstadoCotizacion = 'borrador' | 'enviada';

@Entity({ name: 'cotizaciones' })
export class Cotizacion {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'int', unique: true })
  numero: number;

  @Column({ type: 'varchar', length: 20, default: 'cotizacion' })
  tipo: TipoCotizacion;

  @Column({ type: 'varchar', length: 20, default: 'borrador' })
  estado: EstadoCotizacion;

  @Column({ name: 'cliente_id', type: 'uuid' })
  clienteId: string;

  @ManyToOne(() => Cliente, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'cliente_id' })
  cliente?: Cliente;

  /** Spec 18: último usuario que la guardó; su nombre y firma van al PDF. */
  @Column({ name: 'elaborado_por', type: 'uuid', nullable: true })
  elaboradoPorId: string | null;

  @ManyToOne(() => Usuario, { onDelete: 'SET NULL' })
  @JoinColumn({ name: 'elaborado_por' })
  elaboradoPor?: Usuario | null;

  @Column({ type: 'varchar', length: 3, default: 'COP' })
  moneda: string;

  // DATE se maneja como string 'YYYY-MM-DD' para evitar corrimientos de zona horaria.
  @Column({ name: 'fecha_emision', type: 'date' })
  fechaEmision: string;

  @Column({
    type: 'decimal',
    precision: 14,
    scale: 2,
    default: 0,
    transformer: decimalTransformer,
  })
  subtotal: number;

  @Column({
    type: 'decimal',
    precision: 14,
    scale: 2,
    default: 0,
    transformer: decimalTransformer,
  })
  descuento: number;

  @Column({
    type: 'decimal',
    precision: 14,
    scale: 2,
    default: 0,
    transformer: decimalTransformer,
  })
  total: number;

  @Column({ type: 'text', nullable: true })
  observaciones: string | null;

  @Column({ name: 'enviada_at', type: 'timestamptz', nullable: true })
  enviadaAt: Date | null;

  @Column({ name: 'enviada_a', type: 'varchar', length: 200, nullable: true })
  enviadaA: string | null;

  // Spec 12: último PDF generado. `pdfPath` es relativo a PDF_STORAGE_DIR;
  // `pdfHash` es la huella del contenido que se renderizó (si cambia la
  // cotización, el cliente, un producto o la plantilla, se regenera).
  @Column({ name: 'pdf_path', type: 'varchar', length: 500, nullable: true })
  pdfPath: string | null;

  @Column({ name: 'pdf_hash', type: 'varchar', length: 64, nullable: true })
  pdfHash: string | null;

  @Column({ name: 'pdf_generated_at', type: 'timestamptz', nullable: true })
  pdfGeneratedAt: Date | null;

  @OneToMany(() => CotizacionItem, (item) => item.cotizacion, {
    cascade: true,
  })
  items?: CotizacionItem[];

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
