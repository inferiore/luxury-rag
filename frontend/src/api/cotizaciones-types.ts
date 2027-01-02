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

export interface ListaBilingue {
  es: string[];
  en: string[];
}

export interface ProductoMetadata {
  catalog_id?: string;
  price_unit?: string;
  description_en?: string | null;
  embarkation_en?: string | null;
  highlights?: ListaBilingue;
  includes?: ListaBilingue;
  not_includes?: ListaBilingue;
  images?: string[];
  price_options?: PriceOption[];
  upsell?: { es: string; en: string };
}

/** Metadata editable desde el administrador de tours (spec 15). */
export type ProductoMetadataPayload = Omit<ProductoMetadata, 'catalog_id'>;

/** PATCH /productos/:id — todos opcionales. */
export interface UpdateProductoPayload {
  nombre?: string;
  destino?: string;
  neto?: number | null;
  costoMuelle?: number | null;
  precioPublico?: number;
  precioDolar?: number | null;
  moneda?: string;
  descripcion?: string | null;
  lugarEmbarque?: string | null;
  horaInicio?: string | null;
  horaFin?: string | null;
  /** Spec 19: operador fijo del tour; null = sin operador. */
  proveedorId?: string | null;
  activo?: boolean;
  metadata?: ProductoMetadataPayload;
}

/** POST /productos — slug opcional (se genera del nombre). */
export interface CreateProductoPayload extends UpdateProductoPayload {
  slug?: string;
  nombre: string;
  destino: string;
  precioPublico: number;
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
  /** "HH:MM" 24 h (spec 15). */
  horaInicio: string | null;
  horaFin: string | null;
  /** Spec 19: operador fijo del tour. */
  proveedorId: string | null;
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
  /** "HH:MM" 24 h copiado del producto y editable (spec 16). */
  horaInicio: string | null;
  horaFin: string | null;
  cantidad: number;
  precioUnitario: number;
  subtotal: number;
  /** Spec 19 (internos: nunca van al cliente). */
  proveedorId: string | null;
  /** null = "sin neto" (líneas anteriores a spec 19). */
  netoUnitario: number | null;
  /** null = caso A: el operador cobra el neto. */
  cobroOperador: number | null;
  cancelado: boolean;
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
  /** Solo en el listado (spec 14): Σ pagos confirmados y total − pagado. */
  pagado?: number;
  saldo?: number;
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
    horaInicio: string | null;
    horaFin: string | null;
    cantidad: number;
    precioUnitario: number;
    proveedorId: string | null;
    netoUnitario: number | null;
    cobroOperador: number | null;
    cancelado: boolean;
  }[];
}

export interface EnviarCotizacionPayload {
  to?: string;
  cc?: string[];
  /** Spec 16: adjunta el .ics y los botones de Google Calendar. */
  incluirCalendario?: boolean;
}

// ---- Pagos y recibos de caja (rag/specs/14-pagos-recibos-caja.md) ----

export const METODOS_PAGO_MANUAL = ['efectivo', 'transferencia', 'otro'] as const;
export type MetodoPagoManual = (typeof METODOS_PAGO_MANUAL)[number];
export type MetodoPago = 'bold' | MetodoPagoManual;
export type EstadoPago = 'pendiente' | 'pagado' | 'vencido' | 'anulado';

export interface ReciboDto {
  id: string;
  numero: number;
  monto: number;
  totalCotizacion: number;
  saldoPendiente: number;
  concepto: string;
  fecha: string;
  enviadoAt: string | null;
  enviadoA: string | null;
  anuladoAt: string | null;
  createdAt: string;
}

export interface PagoDto {
  id: string;
  cotizacionId: string;
  metodo: MetodoPago;
  estado: EstadoPago;
  monto: number;
  descripcion: string | null;
  boldPaymentLink: string | null;
  boldUrl: string | null;
  expiresAt: string | null;
  pagadoAt: string | null;
  referencia: string | null;
  creadoPor: { id: string; nombre: string } | null;
  createdAt: string;
  recibo: ReciboDto | null;
}

export interface ResumenPagosDto {
  total: number;
  pagado: number;
  saldo: number;
}

export interface PagosCotizacionDto {
  cotizacionId: string;
  resumen: ResumenPagosDto;
  pagos: PagoDto[];
  /** Solo tras verificar un enlace: estado reportado por Bold. */
  estadoBold?: string;
  /** Solo si ESTA verificación confirmó el pago: resultado del envío automático del recibo. */
  reciboEnviado?: boolean;
  /** Motivo legible: "enviado a x@y.com", "el cliente no tiene email", "no se pudo enviar: …". */
  envioRecibo?: string;
}

/** Spec 17: notificación recibida en el webhook de Bold (solo admin). */
export type ResultadoEventoBold = 'pendiente' | 'procesado' | 'ignorado' | 'error';

export interface EventoBoldDto {
  id: string;
  recibidoAt: string;
  tipo: string | null;
  eventoId: string | null;
  paymentLink: string | null;
  firmaValida: boolean;
  resultado: ResultadoEventoBold;
  detalle: string | null;
  pagoId: string | null;
  payload: unknown;
}

export interface CrearEnlacePayload {
  monto: number;
  descripcion?: string;
}

export interface PagoManualPayload {
  monto: number;
  metodo: MetodoPagoManual;
  referencia?: string;
  descripcion?: string;
  fecha?: string;
}

export interface EnviarReciboPayload {
  to?: string;
  cc?: string[];
  /** Spec 16: adjunta el .ics y los botones de Google Calendar. */
  incluirCalendario?: boolean;
}
