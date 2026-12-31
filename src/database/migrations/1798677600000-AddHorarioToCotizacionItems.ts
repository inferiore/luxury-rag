import { MigrationInterface, QueryRunner, TableColumn } from 'typeorm';

/**
 * Spec 16: las líneas de cotización copian el horario del tour ("HH:MM"
 * 24 h, editable por línea), igual que copian nombre y precio. Así dos
 * City Tour (mañana y tarde) se distinguen en la tabla, el PDF, el email y
 * los recordatorios de calendario. varchar(5) por portabilidad, como en
 * `productos` (spec 15).
 */
export class AddHorarioToCotizacionItems1798677600000 implements MigrationInterface {
  name = 'AddHorarioToCotizacionItems1798677600000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.addColumns('cotizacion_items', [
      new TableColumn({
        name: 'hora_inicio',
        type: 'varchar',
        length: '5',
        isNullable: true,
      }),
      new TableColumn({
        name: 'hora_fin',
        type: 'varchar',
        length: '5',
        isNullable: true,
      }),
    ]);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropColumn('cotizacion_items', 'hora_fin');
    await queryRunner.dropColumn('cotizacion_items', 'hora_inicio');
  }
}
