import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

export const TIPOS_IDENTIFICACION = [
  'CC',
  'CE',
  'TI',
  'PASAPORTE',
  'NIT',
  'PPT',
  'DNI',
  'OTRO',
] as const;
export type TipoIdentificacion = (typeof TIPOS_IDENTIFICACION)[number];

@Entity({ name: 'clientes' })
export class Cliente {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'nombres_apellidos', type: 'varchar', length: 200 })
  nombresApellidos: string;

  @Column({ type: 'varchar', length: 30 })
  telefono: string;

  @Column({ type: 'varchar', length: 200, nullable: true })
  email: string | null;

  @Column({ type: 'varchar', length: 120, nullable: true })
  ciudad: string | null;

  @Column({ name: 'tipo_identificacion', type: 'varchar', length: 20 })
  tipoIdentificacion: TipoIdentificacion;

  @Column({ name: 'numero_identificacion', type: 'varchar', length: 30 })
  numeroIdentificacion: string;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
