import {
  catalogProductToRow,
  catalogToProductoRows,
  CATALOG_IMAGES_BASE_URL,
  PRODUCTO_SEED_COLUMNS,
  toAbsoluteImageUrl,
} from './catalogo-to-productos';
import type { Catalog, CatalogProduct } from './catalogo.types';
import { CATALOGO_SNAPSHOT } from './catalogo.snapshot';

const baseProduct: CatalogProduct = {
  id: 'pao-pao',
  name: ' Pao Pao ',
  price_cop: 390000,
  price_unit: 'COP / persona',
  description: { es: 'Experiencia Premium', en: 'Premium Experience' },
  highlights: { es: ['h-es'], en: ['h-en'] },
  includes: { es: ['i-es'], en: ['i-en'] },
  not_includes: { es: ['n-es'], en: ['n-en'] },
  embarkation: { es: 'Muelle La Bodeguita', en: 'La Bodeguita Pier' },
  images: ['images/catalogo/pao-pao-1.webp'],
};

describe('toAbsoluteImageUrl', () => {
  it('antepone la base del sitio a rutas relativas', () => {
    expect(toAbsoluteImageUrl('images/a.webp')).toBe(
      `${CATALOG_IMAGES_BASE_URL}images/a.webp`,
    );
    expect(toAbsoluteImageUrl('/images/a.webp')).toBe(
      `${CATALOG_IMAGES_BASE_URL}images/a.webp`,
    );
  });

  it('deja intactas las URLs absolutas', () => {
    expect(toAbsoluteImageUrl('https://cdn.x/a.jpg')).toBe(
      'https://cdn.x/a.jpg',
    );
  });
});

describe('catalogProductToRow', () => {
  it('mapea las columnas del Excel y deja null las que el JSON no trae', () => {
    const row = catalogProductToRow(baseProduct, 'Cartagena', 'COP');
    expect(row).toMatchObject({
      slug: 'pao-pao',
      nombre: 'Pao Pao',
      destino: 'Cartagena',
      neto: null,
      costo_muelle: null,
      precio_publico: 390000,
      precio_dolar: null,
      moneda: 'COP',
      descripcion: 'Experiencia Premium',
      lugar_embarque: 'Muelle La Bodeguita',
      activo: true,
    });
  });

  it('envía el contenido de catálogo a metadata', () => {
    const { metadata } = catalogProductToRow(baseProduct, 'Cartagena', 'COP');
    expect(metadata).toEqual({
      catalog_id: 'pao-pao',
      price_unit: 'COP / persona',
      description_en: 'Premium Experience',
      embarkation_en: 'La Bodeguita Pier',
      highlights: { es: ['h-es'], en: ['h-en'] },
      includes: { es: ['i-es'], en: ['i-en'] },
      not_includes: { es: ['n-es'], en: ['n-en'] },
      images: [`${CATALOG_IMAGES_BASE_URL}images/catalogo/pao-pao-1.webp`],
    });
  });

  it('incluye price_options y upsell solo si existen', () => {
    const row = catalogProductToRow(
      {
        ...baseProduct,
        price_options: [{ price_cop: 1, label_es: 'a', label_en: 'b' }],
        upsell: { es: 'up', en: 'up-en' },
      },
      'Medellín',
      'COP',
    );
    expect(row.metadata.price_options).toHaveLength(1);
    expect(row.metadata.upsell).toEqual({ es: 'up', en: 'up-en' });
    expect(
      catalogProductToRow(baseProduct, 'X', 'COP').metadata,
    ).not.toHaveProperty('upsell');
  });

  it('tolera descripción, embarque, listas e imágenes ausentes o null', () => {
    const row = catalogProductToRow(
      {
        id: 'x',
        name: 'X',
        price_cop: 1,
        price_unit: 'u',
        description: { es: '   ', en: null },
        embarkation: null,
        includes: { es: null, en: null },
      },
      'Medellín',
      'COP',
    );
    expect(row.descripcion).toBeNull();
    expect(row.lugar_embarque).toBeNull();
    expect(row.metadata.includes).toEqual({ es: [], en: [] });
    expect(row.metadata.highlights).toEqual({ es: [], en: [] });
    expect(row.metadata.images).toEqual([]);
  });
});

describe('catalogToProductoRows', () => {
  it('aplana destinos usando el nombre del destino y la moneda del catálogo', () => {
    const catalog: Catalog = {
      meta: { currency: 'USD' },
      destinations: [
        { id: 'a', name: 'Cartagena', products: [baseProduct] },
        {
          id: 'b',
          name: 'Medellín',
          products: [{ ...baseProduct, id: 'cafe' }],
        },
      ],
    };
    const rows = catalogToProductoRows(catalog);
    expect(rows.map((r) => [r.slug, r.destino, r.moneda])).toEqual([
      ['pao-pao', 'Cartagena', 'USD'],
      ['cafe', 'Medellín', 'USD'],
    ]);
  });

  it('el snapshot real produce slugs únicos y precios positivos', () => {
    const rows = catalogToProductoRows(CATALOGO_SNAPSHOT);
    expect(rows.length).toBeGreaterThan(0);
    expect(new Set(rows.map((r) => r.slug)).size).toBe(rows.length);
    expect(rows.every((r) => r.precio_publico > 0)).toBe(true);
  });

  it('PRODUCTO_SEED_COLUMNS cubre todas las claves de una fila', () => {
    const row = catalogProductToRow(baseProduct, 'X', 'COP');
    expect([...PRODUCTO_SEED_COLUMNS].sort()).toEqual(Object.keys(row).sort());
  });
});
