import { MigrationInterface, QueryRunner } from 'typeorm';
import {
  aplicarHorariosCityTour,
  prellenarHorasDeEmbarque,
  revertirHorarios,
} from '../seeds/horarios-productos';

/**
 * Spec 15: City Tour con dos horarios (mañana y un duplicado de la tarde) y
 * hora de inicio prellenada desde el texto de embarque. Separada de la de
 * esquema e idempotente.
 */
export class SeedHorariosProductos1798677500000 implements MigrationInterface {
  name = 'SeedHorariosProductos1798677500000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await aplicarHorariosCityTour(queryRunner);
    await prellenarHorasDeEmbarque(queryRunner);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await revertirHorarios(queryRunner);
  }
}
