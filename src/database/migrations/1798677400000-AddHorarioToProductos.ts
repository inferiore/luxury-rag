import { MigrationInterface, QueryRunner, TableColumn } from 'typeorm';

/**
 * Spec 15: horario del tour ("HH:MM" 24 h). varchar(5) en lugar de un tipo
 * `time` para que sea portable entre motores. Los tours con varios horarios
 * se modelan, por ahora, como productos duplicados (uno por horario).
 */
export class AddHorarioToProductos1798677400000 implements MigrationInterface {
  name = 'AddHorarioToProductos1798677400000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.addColumns('productos', [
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
    await queryRunner.dropColumn('productos', 'hora_fin');
    await queryRunner.dropColumn('productos', 'hora_inicio');
  }
}
