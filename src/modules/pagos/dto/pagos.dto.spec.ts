import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import {
  CrearEnlaceDto,
  EnviarReciboDto,
  RegistrarPagoManualDto,
} from './pagos.dto';

async function errores<T extends object>(cls: new () => T, body: object) {
  const errs = await validate(plainToInstance(cls, body));
  return errs.map((e) => e.property);
}

describe('pagos.dto', () => {
  it('CrearEnlaceDto: monto entero ≥ 1 y descripción de 2 a 100', async () => {
    expect(await errores(CrearEnlaceDto, { monto: 5000 })).toEqual([]);
    expect(
      await errores(CrearEnlaceDto, { monto: 5000, descripcion: '' }),
    ).toEqual([]);
    expect(await errores(CrearEnlaceDto, { monto: 10.5 })).toEqual(['monto']);
    expect(await errores(CrearEnlaceDto, { monto: 0 })).toEqual(['monto']);
    expect(
      await errores(CrearEnlaceDto, {
        monto: 5000,
        descripcion: 'x'.repeat(101),
      }),
    ).toEqual(['descripcion']);
    expect(
      await errores(CrearEnlaceDto, { monto: 5000, descripcion: 'x' }),
    ).toEqual(['descripcion']);
  });

  it('RegistrarPagoManualDto: método manual, fecha ISO', async () => {
    expect(
      await errores(RegistrarPagoManualDto, {
        monto: 100.5,
        metodo: 'transferencia',
        fecha: '2026-12-31',
        referencia: '',
      }),
    ).toEqual([]);
    expect(
      await errores(RegistrarPagoManualDto, { monto: 1, metodo: 'bold' }),
    ).toEqual(['metodo']);
    expect(
      await errores(RegistrarPagoManualDto, {
        monto: 0,
        metodo: 'efectivo',
        fecha: '31/12/2026',
      }),
    ).toEqual(['monto', 'fecha']);
  });

  it('EnviarReciboDto: emails válidos', async () => {
    expect(await errores(EnviarReciboDto, {})).toEqual([]);
    expect(await errores(EnviarReciboDto, { to: 'x', cc: ['y'] })).toEqual([
      'to',
      'cc',
    ]);
  });

  it('EnviarReciboDto: incluirCalendario opcional y booleano (spec 16)', async () => {
    expect(
      await errores(EnviarReciboDto, { incluirCalendario: false }),
    ).toEqual([]);
    expect(await errores(EnviarReciboDto, { incluirCalendario: 1 })).toEqual([
      'incluirCalendario',
    ]);
  });
});
