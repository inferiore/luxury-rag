import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

/**
 * Operador logístico que ejecuta los tours (spec 19). No se borra: se
 * desactiva (`activo=false`), porque tours, líneas y movimientos lo referencian.
 */
@Entity({ name: 'proveedores' })
export class Proveedor {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 200 })
  nombre: string;

  @Column({ type: 'varchar', length: 30, nullable: true })
  nit: string | null;

  @Column({
    name: 'contacto_nombre',
    type: 'varchar',
    length: 200,
    nullable: true,
  })
  contactoNombre: string | null;

  /** Con indicativo, como en clientes: "+57 3001234567". */
  @Column({ type: 'varchar', length: 30, nullable: true })
  telefono: string | null;

  @Column({ type: 'varchar', length: 200, nullable: true })
  email: string | null;

  @Column({ type: 'varchar', length: 120, nullable: true })
  banco: string | null;

  @Column({ name: 'tipo_cuenta', type: 'varchar', length: 30, nullable: true })
  tipoCuenta: string | null;

  @Column({
    name: 'numero_cuenta',
    type: 'varchar',
    length: 40,
    nullable: true,
  })
  numeroCuenta: string | null;

  @Column({
    name: 'titular_cuenta',
    type: 'varchar',
    length: 200,
    nullable: true,
  })
  titularCuenta: string | null;

  @Column({ type: 'text', nullable: true })
  notas: string | null;

  @Column({ type: 'boolean', default: true })
  activo: boolean;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
