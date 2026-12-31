import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import {
  CreateClienteDto,
  ListClientesQueryDto,
  normalizePhoneValue,
  UpdateClienteDto,
} from './cliente.dto';

const valid = {
  nombresApellidos: '  Ana Pérez ',
  telefono: ' +57 300 123-4567 ',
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
      telefono: '+57 3001234567',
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

describe('teléfono con indicativo', () => {
  it('normalizePhoneValue deja "+indicativo número"', () => {
    expect(normalizePhoneValue('+57 300 123-4567')).toBe('+57 3001234567');
    expect(normalizePhoneValue('+1 (305) 555.0100')).toBe('+1 3055550100');
    expect(normalizePhoneValue('3001234567')).toBe('3001234567');
  });

  it('rechaza teléfonos sin indicativo', async () => {
    const errors = await validate(
      plainToInstance(CreateClienteDto, { ...valid, telefono: '3001234567' }),
    );
    expect(errors.map((e) => e.property)).toContain('telefono');
    const update = await validate(
      plainToInstance(UpdateClienteDto, { telefono: '300' }),
    );
    expect(update.map((e) => e.property)).toEqual(['telefono']);
  });
});

describe('ListClientesQueryDto', () => {
  it('convierte page/limit y aplica defaults', async () => {
    const dto = plainToInstance(ListClientesQueryDto, {
      page: '2',
      tipoIdentificacion: 'cc',
    });
    expect(await validate(dto)).toHaveLength(0);
    expect(dto).toMatchObject({ page: 2, limit: 20, tipoIdentificacion: 'CC' });
  });

  it('valida rangos y tipo', async () => {
    const errors = await validate(
      plainToInstance(ListClientesQueryDto, {
        page: '0',
        limit: '500',
        tipoIdentificacion: 'XX',
      }),
    );
    expect(errors.map((e) => e.property).sort()).toEqual([
      'limit',
      'page',
      'tipoIdentificacion',
    ]);
  });
});
