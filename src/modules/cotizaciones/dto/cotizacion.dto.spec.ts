import { plainToInstance } from 'class-transformer';
import { validate, ValidationError } from 'class-validator';
import { EnviarCotizacionDto, UpsertCotizacionDto } from './cotizacion.dto';

const CLIENTE = '11111111-1111-4111-8111-111111111111';

const flatten = (errors: ValidationError[], prefix = ''): string[] =>
  errors.flatMap((e) => [
    ...(e.constraints ? [`${prefix}${e.property}`] : []),
    ...flatten(e.children ?? [], `${prefix}${e.property}.`),
  ]);

const check = async (plain: object) =>
  flatten(await validate(plainToInstance(UpsertCotizacionDto, plain)));

describe('UpsertCotizacionDto', () => {
  it('acepta una cotización válida y convierte strings vacíos en null', async () => {
    const dto = plainToInstance(UpsertCotizacionDto, {
      clienteId: CLIENTE,
      tipo: 'itinerario',
      fechaEmision: '2027-01-10',
      descuento: 1000,
      observaciones: '  ',
      items: [
        { nombre: 'X', fechaServicio: '', cantidad: 2, precioUnitario: 1500.5 },
      ],
    });
    expect(await validate(dto)).toHaveLength(0);
    expect(dto.observaciones).toBeNull();
    expect(dto.items[0].fechaServicio).toBeNull();
  });

  it('exige cliente uuid y al menos un item', async () => {
    expect(await check({ clienteId: 'x', items: [] })).toEqual(
      expect.arrayContaining(['clienteId', 'items']),
    );
  });

  it('valida cada línea: cantidad entera ≥ 1, precio ≥ 0, fecha ISO', async () => {
    const errors = await check({
      clienteId: CLIENTE,
      items: [
        { cantidad: 0.5, precioUnitario: -1, fechaServicio: '10/01/2027' },
      ],
    });
    expect(errors).toEqual(
      expect.arrayContaining([
        'items.0.cantidad',
        'items.0.precioUnitario',
        'items.0.fechaServicio',
      ]),
    );
  });

  it('rechaza tipo desconocido y descuento negativo', async () => {
    expect(
      await check({
        clienteId: CLIENTE,
        tipo: 'factura',
        descuento: -5,
        items: [{ nombre: 'X', cantidad: 1, precioUnitario: 1 }],
      }),
    ).toEqual(expect.arrayContaining(['tipo', 'descuento']));
  });
});

describe('EnviarCotizacionDto', () => {
  it('acepta vacío y valida emails', async () => {
    expect(
      await validate(plainToInstance(EnviarCotizacionDto, {})),
    ).toHaveLength(0);
    const errors = await validate(
      plainToInstance(EnviarCotizacionDto, {
        to: 'x',
        cc: ['ok@x.com', 'mal'],
      }),
    );
    expect(errors.map((e) => e.property).sort()).toEqual(['cc', 'to']);
  });
});
