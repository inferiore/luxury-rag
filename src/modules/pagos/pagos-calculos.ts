import { round2 } from '../cotizaciones/cotizacion-calculos';
import { formatNumero } from '../cotizaciones/cotizacion-email.template';
import type { Cotizacion } from '../cotizaciones/entities/cotizacion.entity';
import type { EstadoPago, MetodoPago } from './entities/cotizacion-pago.entity';

export interface ResumenPagos {
  total: number;
  pagado: number;
  /** total − pagado. Puede ser negativo si la cotización bajó después de pagarse. */
  saldo: number;
}

/** Saldo de una cotización (spec 14): total − Σ pagos en estado `pagado`. */
export function calcularResumen(
  total: number,
  pagos: { estado: EstadoPago; monto: number }[],
): ResumenPagos {
  const pagado = round2(
    pagos
      .filter((p) => p.estado === 'pagado')
      .reduce((acc, p) => acc + Number(p.monto), 0),
  );
  return { total: round2(total), pagado, saldo: round2(total - pagado) };
}

/**
 * Valida el monto de un enlace o pago contra el saldo. Devuelve el mensaje
 * de error o null. No se permite ≤ 0 ni más que el saldo: un sobrepago se
 * registraría como un recibo por más de lo que se debe.
 */
export function validarMontoPago(monto: number, saldo: number): string | null {
  if (!Number.isFinite(monto) || monto <= 0) {
    return 'El monto debe ser mayor que cero';
  }
  if (saldo <= 0) return 'La cotización no tiene saldo pendiente';
  if (round2(monto) > round2(saldo)) {
    return `El monto no puede superar el saldo pendiente (${saldo})`;
  }
  return null;
}

/** Bold acepta descripciones de 2 a 100 caracteres. */
export const BOLD_DESCRIPCION_MAX = 100;

/** Recorta al límite de Bold (con "…") y colapsa espacios. */
export function recortarDescripcionBold(texto: string): string {
  const limpio = texto.replace(/\s+/g, ' ').trim();
  if (limpio.length <= BOLD_DESCRIPCION_MAX) return limpio;
  return `${limpio.slice(0, BOLD_DESCRIPCION_MAX - 1).trimEnd()}…`;
}

/** "Cotización N.º 007 — Ana Pérez" (recortada al límite de Bold). */
export function descripcionEnlaceBold(
  cotizacion: Pick<Cotizacion, 'tipo' | 'numero' | 'cliente'>,
): string {
  const etiqueta =
    cotizacion.tipo === 'itinerario' ? 'Itinerario' : 'Cotización';
  const cliente = cotizacion.cliente?.nombresApellidos?.trim();
  const base = `${etiqueta} N.º ${formatNumero(cotizacion.numero)}`;
  return recortarDescripcionBold(cliente ? `${base} — ${cliente}` : base);
}

export type EstadoEnlaceBold = Extract<
  EstadoPago,
  'pendiente' | 'pagado' | 'vencido'
>;

/**
 * Estado de Bold (`GET /online/link/v1/{id}`) → estado del pago.
 * Documentados: ACTIVE (se puede pagar, o un intento falló), PROCESSING
 * (pago en curso), PAID y EXPIRED. Cualquier otro valor se trata como
 * pendiente: nunca se da por pagado algo que Bold no confirmó como PAID.
 */
export function mapBoldLinkStatus(status: string): EstadoEnlaceBold {
  switch (status.trim().toUpperCase()) {
    case 'PAID':
      return 'pagado';
    case 'EXPIRED':
      return 'vencido';
    default:
      return 'pendiente';
  }
}

export const ETIQUETAS_METODO: Record<MetodoPago, string> = {
  bold: 'Bold (enlace de pago)',
  efectivo: 'Efectivo',
  transferencia: 'Transferencia',
  otro: 'Otro',
};

/** Concepto del recibo: la descripción del pago o "Abono/Pago total a la cotización N.º 007". */
export function conceptoRecibo(
  pago: { descripcion: string | null },
  cotizacion: Pick<Cotizacion, 'tipo' | 'numero'>,
  saldoDespues: number,
): string {
  const descripcion = pago.descripcion?.trim();
  if (descripcion) return descripcion.slice(0, 300);
  const etiqueta =
    cotizacion.tipo === 'itinerario' ? 'al itinerario' : 'a la cotización';
  const tipo = saldoDespues <= 0 ? 'Pago total' : 'Abono';
  return `${tipo} ${etiqueta} N.º ${formatNumero(cotizacion.numero)}`;
}

/**
 * 'YYYY-MM-DD' de un pago manual → instante a mediodía en Colombia (UTC−5,
 * sin horario de verano), para que la fecha no se corra al mostrarla.
 */
export function fechaPagoAt(fecha: string): Date {
  return new Date(`${fecha}T12:00:00-05:00`);
}
