/**
 * Forma de website/catalogo.json (ver spec 12 y spec 20). Lo usan el seed de
 * `productos` y el generador del catálogo público (spec 20).
 */
export interface Bilingual<T> {
  es: T;
  en: T;
}

export interface CatalogPriceOption {
  price_cop: number;
  label_es: string;
  label_en: string;
}

/** Spec 20: horario de un tour ("HH:MM" 24 h); `end` opcional. */
export interface CatalogSchedule {
  start: string;
  end?: string;
}

export interface CatalogProduct {
  id: string;
  name: string;
  price_cop: number;
  price_unit: string;
  description: Bilingual<string | null> | null;
  highlights?: Bilingual<string[] | null> | null;
  includes?: Bilingual<string[] | null> | null;
  not_includes?: Bilingual<string[] | null> | null;
  embarkation?: Bilingual<string | null> | null;
  images?: string[];
  upsell?: Bilingual<string>;
  price_options?: CatalogPriceOption[];
  /** Spec 20 (opcional): precio público en dólares (productos.precio_dolar). */
  price_usd?: number;
  /** Spec 20 (opcional): horarios; varios si el tour se duplicó por horario. */
  schedules?: CatalogSchedule[];
}

export interface CatalogDestination {
  id: string;
  name: string;
  products: CatalogProduct[];
  [key: string]: unknown;
}

export interface Catalog {
  meta: { currency: string; [key: string]: unknown };
  destinations: CatalogDestination[];
}
