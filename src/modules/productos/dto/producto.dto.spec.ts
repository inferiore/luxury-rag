import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate, ValidationError } from 'class-validator';
import {
  CreateProductoDto,
  ListProductosQueryDto,
  UpdateProductoDto,
} from './producto.dto';

/** Rutas de propiedades con error, incluidas las anidadas ("metadata.images"). */
function errorPaths(errors: ValidationError[], prefix = ''): string[] {
  return errors.flatMap((e) => {
    const path = prefix ? `${prefix}.${e.property}` : e.property;
    return e.children?.length ? errorPaths(e.children, path) : [path];
  });
}

const metadataValida = {
  highlights: { es: [' Snorkel '], en: ['Snorkel'] },
  includes: { es: ['Almuerzo'], en: ['Lunch'] },
  not_includes: { es: [], en: [] },
  images: ['https://luxuryhorizon.lat/website/images/a.webp'],
  price_options: [{ price_cop: 450000, label_es: 'VIP', label_en: 'VIP' }],
  upsell: { es: 'Agrega langosta', en: 'Add lobster' },
  price_unit: 'COP / persona',
  description_en: '  ',
  embarkation_en: 'Pier',
};

describe('CreateProductoDto', () => {
  it('acepta un tour válido, recorta textos y normaliza moneda y vacíos', async () => {
    const dto = plainToInstance(CreateProductoDto, {
      nombre: '  Pao Pao ',
      destino: ' Cartagena ',
      precioPublico: 390000,
      neto: 300000.5,
      moneda: ' cop ',
      descripcion: '  ',
      metadata: metadataValida,
    });
    expect(await validate(dto)).toHaveLength(0);
    expect(dto).toMatchObject({
      nombre: 'Pao Pao',
      destino: 'Cartagena',
      moneda: 'COP',
      descripcion: null,
    });
    expect(dto.metadata?.highlights?.es).toEqual(['Snorkel']);
    expect(dto.metadata?.description_en).toBeNull();
  });

  it('exige nombre, destino y precio público', async () => {
    const errors = await validate(
      plainToInstance(CreateProductoDto, { nombre: '  ', destino: '' }),
    );
    expect(errorPaths(errors).sort()).toEqual([
      'destino',
      'nombre',
      'precioPublico',
    ]);
  });

  it('rechaza montos negativos, con más de 2 decimales y moneda inválida', async () => {
    const errors = await validate(
      plainToInstance(CreateProductoDto, {
        nombre: 'X',
        destino: 'Y',
        precioPublico: -1,
        neto: 10.123,
        costoMuelle: -5,
        precioDolar: 1e13,
        moneda: 'PESOS',
      }),
    );
    expect(errorPaths(errors).sort()).toEqual([
      'costoMuelle',
      'moneda',
      'neto',
      'precioDolar',
      'precioPublico',
    ]);
  });

  it('valida el formato del slug explícito', async () => {
    const base = { nombre: 'X', destino: 'Y', precioPublico: 1 };
    expect(
      await validate(
        plainToInstance(CreateProductoDto, { ...base, slug: 'pao-pao-2' }),
      ),
    ).toHaveLength(0);
    const errors = await validate(
      plainToInstance(CreateProductoDto, { ...base, slug: 'Pao Pao' }),
    );
    expect(errorPaths(errors)).toEqual(['slug']);
  });
});

describe('UpdateProductoDto', () => {
  it('acepta un objeto vacío y valores null en opcionales', async () => {
    expect(await validate(plainToInstance(UpdateProductoDto, {}))).toHaveLength(
      0,
    );
    expect(
      await validate(
        plainToInstance(UpdateProductoDto, {
          neto: null,
          costoMuelle: null,
          precioDolar: null,
          lugarEmbarque: '',
        }),
      ),
    ).toHaveLength(0);
  });

  it('no permite dejar nombre o destino vacíos', async () => {
    const errors = await validate(
      plainToInstance(UpdateProductoDto, { nombre: ' ', destino: '' }),
    );
    expect(errorPaths(errors).sort()).toEqual(['destino', 'nombre']);
  });

  it('valida la forma de la metadata anidada', async () => {
    const errors = await validate(
      plainToInstance(UpdateProductoDto, {
        metadata: {
          highlights: { es: ['ok', ''], en: 'no-es-lista' },
          includes: { es: [1], en: [] },
          images: ['http://inseguro.com/a.jpg', 'no-url'],
          price_options: [{ price_cop: -1, label_es: '', label_en: 'x' }],
          upsell: { es: 5, en: 'x' },
          price_unit: 'x'.repeat(41),
        },
      }),
    );
    expect(errorPaths(errors).sort()).toEqual([
      'metadata.highlights.en',
      'metadata.highlights.es',
      'metadata.images',
      'metadata.includes.es',
      'metadata.price_options.0.label_es',
      'metadata.price_options.0.price_cop',
      'metadata.price_unit',
      'metadata.upsell.es',
    ]);
  });

  it('acepta metadata parcial (solo las claves enviadas)', async () => {
    const dto = plainToInstance(UpdateProductoDto, {
      metadata: { images: [] },
    });
    expect(await validate(dto)).toHaveLength(0);
    expect(dto.metadata?.images).toEqual([]);
    expect(dto.metadata?.highlights).toBeUndefined();
  });

  it('rechaza metadata que no es objeto', async () => {
    const errors = await validate(
      plainToInstance(UpdateProductoDto, { metadata: 'x' }),
    );
    expect(errorPaths(errors)).toContain('metadata');
  });
});

describe('horario en los DTOs', () => {
  it('acepta HH:MM 24 h y convierte vacíos en null', async () => {
    const dto = plainToInstance(UpdateProductoDto, {
      horaInicio: '08:00',
      horaFin: ' ',
    });
    expect(await validate(dto)).toHaveLength(0);
    expect(dto).toMatchObject({ horaInicio: '08:00', horaFin: null });
  });

  it('rechaza formatos que no son HH:MM 24 h', async () => {
    const errors = await validate(
      plainToInstance(CreateProductoDto, {
        nombre: 'X',
        destino: 'Y',
        precioPublico: 1,
        horaInicio: '8:00',
        horaFin: '24:00',
      }),
    );
    expect(errorPaths(errors).sort()).toEqual(['horaFin', 'horaInicio']);
  });
});

describe('ListProductosQueryDto', () => {
  it('convierte page/limit/activo y aplica defaults', async () => {
    const dto = plainToInstance(ListProductosQueryDto, {
      page: '2',
      activo: 'false',
    });
    expect(await validate(dto)).toHaveLength(0);
    expect(dto).toMatchObject({ page: 2, limit: 20, activo: false });
    const todos = plainToInstance(ListProductosQueryDto, { activo: '' });
    expect(todos.activo).toBeUndefined();
    expect(
      plainToInstance(ListProductosQueryDto, { activo: 'true' }).activo,
    ).toBe(true);
  });

  it('valida rangos y estado', async () => {
    const errors = await validate(
      plainToInstance(ListProductosQueryDto, {
        page: '0',
        limit: '500',
        activo: 'quizas',
      }),
    );
    expect(errorPaths(errors).sort()).toEqual(['activo', 'limit', 'page']);
  });
});
