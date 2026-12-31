import { MigrationInterface, QueryRunner, TableColumn } from 'typeorm';

/**
 * Spec 12: permisos por cliente de API. `scopes` es una lista separada por
 * comas (simple-array de TypeORM) para no depender de arrays nativos de
 * Postgres. Vacío = solo las rutas sin @RequireScope (comportamiento actual
 * de demo-frontend y luxury-agent-tour-specialist).
 */
export class AddScopesToApiClients1798676700000 implements MigrationInterface {
  name = 'AddScopesToApiClients1798676700000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.addColumn(
      'api_clients',
      new TableColumn({
        name: 'scopes',
        type: 'varchar',
        length: '200',
        isNullable: false,
        default: "''",
      }),
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropColumn('api_clients', 'scopes');
  }
}
