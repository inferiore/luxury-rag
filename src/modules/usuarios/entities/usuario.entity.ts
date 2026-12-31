import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

export const ROLES = ['admin', 'asesor'] as const;
export type Rol = (typeof ROLES)[number];

@Entity({ name: 'usuarios' })
export class Usuario {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 200, unique: true })
  email: string;

  @Column({ type: 'varchar', length: 200 })
  nombre: string;

  @Column({ name: 'password_hash', type: 'varchar', length: 255 })
  passwordHash: string;

  @Column({ type: 'varchar', length: 20, default: 'asesor' })
  rol: Rol;

  @Column({ type: 'boolean', default: true })
  activo: boolean;

  @Column({ name: 'ultimo_login_at', type: 'timestamptz', nullable: true })
  ultimoLoginAt: Date | null;

  /**
   * Spec 18: imagen de la firma (base64, PNG o JPEG) para los PDF. Nunca se
   * carga por defecto (`select: false`): solo la leen los PDF y la vista
   * de la firma, vía `UsuariosRepository.findFirma`.
   */
  @Column({ name: 'firma_imagen', type: 'text', nullable: true, select: false })
  firmaImagen?: string | null;

  @Column({ name: 'firma_mime', type: 'varchar', length: 20, nullable: true })
  firmaMime: string | null;

  @Column({ name: 'firma_updated_at', type: 'timestamptz', nullable: true })
  firmaUpdatedAt: Date | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}

/** Lo que se expone por la API: nunca el hash de la contraseña. */
export interface UsuarioPublico {
  id: string;
  email: string;
  nombre: string;
  rol: Rol;
  activo: boolean;
  ultimoLoginAt: Date | null;
  /** Spec 18: tiene firma cargada (la imagen se pide aparte). */
  tieneFirma: boolean;
  firmaUpdatedAt: Date | null;
  createdAt: Date;
}

export function toUsuarioPublico(u: Usuario): UsuarioPublico {
  return {
    id: u.id,
    email: u.email,
    nombre: u.nombre,
    rol: u.rol,
    activo: u.activo,
    ultimoLoginAt: u.ultimoLoginAt,
    tieneFirma: !!u.firmaMime,
    firmaUpdatedAt: u.firmaUpdatedAt ?? null,
    createdAt: u.createdAt,
  };
}
