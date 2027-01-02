import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import {
  CreateProveedorDto,
  CrearMovimientoDto,
  EstadoCuentaQueryDto,
  ListProveedoresQueryDto,
  UpdateProveedorDto,
} from './proveedor.dto';
import { CotizacionItemDto } from '../../cotizaciones/dto/cotizacion.dto';
import { CreateProductoDto } from '../../productos/dto/producto.dto';

async function check<T extends object>(cls: new () => T, plain: object) {
  const dto = plainToInstance(cls, plain);
  const errors = await validate(dto);
  return { dto, props: errors.map((e) => e.property) };
}

describe('CreateProveedorDto', () => {
  it('acepta un proveedor mínimo y normaliza vacíos y teléfono', async () => {
    const { dto, props } = await check(CreateProveedorDto, {
      nombre: '  Islas Tours ',
      nit: ' ',
      telefono: '+57 300 123-4567',
      email: 'ops@islas.co',
    });
    expect(props).toEqual([]);
    expect(dto).toMatchObject({
      nombre: 'Islas Tours',
      nit: null,
      telefono: '+57 3001234567',
    });
  });

  it('teléfono con solo el indicativo = sin teléfono', async () => {
    const { dto, props } = await check(CreateProveedorDto, {
      nombre: 'X',
      telefono: '+57 ',
    });
    expect(props).toEqual([]);
    expect(dto.telefono).toBeNull();
  });

  it('rechaza nombre vacío, email y teléfono inválidos', async () => {
    const { props } = await check(CreateProveedorDto, {
      nombre: ' ',
      email: 'no-es-email',
      telefono: '3001234567',
    });
    expect(props.sort()).toEqual(['email', 'nombre', 'telefono']);
  });

  it('UpdateProveedorDto: todo opcional', async () => {
    expect((await check(UpdateProveedorDto, {})).props).toEqual([]);
    expect((await check(UpdateProveedorDto, { nombre: '' })).props).toEqual([
      'nombre',
    ]);
  });
});

describe('ListProveedoresQueryDto / EstadoCuentaQueryDto', () => {
  it('convierte activo y paginación', async () => {
    const { dto, props } = await check(ListProveedoresQueryDto, {
      activo: 'false',
      page: '2',
    });
    expect(props).toEqual([]);
    expect(dto).toMatchObject({ activo: false, page: 2, limit: 20 });
  });

  it('valida el formato de fechas; vacías = sin filtro', async () => {
    expect(
      (await check(EstadoCuentaQueryDto, { desde: '', hasta: '2027-01-31' }))
        .props,
    ).toEqual([]);
    expect(
      (await check(EstadoCuentaQueryDto, { desde: '01/01/2027' })).props,
    ).toEqual(['desde']);
  });
});

describe('CrearMovimientoDto', () => {
  const valido = {
    direccion: 'agencia_a_proveedor',
    monto: 120000,
    metodo: 'transferencia',
  };

  it('acepta ambos sentidos', async () => {
    expect((await check(CrearMovimientoDto, valido)).props).toEqual([]);
    expect(
      (
        await check(CrearMovimientoDto, {
          ...valido,
          direccion: 'proveedor_a_agencia',
        })
      ).props,
    ).toEqual([]);
  });

  it('rechaza monto ≤ 0, dirección y método desconocidos', async () => {
    const { props } = await check(CrearMovimientoDto, {
      direccion: 'otra',
      monto: 0,
      metodo: 'bold',
    });
    expect(props.sort()).toEqual(['direccion', 'metodo', 'monto']);
  });
});

describe('campos de spec 19 en tours y líneas', () => {
  it('CotizacionItemDto acepta operador, neto, cobro y cancelado', async () => {
    const { dto, props } = await check(CotizacionItemDto, {
      cantidad: 1,
      precioUnitario: 85000,
      proveedorId: '22222222-2222-4222-8222-222222222222',
      netoUnitario: 50000,
      cobroOperador: null,
      cancelado: true,
    });
    expect(props).toEqual([]);
    expect(dto.cobroOperador).toBeNull();
  });

  it('CotizacionItemDto rechaza montos negativos y operador no UUID', async () => {
    const { props } = await check(CotizacionItemDto, {
      cantidad: 1,
      precioUnitario: 1,
      proveedorId: 'x',
      netoUnitario: -1,
      cobroOperador: -5,
      cancelado: 'si',
    });
    expect(props.sort()).toEqual([
      'cancelado',
      'cobroOperador',
      'netoUnitario',
      'proveedorId',
    ]);
  });

  it('CreateProductoDto: proveedorId "" = sin operador', async () => {
    const { dto, props } = await check(CreateProductoDto, {
      nombre: 'T',
      destino: 'D',
      precioPublico: 1,
      proveedorId: '',
    });
    expect(props).toEqual([]);
    expect(dto.proveedorId).toBeNull();
  });
});
