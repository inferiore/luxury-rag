import type {
  Bilingual,
  Catalog,
  CatalogDestination,
  CatalogProduct,
  CatalogSchedule,
} from '../../../database/seeds/catalogo.types';
import { CATALOGO_SNAPSHOT } from '../../../database/seeds/catalogo.snapshot';
import { CATALOG_IMAGES_BASE_URL } from '../../../database/seeds/catalogo-to-productos';
import type { Producto } from '../entities/producto.entity';
import { slugify } from '../slug';

/**
 * Spec 20: catálogo público del sitio (website/catalogo.json) generado desde
 * los tours ACTIVOS del administrador (spec 15), con la misma estructura del
 * JSON existente. Lista blanca de campos: NUNCA salen neto, costo del
 * muelle, proveedor ni claves internas de la metadata (catalog_id…).
 */

export const CATALOG_META = {
  name: 'Luxury Horizon — Catálogo',
  source: 'Administrador de tours (rag.luxuryhorizon.lat)',
  notes:
    'Catálogo consolidado de experiencias. Precios en pesos colombianos (COP) por persona salvo indicación. Textos bilingües (es/en) donde el sitio los provee.',
};

const DEFAULT_PRICE_UNIT = 'COP / persona';

/** Orden y datos de destino del catálogo actual (snapshot de website/catalogo.json). */
type DestinationMeta = { id: string; name: string; [key: string]: unknown };

function baseline(): {
  destinations: DestinationMeta[];
  order: Map<string, number>;
} {
  const order = new Map<string, number>();
  let i = 0;
  const destinations = CATALOGO_SNAPSHOT.destinations.map((d) => {
    d.products.forEach((p) => order.set(p.id, i++));
    const { products: _products, ...rest } = d;
    void _products;
    return rest;
  });
  return { destinations, order };
}

function text(value: string | null | undefined): string | null {
  const t = (value ?? '').trim();
  return t ? t : null;
}

function list(value: string[] | null | undefined): string[] {
  return (value ?? []).map((s) => s.trim()).filter(Boolean);
}

function bilingualList(
  value: { es?: string[] | null; en?: string[] | null } | null | undefined,
): Bilingual<string[]> {
  return { es: list(value?.es), en: list(value?.en) };
}

/** Imagen del propio sitio → ruta relativa a website/ (como en el JSON actual). */
export function toCatalogImage(url: string): string {
  const u = url.trim();
  return u.startsWith(CATALOG_IMAGES_BASE_URL)
    ? u.slice(CATALOG_IMAGES_BASE_URL.length)
    : u;
}

function schedule(p: Producto): CatalogSchedule | null {
  if (!p.horaInicio) return null;
  return p.horaFin
    ? { start: p.horaInicio, end: p.horaFin }
    : { start: p.horaInicio };
}

/** Un producto de la base → producto del catálogo público (lista blanca). */
export function productoACatalogProduct(p: Producto): CatalogProduct {
  const m = p.metadata ?? {};
  // Mismo orden de claves que el website/catalogo.json existente.
  // `description` se asigna después de price_options para respetar ese orden.
  const product = {
    id: p.slug,
    name: p.nombre.trim(),
    price_cop: Number(p.precioPublico),
    price_unit: text(m.price_unit) ?? DEFAULT_PRICE_UNIT,
  } as CatalogProduct;
  if (Array.isArray(m.price_options) && m.price_options.length) {
    product.price_options = m.price_options.map((o) => ({
      price_cop: Number(o.price_cop),
      label_es: o.label_es,
      label_en: o.label_en,
    }));
  }
  product.description = { es: text(p.descripcion), en: text(m.description_en) };
  product.highlights = bilingualList(m.highlights);
  product.includes = bilingualList(m.includes);
  product.not_includes = bilingualList(m.not_includes);
  const embEs = text(p.lugarEmbarque);
  const embEn = text(m.embarkation_en);
  if (embEs || embEn) product.embarkation = { es: embEs, en: embEn };
  if (m.upsell && (text(m.upsell.es) || text(m.upsell.en))) {
    product.upsell = { es: m.upsell.es ?? '', en: m.upsell.en ?? '' };
  }
  product.images = list(m.images).map(toCatalogImage);
  if (p.precioDolar !== null && p.precioDolar !== undefined) {
    product.price_usd = Number(p.precioDolar);
  }
  const s = schedule(p);
  if (s) product.schedules = [s];
  return product;
}

function mergeKey(p: Producto): string {
  return [
    slugify(p.destino),
    p.nombre.trim().toLowerCase(),
    Number(p.precioPublico),
  ].join('|');
}

/**
 * Productos activos → catálogo. Destinos en el orden del JSON actual (los
 * nuevos al final); productos en el orden del JSON actual por slug y los
 * nuevos al final de su destino (por fecha de creación y slug). Los tours
 * duplicados por horario (spec 15: mismo destino, nombre y precio) salen como
 * un solo producto con varios `schedules`.
 */
export function productosACatalogo(productos: Producto[]): Catalog {
  const { destinations: known, order } = baseline();
  const activos = productos
    .filter((p) => p.activo)
    .sort((a, b) => {
      const oa = order.get(a.slug) ?? Number.MAX_SAFE_INTEGER;
      const ob = order.get(b.slug) ?? Number.MAX_SAFE_INTEGER;
      if (oa !== ob) return oa - ob;
      const ca = a.createdAt ? new Date(a.createdAt).getTime() : 0;
      const cb = b.createdAt ? new Date(b.createdAt).getTime() : 0;
      if (ca !== cb) return ca - cb;
      return a.slug.localeCompare(b.slug);
    });

  const byDest = new Map<string, CatalogDestination>();
  const merged = new Map<string, CatalogProduct>();
  for (const p of activos) {
    const destId = slugify(p.destino) || 'otros';
    let dest = byDest.get(destId);
    if (!dest) {
      const meta = known.find((d) => d.id === destId);
      dest = meta
        ? { ...meta, name: p.destino.trim(), products: [] }
        : {
            id: destId,
            name: p.destino.trim(),
            catalog_page: null,
            images_dir: null,
            products: [],
          };
      byDest.set(destId, dest);
    }
    const key = mergeKey(p);
    const previo = merged.get(key);
    const s = schedule(p);
    if (previo) {
      if (s) previo.schedules = [...(previo.schedules ?? []), s];
      continue;
    }
    const product = productoACatalogProduct(p);
    merged.set(key, product);
    dest.products.push(product);
  }

  const destOrder = (id: string): number => {
    const i = known.findIndex((d) => d.id === id);
    return i === -1 ? Number.MAX_SAFE_INTEGER : i;
  };
  const destinations = [...byDest.values()].sort(
    (a, b) => destOrder(a.id) - destOrder(b.id) || a.id.localeCompare(b.id),
  );

  return {
    meta: {
      name: CATALOG_META.name,
      currency: 'COP',
      destinations: destinations.map((d) => d.id),
      source: CATALOG_META.source,
      notes: CATALOG_META.notes,
    },
    destinations,
  };
}

/** Texto del archivo: JSON con 2 espacios y salto de línea final. */
export function serializarCatalogo(catalog: Catalog): string {
  return `${JSON.stringify(catalog, null, 2)}\n`;
}
