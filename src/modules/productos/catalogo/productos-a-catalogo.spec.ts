import { catalogToProductoRows } from '../../../database/seeds/catalogo-to-productos';
import { CATALOGO_SNAPSHOT } from '../../../database/seeds/catalogo.snapshot';
import type {
  Catalog,
  CatalogProduct,
} from '../../../database/seeds/catalogo.types';
import type { Producto } from '../entities/producto.entity';
import {
  CATALOG_META,
  productoACatalogProduct,
  productosACatalogo,
  serializarCatalogo,
  toCatalogImage,
} from './productos-a-catalogo';

/** Los 28 productos del seed (spec 12) + citytour-tarde (spec 15) como entidades. */
function productosActuales(): Producto[] {
  const rows = catalogToProductoRows(CATALOGO_SNAPSHOT);
  const productos: Producto[] = rows.map((r, i) => ({
    id: `id-${i}`,
    slug: r.slug,
    nombre: r.nombre,
    destino: r.destino,
    neto: 50000,
    costoMuelle: 10000,
    precioPublico: r.precio_publico,
    precioDolar: null,
    moneda: r.moneda,
    descripcion: r.descripcion,
    lugarEmbarque: r.lugar_embarque,
    horaInicio: null,
    horaFin: null,
    proveedorId: 'prov-secreto',
    activo: true,
    metadata: r.metadata,
    createdAt: new Date('2026-12-31T17:46:00Z'),
    updatedAt: new Date('2026-12-31T17:46:00Z'),
  }));
  const citytour = productos.find((p) => p.slug === 'citytour')!;
  citytour.horaInicio = '08:00';
  citytour.horaFin = '12:00';
  productos.push({
    ...citytour,
    id: 'id-tarde',
    slug: 'citytour-tarde',
    horaInicio: '13:00',
    horaFin: '17:00',
    createdAt: new Date('2026-12-31T21:59:00Z'),
  });
  return productos;
}

/** Normaliza el JSON original (null ↔ []) y quita campos nuevos para comparar. */
function normalizar(catalog: Catalog): unknown {
  return catalog.destinations.map((d) => ({
    ...d,
    products: d.products.map((p: CatalogProduct) => {
      const copia: Record<string, unknown> = { ...p };
      for (const k of ['highlights', 'includes', 'not_includes'] as const) {
        copia[k] = { es: p[k]?.es ?? [], en: p[k]?.en ?? [] };
      }
      delete copia.schedules;
      delete copia.price_usd;
      return copia;
    }),
  }));
}

describe('productosACatalogo (spec 20)', () => {
  it('los 29 productos actuales reproducen el catalogo.json actual', () => {
    const catalog = productosACatalogo(productosActuales());
    expect(catalog.meta).toEqual({
      name: CATALOG_META.name,
      currency: 'COP',
      destinations: ['cartagena', 'medellin'],
      source: CATALOG_META.source,
      notes: CATALOG_META.notes,
    });
    expect(normalizar(catalog)).toEqual(normalizar(CATALOGO_SNAPSHOT));
    // Mismo orden de claves por producto que el JSON existente.
    const original = CATALOGO_SNAPSHOT.destinations[1].products.find(
      (p) => p.id === 'nocturno',
    )!;
    const generado = catalog.destinations[1].products.find(
      (p) => p.id === 'nocturno',
    )!;
    expect(Object.keys(generado)).toEqual(Object.keys(original));
  });

  it('nunca expone neto, costo del muelle, proveedor ni claves internas', () => {
    const texto = serializarCatalogo(productosACatalogo(productosActuales()));
    for (const prohibido of [
      'neto',
      'costoMuelle',
      'costo_muelle',
      'proveedor',
      'prov-secreto',
      'catalog_id',
      '"activo"',
      'id-0',
    ]) {
      expect(texto).not.toContain(prohibido);
    }
  });

  it('descarta metadata desconocida (lista blanca)', () => {
    const [p] = productosActuales();
    p.metadata = { ...p.metadata, interno: 'x', comision: 10 };
    const product = productoACatalogProduct(p) as unknown as Record<
      string,
      unknown
    >;
    expect(product.interno).toBeUndefined();
    expect(product.comision).toBeUndefined();
  });

  it('agrupa los tours duplicados por horario en uno con varios schedules', () => {
    const catalog = productosACatalogo(productosActuales());
    const cartagena = catalog.destinations[0].products;
    expect(cartagena.filter((p) => p.name === 'City Tour')).toHaveLength(1);
    expect(cartagena.find((p) => p.id === 'citytour')!.schedules).toEqual([
      { start: '08:00', end: '12:00' },
      { start: '13:00', end: '17:00' },
    ]);
  });

  it('no agrupa si el precio difiere', () => {
    const productos = productosActuales();
    productos.find((p) => p.slug === 'citytour-tarde')!.precioPublico = 95000;
    const ids = productosACatalogo(productos).destinations[0].products.map(
      (p) => p.id,
    );
    expect(ids).toContain('citytour-tarde');
    expect(ids[ids.length - 1]).toBe('citytour-tarde');
  });

  it('omite los inactivos', () => {
    const productos = productosActuales();
    productos.find((p) => p.slug === 'mangata')!.activo = false;
    const ids = productosACatalogo(productos).destinations[0].products.map(
      (p) => p.id,
    );
    expect(ids).not.toContain('mangata');
  });

  it('tours nuevos al final de su destino (por fecha de creación) y destinos nuevos al final', () => {
    const productos = productosActuales();
    const base = productos[0];
    productos.unshift(
      {
        ...base,
        id: 'n2',
        slug: 'zeta',
        nombre: 'Zeta',
        createdAt: new Date('2027-01-02T00:00:00Z'),
      },
      {
        ...base,
        id: 'n1',
        slug: 'alfa',
        nombre: 'Alfa',
        createdAt: new Date('2027-01-01T00:00:00Z'),
      },
      {
        ...base,
        id: 'n3',
        slug: 'johnny-cay',
        nombre: 'Johnny Cay',
        destino: 'San Andrés',
      },
    );
    const catalog = productosACatalogo(productos);
    const cartagena = catalog.destinations[0].products.map((p) => p.id);
    expect(cartagena[0]).toBe('pao-pao');
    expect(cartagena.slice(-2)).toEqual(['alfa', 'zeta']);
    expect(catalog.meta.destinations).toEqual([
      'cartagena',
      'medellin',
      'san-andres',
    ]);
    expect(catalog.destinations[2]).toMatchObject({
      id: 'san-andres',
      name: 'San Andrés',
      catalog_page: null,
      images_dir: null,
    });
  });

  it('sin productos activos el catálogo queda sin destinos', () => {
    expect(productosACatalogo([]).destinations).toEqual([]);
  });
});

describe('productoACatalogProduct (spec 20)', () => {
  const base = productosActuales()[0];

  it('incluye price_usd, upsell y un schedule solo con inicio cuando aplican', () => {
    const p = {
      ...base,
      precioDolar: 38,
      horaInicio: '07:30',
      horaFin: null,
      metadata: {
        ...base.metadata,
        upsell: { es: 'Sube a VIP', en: 'Go VIP' },
      },
    } as Producto;
    const product = productoACatalogProduct(p);
    expect(product.price_usd).toBe(38);
    expect(product.schedules).toEqual([{ start: '07:30' }]);
    expect(product.upsell).toEqual({ es: 'Sube a VIP', en: 'Go VIP' });
  });

  it('sin embarque ni metadata usa valores por defecto', () => {
    const p = {
      ...base,
      lugarEmbarque: null,
      descripcion: '  ',
      metadata: null,
    } as Producto;
    const product = productoACatalogProduct(p);
    expect(product.embarkation).toBeUndefined();
    expect(product.price_unit).toBe('COP / persona');
    expect(product.description).toEqual({ es: null, en: null });
    expect(product.images).toEqual([]);
    expect(product.highlights).toEqual({ es: [], en: [] });
    expect(product.price_options).toBeUndefined();
    expect(product.schedules).toBeUndefined();
  });

  it('convierte el precio decimal a número', () => {
    const p = { ...base, precioPublico: '390000.00' as unknown as number };
    expect(productoACatalogProduct(p).price_cop).toBe(390000);
  });
});

describe('toCatalogImage / serializarCatalogo', () => {
  it('vuelve relativas solo las imágenes del sitio', () => {
    expect(
      toCatalogImage(
        'https://luxuryhorizon.lat/website/images/catalogo/a.webp',
      ),
    ).toBe('images/catalogo/a.webp');
    expect(toCatalogImage('https://cdn.x.com/a.jpg')).toBe(
      'https://cdn.x.com/a.jpg',
    );
  });

  it('serializa con 2 espacios y salto de línea final', () => {
    expect(
      serializarCatalogo({ meta: { currency: 'COP' }, destinations: [] }),
    ).toBe(
      '{\n  "meta": {\n    "currency": "COP"\n  },\n  "destinations": []\n}\n',
    );
  });
});
