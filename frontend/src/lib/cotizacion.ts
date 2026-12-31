import type {
  ClienteDto,
  CotizacionDto,
  EnviarCotizacionPayload,
  EstadoCotizacion,
  ProductoDto,
  TipoCotizacion,
  UpsertCotizacionPayload,
} from '../api/cotizaciones-types';

export interface LineaDraft {
  key: string;
  productoId: string | null;
  /** Solo para mostrar destino, embarque y opciones de precio; no se envía. */
  producto: ProductoDto | null;
  nombre: string;
  descripcion: string;
  fechaServicio: string;
  /** "HH:MM" 24 h o "" (sin hora). Se copia del producto y es editable (spec 16). */
  horaInicio: string;
  horaFin: string;
  cantidad: number;
  precioUnitario: number;
}

/** "HH:MM" 24 h, igual que el backend. */
export const HORA_LINEA_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;

export interface CotizacionDraft {
  id: string | null;
  numero: number | null;
  estado: EstadoCotizacion | null;
  enviadaA: string | null;
  enviadaAt: string | null;
  tipo: TipoCotizacion;
  cliente: ClienteDto | null;
  fechaEmision: string;
  descuento: number;
  observaciones: string;
  lineas: LineaDraft[];
}

let keySeq = 0;
export function nextLineKey(): string {
  keySeq += 1;
  return `l${Date.now().toString(36)}${keySeq}`;
}

export function emptyDraft(): CotizacionDraft {
  return {
    id: null,
    numero: null,
    estado: null,
    enviadaA: null,
    enviadaAt: null,
    tipo: 'cotizacion',
    cliente: null,
    fechaEmision: '',
    descuento: 0,
    observaciones: '',
    lineas: [],
  };
}

export function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

/** Convierte lo que escribe el usuario en un número ≥ 0 (vacío o inválido → 0). */
export function parseAmount(value: string): number {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

export function lineaSubtotal(linea: Pick<LineaDraft, 'cantidad' | 'precioUnitario'>): number {
  return round2(linea.cantidad * linea.precioUnitario);
}

/** Mismo cálculo que el backend: el descuento no puede superar el subtotal. */
export function calcularTotales(lineas: LineaDraft[], descuento: number) {
  const subtotal = round2(lineas.reduce((acc, l) => acc + lineaSubtotal(l), 0));
  const descuentoAplicado = round2(Math.min(Math.max(descuento, 0), subtotal));
  return {
    subtotal,
    descuento: descuentoAplicado,
    total: round2(subtotal - descuentoAplicado),
  };
}

/** Línea nueva desde un producto: copia nombre, horario y precio público. */
export function lineaDesdeProducto(producto: ProductoDto, fechaServicio = ''): LineaDraft {
  return {
    key: nextLineKey(),
    productoId: producto.id,
    producto,
    nombre: producto.nombre,
    descripcion: '',
    fechaServicio,
    horaInicio: producto.horaInicio ?? '',
    horaFin: producto.horaFin ?? '',
    cantidad: 1,
    precioUnitario: producto.precioPublico,
  };
}

/** Errores del horario de una línea: formato HH:MM y fin posterior al inicio. */
export function validarHorarioLinea(
  linea: Pick<LineaDraft, 'horaInicio' | 'horaFin'>,
  n: number,
): string[] {
  const errores: string[] = [];
  const inicio = linea.horaInicio.trim();
  const fin = linea.horaFin.trim();
  if (inicio && !HORA_LINEA_REGEX.test(inicio))
    errores.push(`La hora de inicio de la línea ${n} debe tener el formato HH:MM (24 h).`);
  if (fin && !HORA_LINEA_REGEX.test(fin))
    errores.push(`La hora de fin de la línea ${n} debe tener el formato HH:MM (24 h).`);
  if (HORA_LINEA_REGEX.test(inicio) && HORA_LINEA_REGEX.test(fin) && fin <= inicio)
    errores.push(`En la línea ${n} la hora de fin debe ser posterior a la de inicio.`);
  return errores;
}

/** ¿Alguna línea tiene fecha de servicio? Sin fechas no hay recordatorios que agendar (spec 16). */
export function tieneLineasConFecha(lineas: Pick<LineaDraft, 'fechaServicio'>[]): boolean {
  return lineas.some((l) => Boolean(l.fechaServicio));
}

/**
 * Cuerpo de POST /cotizaciones/:id/enviar. La casilla de recordatorios está
 * desmarcada por defecto en cotizaciones; solo se envía si hay fechas.
 */
export function payloadEnviarCotizacion(
  to: string,
  incluirCalendario: boolean,
  lineas: Pick<LineaDraft, 'fechaServicio'>[],
): EnviarCotizacionPayload {
  return {
    to,
    ...(incluirCalendario && tieneLineasConFecha(lineas) ? { incluirCalendario: true } : {}),
  };
}

export function validarDraft(draft: CotizacionDraft): string[] {
  const errores: string[] = [];
  if (!draft.cliente) errores.push('Selecciona un cliente.');
  if (!draft.lineas.length) errores.push('Agrega al menos un producto.');
  draft.lineas.forEach((l, i) => {
    const n = i + 1;
    if (!l.nombre.trim()) errores.push(`La línea ${n} no tiene nombre.`);
    if (!Number.isInteger(l.cantidad) || l.cantidad < 1)
      errores.push(`La línea ${n} debe tener una cantidad entera mayor a 0.`);
    if (!(l.precioUnitario >= 0)) errores.push(`La línea ${n} tiene un precio inválido.`);
    errores.push(...validarHorarioLinea(l, n));
  });
  if (draft.descuento < 0) errores.push('El descuento no puede ser negativo.');
  return errores;
}

export function toUpsertPayload(draft: CotizacionDraft): UpsertCotizacionPayload {
  if (!draft.cliente) throw new Error('La cotización no tiene cliente');
  return {
    clienteId: draft.cliente.id,
    tipo: draft.tipo,
    ...(draft.fechaEmision ? { fechaEmision: draft.fechaEmision } : {}),
    descuento: draft.descuento,
    observaciones: draft.observaciones.trim() || null,
    items: draft.lineas.map((l) => ({
      productoId: l.productoId,
      nombre: l.nombre.trim(),
      descripcion: l.descripcion.trim() || null,
      fechaServicio: l.fechaServicio || null,
      horaInicio: l.horaInicio.trim() || null,
      horaFin: l.horaFin.trim() || null,
      cantidad: l.cantidad,
      precioUnitario: l.precioUnitario,
    })),
  };
}

/**
 * Huella de lo que se guarda de un borrador (sin claves de UI). Sirve para
 * saber si hay cambios sin guardar antes de descargar el PDF.
 */
export function firmaDraft(draft: CotizacionDraft): string {
  return JSON.stringify({
    clienteId: draft.cliente?.id ?? null,
    tipo: draft.tipo,
    fechaEmision: draft.fechaEmision,
    descuento: draft.descuento,
    observaciones: draft.observaciones.trim(),
    lineas: draft.lineas.map((l) => [
      l.productoId,
      l.nombre.trim(),
      l.descripcion.trim(),
      l.fechaServicio,
      l.horaInicio.trim(),
      l.horaFin.trim(),
      l.cantidad,
      l.precioUnitario,
    ]),
  });
}

/** true si el borrador nunca se guardó o difiere de la última versión guardada. */
export function tieneCambiosSinGuardar(
  draft: CotizacionDraft,
  firmaGuardada: string | null,
): boolean {
  return !draft.id || firmaGuardada === null || firmaDraft(draft) !== firmaGuardada;
}

export function draftDesdeCotizacion(cotizacion: CotizacionDto): CotizacionDraft {
  return {
    id: cotizacion.id,
    numero: cotizacion.numero,
    estado: cotizacion.estado,
    enviadaA: cotizacion.enviadaA,
    enviadaAt: cotizacion.enviadaAt,
    tipo: cotizacion.tipo,
    cliente: cotizacion.cliente ?? null,
    fechaEmision: cotizacion.fechaEmision,
    descuento: cotizacion.descuento,
    observaciones: cotizacion.observaciones ?? '',
    lineas: [...(cotizacion.items ?? [])]
      .sort((a, b) => a.orden - b.orden)
      .map((item) => ({
        key: nextLineKey(),
        productoId: item.productoId,
        producto: item.producto,
        nombre: item.nombre,
        descripcion: item.descripcion ?? '',
        fechaServicio: item.fechaServicio ?? '',
        horaInicio: item.horaInicio ?? '',
        horaFin: item.horaFin ?? '',
        cantidad: item.cantidad,
        precioUnitario: item.precioUnitario,
      })),
  };
}

export function formatMoney(value: number, moneda = 'COP'): string {
  return new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: moneda,
    maximumFractionDigits: moneda === 'COP' ? 0 : 2,
  }).format(value);
}

export function formatNumero(numero: number | null): string {
  return numero === null ? 'nueva' : String(numero).padStart(3, '0');
}

export function describeCliente(cliente: ClienteDto): string {
  return `${cliente.nombresApellidos} · ${cliente.tipoIdentificacion} ${cliente.numeroIdentificacion}`;
}
