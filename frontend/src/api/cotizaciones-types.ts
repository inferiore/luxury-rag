// Tipos que reflejan los contratos de rag/specs/12-cotizaciones-clientes-productos.md.

export const TIPOS_IDENTIFICACION = [
  'CC',
  'CE',
  'TI',
  'PASAPORTE',
  'NIT',
  'PPT',
  'DNI',
  'OTRO',
] as const;
export type TipoIdentificacion = (typeof TIPOS_IDENTIFICACION)[number];

export interface ClienteDto {
  id: string;
  nombresApellidos: string;
  telefono: string;
  email: string | null;
  ciudad: string | null;
  tipoIdentificacion: TipoIdentificacion;
  numeroIdentificacion: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateClientePayload {
  nombresApellidos: string;
  telefono: string;
  email?: string | null;
  ciudad?: string | null;
  tipoIdentificacion: TipoIdentificacion;
  numeroIdentificacion: string;
}

export interface PriceOption {
  price_cop: number;
  label_es: string;
  label_en: string;
}

export interface ProductoMetadata {
  catalog_id?: string;
  price_unit?: string;
  highlights?: { es: string[]; en: string[] };
  includes?: { es: string[]; en: string[] };
  not_includes?: { es: string[]; en: string[] };
  images?: string[];
  price_options?: PriceOption[];
  upsell?: { es: string; en: string };
}

export interface ProductoDto {
  id: string;
  slug: string;
  nombre: string;
  destino: string;
  neto: number | null;
  costoMuelle: number | null;
  precioPublico: number;
  precioDolar: number | null;
  moneda: string;
  descripcion: string | null;
  lugarEmbarque: string | null;
  activo: boolean;
  metadata: ProductoMetadata | null;
}

export type TipoCotizacion = 'cotizacion' | 'itinerario';
export type EstadoCotizacion = 'borrador' | 'enviada';

export interface CotizacionItemDto {
  id: string;
  productoId: string | null;
  producto: ProductoDto | null;
  orden: number;
  nombre: string;
  descripcion: string | null;
  fechaServicio: string | null;
  cantidad: number;
  precioUnitario: number;
  subtotal: number;
}

export interface CotizacionDto {
  id: string;
  numero: number;
  tipo: TipoCotizacion;
  estado: EstadoCotizacion;
  clienteId: string;
  cliente?: ClienteDto;
  moneda: string;
  fechaEmision: string;
  subtotal: number;
  descuento: number;
  total: number;
  observaciones: string | null;
  enviadaAt: string | null;
  enviadaA: string | null;
  items?: CotizacionItemDto[];
  createdAt: string;
  updatedAt: string;
}

export interface UpsertCotizacionPayload {
  clienteId: string;
  tipo: TipoCotizacion;
  fechaEmision?: string;
  descuento: number;
  observaciones: string | null;
  items: {
    productoId: string | null;
    nombre: string;
    descripcion: string | null;
    fechaServicio: string | null;
    cantidad: number;
    precioUnitario: number;
  }[];
}

export interface EnviarCotizacionPayload {
  to?: string;
  cc?: string[];
}
