import type { Catalog } from '../../../database/seeds/catalogo.types';
import type { Producto } from '../entities/producto.entity';
import { ProductosRepository } from '../productos.repository';
import { CatalogoService } from './catalogo.service';
import { GithubCatalogPublisher } from './github-catalog.publisher';

describe('CatalogoService (spec 20)', () => {
  const producto = {
    slug: 'pao-pao',
    nombre: 'Pao Pao',
    destino: 'Cartagena',
    precioPublico: 390000,
    precioDolar: null,
    neto: 200000,
    costoMuelle: 40000,
    descripcion: null,
    lugarEmbarque: null,
    horaInicio: null,
    horaFin: null,
    activo: true,
    metadata: null,
  } as unknown as Producto;
  let repository: { findActivos: jest.Mock };
  let publisher: {
    isConfigured: jest.Mock;
    publish: jest.Mock;
    repo: string;
    path: string;
  };
  let service: CatalogoService;

  beforeEach(() => {
    repository = { findActivos: jest.fn().mockResolvedValue([producto]) };
    publisher = {
      isConfigured: jest.fn().mockReturnValue(true),
      publish: jest.fn().mockResolvedValue({
        estado: 'publicado',
        repo: 'inferiore/luxuryhorizon',
        path: 'website/catalogo.json',
      }),
      repo: 'inferiore/luxuryhorizon',
      path: 'website/catalogo.json',
    };
    service = new CatalogoService(
      repository as unknown as ProductosRepository,
      publisher as unknown as GithubCatalogPublisher,
    );
  });

  it('generar usa solo los activos del repositorio', async () => {
    const catalog = await service.generar();
    expect(repository.findActivos).toHaveBeenCalled();
    expect(catalog.destinations[0].products.map((p) => p.id)).toEqual([
      'pao-pao',
    ]);
  });

  it('estado refleja la configuración del publicador', () => {
    expect(service.estado()).toEqual({
      configurado: true,
      repo: 'inferiore/luxuryhorizon',
      path: 'website/catalogo.json',
    });
    publisher.isConfigured.mockReturnValue(false);
    expect(service.estado().configurado).toBe(false);
  });

  it('publicar envía el JSON serializado (sin neto) y cuenta los productos', async () => {
    await expect(service.publicar()).resolves.toEqual({
      estado: 'publicado',
      repo: 'inferiore/luxuryhorizon',
      path: 'website/catalogo.json',
      productos: 1,
    });
    const [contenido] = publisher.publish.mock.calls[0] as [string];
    expect(contenido.endsWith('\n')).toBe(true);
    const publicado = JSON.parse(contenido) as Catalog;
    expect(publicado.destinations[0].products[0].price_cop).toBe(390000);
    expect(contenido).not.toContain('200000');
    expect(contenido).not.toContain('40000');
  });

  it('propaga los errores del publicador', async () => {
    publisher.publish.mockRejectedValue(new Error('503'));
    await expect(service.publicar()).rejects.toThrow('503');
  });
});
