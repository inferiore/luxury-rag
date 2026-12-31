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

describe('UpsertCotizacionDto — horario de la línea (spec 16)', () => {
  it('acepta HH:MM 24 h y convierte "" en null; undefined se conserva', async () => {
    const dto = plainToInstance(UpsertCotizacionDto, {
      clienteId: CLIENTE,
      items: [
        {
          nombre: 'A',
          horaInicio: '08:00',
          horaFin: '',
          cantidad: 1,
          precioUnitario: 1,
        },
        { nombre: 'B', cantidad: 1, precioUnitario: 1 },
      ],
    });
    expect(await validate(dto)).toHaveLength(0);
    expect(dto.items[0].horaInicio).toBe('08:00');
    expect(dto.items[0].horaFin).toBeNull();
    expect(dto.items[1].horaInicio).toBeUndefined();
  });

  it('rechaza horas fuera de formato', async () => {
    const errors = await check({
      clienteId: CLIENTE,
      items: [
        {
          nombre: 'X',
          horaInicio: '8:00',
          horaFin: '24:00',
          cantidad: 1,
          precioUnitario: 1,
        },
      ],
    });
    expect(errors).toEqual(
      expect.arrayContaining(['items.0.horaInicio', 'items.0.horaFin']),
    );
  });
});

describe('EnviarCotizacionDto', () => {
  it('incluirCalendario es opcional y booleano', async () => {
    expect(
      await validate(
        plainToInstance(EnviarCotizacionDto, { incluirCalendario: true }),
      ),
    ).toHaveLength(0);
    const errors = await validate(
      plainToInstance(EnviarCotizacionDto, { incluirCalendario: 'si' }),
    );
    expect(errors.map((e) => e.property)).toEqual(['incluirCalendario']);
  });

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
