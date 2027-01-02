import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { decimalTransformer } from '../../../database/decimal.transformer';

/** Contenido de catálogo que no se usa para filtrar ni calcular (spec 12). */
export interface ProductoMetadata {
  catalog_id?: string;
  price_unit?: string;
  description_en?: string | null;
  embarkation_en?: string | null;
  highlights?: { es: string[]; en: string[] };
  includes?: { es: string[]; en: string[] };
  not_includes?: { es: string[]; en: string[] };
  images?: string[];
  price_options?: { price_cop: number; label_es: string; label_en: string }[];
  upsell?: { es: string; en: string };
  [key: string]: unknown;
}

@Entity({ name: 'productos' })
export class Producto {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 80, unique: true })
  slug: string;

  @Column({ type: 'varchar', length: 200 })
  nombre: string;

  @Column({ type: 'varchar', length: 80 })
  destino: string;

  @Column({
    type: 'decimal',
    precision: 14,
    scale: 2,
    nullable: true,
    transformer: decimalTransformer,
  })
  neto: number | null;

  @Column({
    name: 'costo_muelle',
    type: 'decimal',
    precision: 14,
    scale: 2,
    nullable: true,
    transformer: decimalTransformer,
  })
  costoMuelle: number | null;

  @Column({
    name: 'precio_publico',
    type: 'decimal',
    precision: 14,
    scale: 2,
    transformer: decimalTransformer,
  })
  precioPublico: number;

  @Column({
    name: 'precio_dolar',
    type: 'decimal',
    precision: 14,
    scale: 2,
    nullable: true,
    transformer: decimalTransformer,
  })
  precioDolar: number | null;

  @Column({ type: 'varchar', length: 3, default: 'COP' })
  moneda: string;

  @Column({ type: 'text', nullable: true })
  descripcion: string | null;

  @Column({ name: 'lugar_embarque', type: 'text', nullable: true })
  lugarEmbarque: string | null;

  /** Hora de inicio "HH:MM" 24 h (spec 15). Un tour con dos horarios = dos productos. */
  @Column({ name: 'hora_inicio', type: 'varchar', length: 5, nullable: true })
  horaInicio: string | null;

  /** Hora de fin "HH:MM" 24 h, posterior al inicio. */
  @Column({ name: 'hora_fin', type: 'varchar', length: 5, nullable: true })
  horaFin: string | null;

  /** Spec 19: operador fijo del tour; se copia a cada línea de cotización. */
  @Column({ name: 'proveedor_id', type: 'uuid', nullable: true })
  proveedorId: string | null;

  @Column({ type: 'boolean', default: true })
  activo: boolean;

  @Column({ type: 'jsonb', nullable: true })
  metadata: ProductoMetadata | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
