import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreateClienteDto, UpdateClienteDto } from './cliente.dto';

const valid = {
  nombresApellidos: '  Ana Pérez ',
  telefono: ' 300 123 ',
  email: '',
  ciudad: ' ',
  tipoIdentificacion: ' cc ',
  numeroIdentificacion: ' 123 ',
};

describe('CreateClienteDto', () => {
  it('acepta un cliente válido y normaliza espacios, vacíos y tipo', async () => {
    const dto = plainToInstance(CreateClienteDto, valid);
    expect(await validate(dto)).toHaveLength(0);
    expect(dto).toMatchObject({
      nombresApellidos: 'Ana Pérez',
      telefono: '300 123',
      email: null,
      ciudad: null,
      tipoIdentificacion: 'CC',
      numeroIdentificacion: '123',
    });
  });

  it('rechaza tipo de identificación desconocido, email inválido y faltantes', async () => {
    const dto = plainToInstance(CreateClienteDto, {
      tipoIdentificacion: 'XX',
      email: 'no-es-email',
    });
    const props = (await validate(dto)).map((e) => e.property);
    expect(props).toEqual(
      expect.arrayContaining([
        'nombresApellidos',
        'telefono',
        'email',
        'tipoIdentificacion',
        'numeroIdentificacion',
      ]),
    );
  });
});

describe('UpdateClienteDto', () => {
  it('acepta un objeto vacío', async () => {
    expect(await validate(plainToInstance(UpdateClienteDto, {}))).toHaveLength(
      0,
    );
  });

  it('valida los campos presentes', async () => {
    const errors = await validate(
      plainToInstance(UpdateClienteDto, {
        nombresApellidos: '  ',
        tipoIdentificacion: 'X',
      }),
    );
    expect(errors.map((e) => e.property).sort()).toEqual([
      'nombresApellidos',
      'tipoIdentificacion',
    ]);
  });
});
