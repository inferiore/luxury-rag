import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { CreateProductoDto } from './dto/producto.dto';
import { Producto } from './entities/producto.entity';
import { ProductosRepository } from './productos.repository';
import { mergeMetadata, ProductosService } from './productos.service';
import { ProveedoresService } from '../proveedores/proveedores.service';

describe('ProductosService', () => {
  let service: ProductosService;
  let repository: jest.Mocked<
    Pick<
      ProductosRepository,
      | 'search'
      | 'findById'
      | 'findByIds'
      | 'save'
      | 'findPaginated'
      | 'findDestinos'
      | 'findSlugsStartingWith'
      | 'create'
    >
  >;
  let proveedores: jest.Mocked<Pick<ProveedoresService, 'assertExisten'>>;
  const producto = (id: string) =>
    ({ id, nombre: `P ${id}`, precioPublico: 100 }) as Producto;

  beforeEach(() => {
    repository = {
      search: jest.fn().mockResolvedValue([]),
      findById: jest.fn(),
      findByIds: jest.fn(),
      save: jest.fn((p) => Promise.resolve(p)),
      findPaginated: jest.fn().mockResolvedValue({ items: [], total: 0 }),
      findDestinos: jest.fn().mockResolvedValue([]),
      findSlugsStartingWith: jest.fn().mockResolvedValue([]),
      create: jest.fn((p) =>
        Promise.resolve({ id: 'nuevo', ...p } as Producto),
      ),
    };
    proveedores = { assertExisten: jest.fn().mockResolvedValue(undefined) };
    service = new ProductosService(
      repository as unknown as ProductosRepository,
      proveedores as unknown as ProveedoresService,
    );
  });

  it('search delega término y destino', async () => {
    await service.search('bora', 'Cartagena');
    expect(repository.search).toHaveBeenCalledWith('bora', 'Cartagena');
  });

  it('findById devuelve el producto o lanza 404', async () => {
    repository.findById.mockResolvedValueOnce(producto('a'));
    await expect(service.findById('a')).resolves.toMatchObject({ id: 'a' });
    repository.findById.mockResolvedValueOnce(null);
    await expect(service.findById('x')).rejects.toThrow(NotFoundException);
  });

  describe('findManyByIds', () => {
    it('deduplica ids y devuelve un mapa por id', async () => {
      repository.findByIds.mockResolvedValue([producto('a'), producto('b')]);
      const map = await service.findManyByIds(['a', 'b', 'a']);
      expect(repository.findByIds).toHaveBeenCalledWith(['a', 'b']);
      expect(map.get('b')?.nombre).toBe('P b');
    });

    it('lanza 404 listando los que faltan', async () => {
      repository.findByIds.mockResolvedValue([producto('a')]);
      await expect(service.findManyByIds(['a', 'zz'])).rejects.toThrow(
        'Productos no encontrados: zz',
      );
    });
  });

  it('update aplica los cambios y guarda', async () => {
    repository.findById.mockResolvedValue(producto('a'));
    const updated = await service.update('a', {
      neto: 300000,
      costoMuelle: 40000,
    });
    expect(updated).toMatchObject({ neto: 300000, costoMuelle: 40000 });
    expect(repository.save).toHaveBeenCalled();
  });

  it('update fusiona la metadata sin perder claves desconocidas', async () => {
    repository.findById.mockResolvedValue({
      ...producto('a'),
      metadata: {
        catalog_id: 'cartagena',
        images: ['https://x/1.jpg'],
        highlights: { es: ['a'], en: ['a'] },
      },
    });
    const updated = await service.update('a', {
      nombre: 'Nuevo',
      metadata: { images: ['https://x/2.jpg'] },
    });
    expect(updated.nombre).toBe('Nuevo');
    expect(updated.metadata).toEqual({
      catalog_id: 'cartagena',
      images: ['https://x/2.jpg'],
      highlights: { es: ['a'], en: ['a'] },
    });
  });

  it('update sin metadata no la toca y lanza 404 si no existe', async () => {
    const original = { ...producto('a'), metadata: { catalog_id: 'c' } };
    repository.findById.mockResolvedValueOnce(original);
    const updated = await service.update('a', { activo: false });
    expect(updated).toMatchObject({
      activo: false,
      metadata: { catalog_id: 'c' },
    });
    repository.findById.mockResolvedValueOnce(null);
    await expect(service.update('x', {})).rejects.toThrow(NotFoundException);
  });

  it('list arma la respuesta paginada', async () => {
    repository.findPaginated.mockResolvedValue({
      items: [producto('a')],
      total: 41,
    });
    const filters = { activo: true, page: 2, limit: 20 };
    await expect(service.list(filters)).resolves.toEqual({
      items: [producto('a')],
      total: 41,
      page: 2,
      limit: 20,
      totalPages: 3,
    });
    expect(repository.findPaginated).toHaveBeenCalledWith(filters);
    repository.findPaginated.mockResolvedValue({ items: [], total: 0 });
    await expect(service.list(filters)).resolves.toMatchObject({
      totalPages: 1,
    });
  });

  it('destinos delega en el repositorio', async () => {
    repository.findDestinos.mockResolvedValue(['Cartagena']);
    await expect(service.destinos()).resolves.toEqual(['Cartagena']);
  });

  describe('create', () => {
    const dto = (extra: Partial<CreateProductoDto> = {}) => ({
      nombre: 'Tour Bahía Ñapí',
      destino: 'Cartagena',
      precioPublico: 250000,
      ...extra,
    });

    it('genera el slug del nombre y aplica defaults', async () => {
      const creado = await service.create(dto());
      expect(repository.findSlugsStartingWith).toHaveBeenCalledWith(
        'tour-bahia-napi',
      );
      expect(repository.create).toHaveBeenCalledWith({
        nombre: 'Tour Bahía Ñapí',
        destino: 'Cartagena',
        precioPublico: 250000,
        slug: 'tour-bahia-napi',
        neto: null,
        costoMuelle: null,
        precioDolar: null,
        moneda: 'COP',
        descripcion: null,
        lugarEmbarque: null,
        horaInicio: null,
        horaFin: null,
        proveedorId: null,
        activo: true,
        metadata: null,
      });
      expect(creado.id).toBe('nuevo');
    });

    it('agrega sufijo si el slug generado ya existe', async () => {
      repository.findSlugsStartingWith.mockResolvedValue([
        'tour-bahia-napi',
        'tour-bahia-napi-2',
      ]);
      await service.create(dto());
      expect(repository.create).toHaveBeenCalledWith(
        expect.objectContaining({ slug: 'tour-bahia-napi-3' }),
      );
    });

    it('usa "tour" si el nombre no deja caracteres válidos', async () => {
      await service.create(dto({ nombre: '¡¡!!' }));
      expect(repository.findSlugsStartingWith).toHaveBeenCalledWith('tour');
      expect(repository.create).toHaveBeenCalledWith(
        expect.objectContaining({ slug: 'tour' }),
      );
    });

    it('respeta el slug explícito y responde 409 si está ocupado', async () => {
      await service.create(dto({ slug: 'mi-tour', activo: false }));
      expect(repository.create).toHaveBeenCalledWith(
        expect.objectContaining({ slug: 'mi-tour', activo: false }),
      );
      repository.findSlugsStartingWith.mockResolvedValue(['mi-tour-vip']);
      await expect(
        service.create(dto({ slug: 'mi-tour' })),
      ).resolves.toBeDefined();
      repository.findSlugsStartingWith.mockResolvedValue(['mi-tour']);
      await expect(service.create(dto({ slug: 'mi-tour' }))).rejects.toThrow(
        ConflictException,
      );
    });

    it('guarda la metadata enviada sin claves undefined', async () => {
      await service.create(
        dto({
          metadata: {
            images: ['https://x/1.jpg'],
            upsell: undefined,
          },
        }),
      );
      expect(repository.create).toHaveBeenCalledWith(
        expect.objectContaining({ metadata: { images: ['https://x/1.jpg'] } }),
      );
    });

    it('convierte un choque de clave única en 409 y propaga otros errores', async () => {
      repository.create.mockRejectedValueOnce({
        driverError: { code: '23505' },
      });
      await expect(service.create(dto())).rejects.toThrow(ConflictException);
      repository.create.mockRejectedValueOnce(
        new Error('UNIQUE constraint failed: productos.slug'),
      );
      await expect(service.create(dto())).rejects.toThrow(ConflictException);
      repository.create.mockRejectedValueOnce(new Error('se cayó la base'));
      await expect(service.create(dto())).rejects.toThrow('se cayó la base');
    });
  });
});

describe('ProductosService — operador (spec 19)', () => {
  const OPERADOR = '22222222-2222-4222-8222-222222222222';
  const repository = {
    findById: jest.fn(),
    save: jest.fn((p: Producto) => Promise.resolve(p)),
    findSlugsStartingWith: jest.fn().mockResolvedValue([]),
    create: jest.fn((p: Partial<Producto>) => Promise.resolve(p as Producto)),
  };
  const proveedores = { assertExisten: jest.fn() };
  const service = new ProductosService(
    repository as unknown as ProductosRepository,
    proveedores as unknown as ProveedoresService,
  );
  const base = { nombre: 'Tour', destino: 'Cartagena', precioPublico: 1 };

  beforeEach(() => {
    jest.clearAllMocks();
    proveedores.assertExisten.mockResolvedValue(undefined);
  });

  it('create valida y guarda el operador (por defecto sin operador)', async () => {
    await service.create({ ...base, proveedorId: OPERADOR });
    expect(proveedores.assertExisten).toHaveBeenCalledWith([OPERADOR]);
    expect(repository.create).toHaveBeenCalledWith(
      expect.objectContaining({ proveedorId: OPERADOR }),
    );
    await service.create(base);
    expect(repository.create).toHaveBeenLastCalledWith(
      expect.objectContaining({ proveedorId: null }),
    );
  });

  it('update cambia o quita el operador y no guarda si no existe', async () => {
    repository.findById.mockResolvedValue({
      id: 'p1',
      proveedorId: OPERADOR,
      horaInicio: null,
      horaFin: null,
    });
    await expect(
      service.update('p1', { proveedorId: null }),
    ).resolves.toMatchObject({
      proveedorId: null,
    });
    proveedores.assertExisten.mockRejectedValue(new BadRequestException('x'));
    await expect(
      service.update('p1', { proveedorId: OPERADOR }),
    ).rejects.toThrow(BadRequestException);
    expect(repository.save).toHaveBeenCalledTimes(1);
  });
});

describe('ProductosService — horario', () => {
  const repository = {
    findById: jest.fn(),
    save: jest.fn((p: Producto) => Promise.resolve(p)),
    findSlugsStartingWith: jest.fn().mockResolvedValue([]),
    create: jest.fn((p: Partial<Producto>) => Promise.resolve(p as Producto)),
  };
  const service = new ProductosService(
    repository as unknown as ProductosRepository,
    {
      assertExisten: jest.fn().mockResolvedValue(undefined),
    } as unknown as ProveedoresService,
  );
  const base = { nombre: 'City Tour', destino: 'Cartagena', precioPublico: 1 };

  beforeEach(() => jest.clearAllMocks());

  it('create guarda el horario y rechaza fin ≤ inicio', async () => {
    await service.create({ ...base, horaInicio: '08:00', horaFin: '12:00' });
    expect(repository.create).toHaveBeenCalledWith(
      expect.objectContaining({ horaInicio: '08:00', horaFin: '12:00' }),
    );
    await expect(
      service.create({ ...base, horaInicio: '13:00', horaFin: '12:00' }),
    ).rejects.toThrow(BadRequestException);
    expect(repository.create).toHaveBeenCalledTimes(1);
  });

  it('update valida con el horario resultante', async () => {
    repository.findById.mockResolvedValue({
      id: 'a',
      horaInicio: '08:00',
      horaFin: '12:00',
    });
    await expect(service.update('a', { horaInicio: '12:30' })).rejects.toThrow(
      'La hora de fin debe ser posterior a la hora de inicio',
    );
    await expect(
      service.update('a', { horaInicio: '13:00', horaFin: '17:00' }),
    ).resolves.toMatchObject({ horaInicio: '13:00', horaFin: '17:00' });
  });

  it('update permite quitar una de las horas', async () => {
    repository.findById.mockResolvedValue({
      id: 'a',
      horaInicio: '08:00',
      horaFin: '12:00',
    });
    await expect(
      service.update('a', { horaFin: null, horaInicio: '15:00' }),
    ).resolves.toMatchObject({ horaInicio: '15:00', horaFin: null });
  });
});

describe('mergeMetadata', () => {
  it('sin cambios devuelve la metadata actual (o null)', () => {
    expect(mergeMetadata({ catalog_id: 'c' }, undefined)).toEqual({
      catalog_id: 'c',
    });
    expect(mergeMetadata(null, null)).toBeNull();
  });

  it('reemplaza solo las claves presentes y omite las undefined', () => {
    expect(
      mergeMetadata(
        { catalog_id: 'c', price_unit: 'COP / persona', extra: 1 },
        { price_unit: 'COP / grupo', images: undefined },
      ),
    ).toEqual({ catalog_id: 'c', price_unit: 'COP / grupo', extra: 1 });
  });

  it('permite limpiar textos con null', () => {
    expect(
      mergeMetadata(
        { description_en: 'Old' },
        {
          description_en: null,
        },
      ),
    ).toEqual({ description_en: null });
  });
});
