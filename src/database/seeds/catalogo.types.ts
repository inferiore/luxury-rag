/**
 * Forma de website/catalogo.json (ver spec 12). Solo se tipan los campos que
 * usa el mapper a `productos`.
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
