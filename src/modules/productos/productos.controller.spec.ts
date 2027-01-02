import { Reflector } from '@nestjs/core';
import { ALLOW_API_KEY } from '../auth/decorators/allow-api-key.decorator';
import { IS_PUBLIC_KEY } from '../auth/decorators/public.decorator';
import { ROLES_KEY } from '../auth/decorators/roles.decorator';
import { ProductosController } from './productos.controller';
import { ProductosService } from './productos.service';
import { CatalogoService } from './catalogo/catalogo.service';
import type { Usuario } from '../usuarios/entities/usuario.entity';

describe('ProductosController', () => {
  let controller: ProductosController;
  let service: jest.Mocked<
    Pick<
      ProductosService,
      'search' | 'findById' | 'update' | 'list' | 'destinos' | 'create'
    >
  >;
  let catalogo: jest.Mocked<
    Pick<CatalogoService, 'generar' | 'estado' | 'publicar'>
  >;

  beforeEach(() => {
    catalogo = {
      generar: jest.fn().mockResolvedValue({ meta: {}, destinations: [] }),
      estado: jest.fn().mockResolvedValue({
        disponible: false,
        motivo: 'no existe',
        ultimaPublicacion: null,
      }),
      publicar: jest.fn().mockResolvedValue({
        estado: 'sin-cambios',
        productos: 28,
        publicacion: null,
      }),
    };
    service = {
      search: jest.fn().mockResolvedValue([]),
      findById: jest.fn().mockResolvedValue({ id: 'p1' }),
      update: jest.fn().mockResolvedValue({ id: 'p1' }),
      list: jest.fn().mockResolvedValue({ items: [], total: 0 }),
      destinos: jest.fn().mockResolvedValue(['Cartagena']),
      create: jest.fn().mockResolvedValue({ id: 'p2' }),
    };
    controller = new ProductosController(
      service as unknown as ProductosService,
      catalogo as unknown as CatalogoService,
    );
  });

  it('ver productos no exige rol; editarlos solo admin', () => {
    const reflector = new Reflector();
    expect(reflector.get(ROLES_KEY, ProductosController)).toBeUndefined();
    expect(
      reflector.get(ROLES_KEY, ProductosController.prototype.update),
    ).toEqual(['admin']);
    expect(
      reflector.get(ROLES_KEY, ProductosController.prototype.search),
    ).toBeUndefined();
  });

  it('crear solo admin; listado, destinos y detalle para cualquier rol', () => {
    const reflector = new Reflector();
    const proto = ProductosController.prototype;
    expect(reflector.get(ROLES_KEY, proto.create)).toEqual(['admin']);
    expect(reflector.get(ROLES_KEY, proto.list)).toBeUndefined();
    expect(reflector.get(ROLES_KEY, proto.destinos)).toBeUndefined();
    expect(reflector.get(ROLES_KEY, proto.findOne)).toBeUndefined();
  });

  it('ninguna ruta es pública ni acepta API key', () => {
    const reflector = new Reflector();
    for (const name of [
      'search',
      'list',
      'destinos',
      'findOne',
      'create',
      'update',
      'catalogo',
      'catalogoEstado',
      'publicarCatalogo',
    ] as const) {
      const handler = ProductosController.prototype[name];
      expect(reflector.get(IS_PUBLIC_KEY, handler)).toBeUndefined();
      expect(reflector.get(ALLOW_API_KEY, handler)).toBeUndefined();
    }
  });

  it('spec 20: catálogo, estado y publicar son solo admin', () => {
    const reflector = new Reflector();
    const proto = ProductosController.prototype;
    expect(reflector.get(ROLES_KEY, proto.catalogo)).toEqual(['admin']);
    expect(reflector.get(ROLES_KEY, proto.catalogoEstado)).toEqual(['admin']);
    expect(reflector.get(ROLES_KEY, proto.publicarCatalogo)).toEqual(['admin']);
    const names = Object.getOwnPropertyNames(proto);
    for (const name of ['catalogo', 'catalogoEstado', 'publicarCatalogo']) {
      expect(names.indexOf(name)).toBeLessThan(names.indexOf('findOne'));
    }
  });

  it('spec 20: delega en CatalogoService', async () => {
    await expect(controller.catalogo()).resolves.toEqual({
      meta: {},
      destinations: [],
    });
    await expect(controller.catalogoEstado()).resolves.toEqual({
      disponible: false,
      motivo: 'no existe',
      ultimaPublicacion: null,
    });
    const admin = { id: 'u1', nombre: 'Eder' } as Usuario;
    await expect(controller.publicarCatalogo(admin)).resolves.toEqual({
      estado: 'sin-cambios',
      productos: 28,
      publicacion: null,
    });
    expect(catalogo.publicar).toHaveBeenCalledWith(admin);
  });

  it('las rutas fijas se declaran antes de :id', () => {
    const names = Object.getOwnPropertyNames(ProductosController.prototype);
    expect(names.indexOf('list')).toBeLessThan(names.indexOf('findOne'));
    expect(names.indexOf('destinos')).toBeLessThan(names.indexOf('findOne'));
  });

  it('list pasa los filtros al servicio', async () => {
    const query = { search: 'pao', activo: false, page: 2, limit: 10 };
    await controller.list(query);
    expect(service.list).toHaveBeenCalledWith(query);
  });

  it('destinos delega', async () => {
    await expect(controller.destinos()).resolves.toEqual(['Cartagena']);
  });

  it('create delega', async () => {
    const dto = { nombre: 'Nuevo', destino: 'Cartagena', precioPublico: 1 };
    await expect(controller.create(dto)).resolves.toEqual({ id: 'p2' });
    expect(service.create).toHaveBeenCalledWith(dto);
  });

  it('search pasa término y destino', async () => {
    await controller.search({ search: 'bora', destino: 'Cartagena' });
    expect(service.search).toHaveBeenCalledWith('bora', 'Cartagena');
  });

  it('findOne delega', async () => {
    await controller.findOne('p1');
    expect(service.findById).toHaveBeenCalledWith('p1');
  });

  it('update delega', async () => {
    await controller.update('p1', { precioDolar: 100 });
    expect(service.update).toHaveBeenCalledWith('p1', { precioDolar: 100 });
  });
});
