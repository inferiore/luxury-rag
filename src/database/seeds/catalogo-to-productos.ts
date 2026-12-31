import type { Bilingual, Catalog, CatalogProduct } from './catalogo.types';

/** Base pública de las imágenes del catálogo (website/ servido en el sitio). */
export const CATALOG_IMAGES_BASE_URL = 'https://luxuryhorizon.lat/website/';

export interface ProductoSeedRow {
  slug: string;
  nombre: string;
  destino: string;
  neto: number | null;
  costo_muelle: number | null;
  precio_publico: number;
  precio_dolar: number | null;
  moneda: string;
  descripcion: string | null;
  lugar_embarque: string | null;
  activo: boolean;
  metadata: Record<string, unknown>;
}

/** Columnas de `productos` que llena el seed, en el orden de ProductoSeedRow. */
export const PRODUCTO_SEED_COLUMNS: (keyof ProductoSeedRow)[] = [
  'slug',
  'nombre',
  'destino',
  'neto',
  'costo_muelle',
  'precio_publico',
  'precio_dolar',
  'moneda',
  'descripcion',
  'lugar_embarque',
  'activo',
  'metadata',
];

function cleanText(value: string | null | undefined): string | null {
  if (value === null || value === undefined) return null;
  const trimmed = value.trim();
  return trimmed.length ? trimmed : null;
}

function bilingualList(value: Bilingual<string[] | null> | null | undefined): {
  es: string[];
  en: string[];
} {
  return { es: value?.es ?? [], en: value?.en ?? [] };
}

export function toAbsoluteImageUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) return path;
  return CATALOG_IMAGES_BASE_URL + path.replace(/^\/+/, '');
}

/**
 * Separa un producto del catálogo en columnas relacionales (las de la hoja
 * "Servicios" del Excel) y `metadata` (contenido de catálogo). Neto, costo
 * del muelle y precio en dólares no existen en el JSON: quedan en null.
 */
export function catalogProductToRow(
  product: CatalogProduct,
  destino: string,
  moneda: string,
): ProductoSeedRow {
  const metadata: Record<string, unknown> = {
    catalog_id: product.id,
    price_unit: product.price_unit,
    description_en: cleanText(product.description?.en),
    embarkation_en: cleanText(product.embarkation?.en),
    highlights: bilingualList(product.highlights),
    includes: bilingualList(product.includes),
    not_includes: bilingualList(product.not_includes),
    images: (product.images ?? []).map(toAbsoluteImageUrl),
  };
  if (product.price_options) metadata.price_options = product.price_options;
  if (product.upsell) metadata.upsell = product.upsell;

  return {
    slug: product.id,
    nombre: product.name.trim(),
    destino,
    neto: null,
    costo_muelle: null,
    precio_publico: product.price_cop,
    precio_dolar: null,
    moneda,
    descripcion: cleanText(product.description?.es),
    lugar_embarque: cleanText(product.embarkation?.es),
    activo: true,
    metadata,
  };
}

export function catalogToProductoRows(catalog: Catalog): ProductoSeedRow[] {
  const moneda = catalog.meta?.currency ?? 'COP';
  return catalog.destinations.flatMap((destination) =>
    destination.products.map((product) =>
      catalogProductToRow(product, destination.name, moneda),
    ),
  );
}
