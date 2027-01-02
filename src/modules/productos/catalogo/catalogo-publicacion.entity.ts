import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Usuario } from '../../usuarios/entities/usuario.entity';

/**
 * Spec 20: historial de "Publicar catálogo en el sitio". Cada fila es una
 * escritura real del archivo compartido (las publicaciones "sin cambios" no
 * se registran). No guarda el JSON: solo su huella y tamaño.
 */
@Entity({ name: 'catalogo_publicaciones' })
export class CatalogoPublicacion {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @CreateDateColumn({ name: 'publicado_at', type: 'timestamptz' })
  publicadoAt: Date;

  @Column({ name: 'publicado_por', type: 'uuid', nullable: true })
  publicadoPorId: string | null;

  @ManyToOne(() => Usuario, { onDelete: 'SET NULL' })
  @JoinColumn({ name: 'publicado_por' })
  publicadoPor?: Usuario | null;

  /** sha256 (hex) del archivo escrito. */
  @Column({ type: 'varchar', length: 64 })
  hash: string;

  @Column({ name: 'tamano_bytes', type: 'int' })
  tamanoBytes: number;

  /** Tours en el catálogo (tras agrupar los duplicados por horario). */
  @Column({ name: 'cantidad_tours', type: 'int' })
  cantidadTours: number;
}
