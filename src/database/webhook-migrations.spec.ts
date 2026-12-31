import { QueryRunner, Table } from 'typeorm';
import { CreateBoldWebhookEventos1798677700000 } from './migrations/1798677700000-CreateBoldWebhookEventos';

/** Migración de spec 17 con QueryRunner mockeado (sin base de datos). */
function mockRunner(driver: string) {
  const runner = {
    connection: { options: { type: driver } },
    createTable: jest.fn<void, [Table]>(),
    dropTable: jest.fn(),
  };
  return { runner: runner as unknown as QueryRunner, mock: runner };
}

describe('CreateBoldWebhookEventos1798677700000', () => {
  it('crea bold_webhook_eventos con evento_id único y FK a pagos (SET NULL)', async () => {
    const { runner, mock } = mockRunner('postgres');
    await new CreateBoldWebhookEventos1798677700000().up(runner);
    const tabla = mock.createTable.mock.calls[0][0];
    expect(tabla.name).toBe('bold_webhook_eventos');
    const col = (name: string) => tabla.columns.find((c) => c.name === name)!;
    expect(tabla.columns.map((c) => c.name)).toEqual([
      'id',
      'recibido_at',
      'tipo',
      'evento_id',
      'payment_link',
      'firma_valida',
      'resultado',
      'detalle',
      'pago_id',
      'payload',
    ]);
    expect(col('evento_id').isUnique).toBe(true);
    expect(col('evento_id').isNullable).toBe(true);
    expect(col('payload').type).toBe('jsonb');
    expect(col('recibido_at').type).toBe('timestamptz');
    expect(
      tabla.foreignKeys.map((f) => [
        f.referencedTableName,
        f.columnNames,
        f.onDelete,
      ]),
    ).toEqual([['cotizacion_pagos', ['pago_id'], 'SET NULL']]);
  });

  it('usa json/timestamp en motores distintos de Postgres', async () => {
    const { runner, mock } = mockRunner('sqljs');
    await new CreateBoldWebhookEventos1798677700000().up(runner);
    const tabla = mock.createTable.mock.calls[0][0];
    expect(tabla.columns.find((c) => c.name === 'payload')!.type).toBe('json');
    expect(tabla.columns.find((c) => c.name === 'recibido_at')!.type).toBe(
      'timestamp',
    );
  });

  it('down elimina la tabla', async () => {
    const { runner, mock } = mockRunner('postgres');
    await new CreateBoldWebhookEventos1798677700000().down(runner);
    expect(mock.dropTable).toHaveBeenCalledWith('bold_webhook_eventos', true);
  });
});
