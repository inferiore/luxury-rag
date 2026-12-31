import type {
  CotizacionDto,
  EnviarReciboPayload,
  EstadoPago,
  EventoBoldDto,
  MetodoPago,
  PagoDto,
  PagosCotizacionDto,
  ResumenPagosDto,
} from '../api/cotizaciones-types';
import { formatMoney, formatNumero } from './cotizacion';

/** Tope por enlace de Bold (BOLD_MAX_AMOUNT_COP) y mínimo; el backend es quien decide. */
export const BOLD_MIN_COP = 1_000;
export const BOLD_MAX_COP = 30_000_000;

export const ETIQUETA_ESTADO: Record<EstadoPago, string> = {
  pendiente: 'Pendiente',
  pagado: 'Pagado',
  vencido: 'Vencido',
  anulado: 'Anulado',
};

export function badgeEstado(estado: EstadoPago): string {
  if (estado === 'pagado') return 'badge-success';
  if (estado === 'pendiente') return 'badge-info';
  return 'badge-error';
}

export const ETIQUETA_METODO: Record<MetodoPago, string> = {
  bold: 'Enlace Bold',
  efectivo: 'Efectivo',
  transferencia: 'Transferencia',
  otro: 'Otro',
};

/** Monto sugerido para un enlace nuevo: el saldo en COP enteros (Bold no acepta centavos; 0 si no hay saldo). */
export function montoSugerido(resumen: ResumenPagosDto | undefined): number {
  if (!resumen || resumen.saldo <= 0) return 0;
  return Math.floor(resumen.saldo);
}

/** Valida el monto de un enlace Bold; devuelve el mensaje o null. */
export function validarMontoEnlace(monto: number, saldo: number): string | null {
  if (!Number.isFinite(monto) || monto <= 0) return 'Indica un monto mayor que cero.';
  if (!Number.isInteger(monto)) return 'Bold solo acepta pesos enteros.';
  if (saldo <= 0) return 'La cotización no tiene saldo pendiente.';
  if (monto > saldo) return `El monto supera el saldo (${formatMoney(saldo)}).`;
  if (monto < BOLD_MIN_COP || monto > BOLD_MAX_COP) {
    return `Bold acepta entre ${formatMoney(BOLD_MIN_COP)} y ${formatMoney(BOLD_MAX_COP)} por enlace.`;
  }
  return null;
}

/** Valida un pago manual; devuelve el mensaje o null. */
export function validarPagoManual(monto: number, saldo: number, fecha: string, hoy: string): string | null {
  if (!Number.isFinite(monto) || monto <= 0) return 'Indica un monto mayor que cero.';
  if (saldo <= 0) return 'La cotización no tiene saldo pendiente.';
  if (Math.round(monto * 100) > Math.round(saldo * 100)) {
    return `El monto supera el saldo (${formatMoney(saldo)}).`;
  }
  if (fecha && fecha > hoy) return 'La fecha del pago no puede ser futura.';
  return null;
}

/** Fecha de hoy en Colombia como 'YYYY-MM-DD'. */
export function hoyColombia(now: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Bogota',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}

/** Mensaje para compartir un enlace de pago por WhatsApp. */
export function mensajeWhatsAppPago(
  pago: Pick<PagoDto, 'monto' | 'boldUrl'>,
  cotizacion: { numero: number | null; tipo: CotizacionDto['tipo']; clienteNombre?: string | null },
): string {
  const etiqueta = cotizacion.tipo === 'itinerario' ? 'itinerario' : 'cotización';
  const nombre = cotizacion.clienteNombre?.split(' ')[0];
  return [
    `Hola${nombre ? ` ${nombre}` : ''}, este es el enlace de pago de tu ${etiqueta} N.º ${formatNumero(cotizacion.numero)} con Luxury Horizon por ${formatMoney(pago.monto)}:`,
    pago.boldUrl ?? '',
  ].join('\n');
}

/** `https://wa.me/?text=...` (el asesor elige el contacto en WhatsApp). */
export function whatsappUrl(texto: string): string {
  return `https://wa.me/?text=${encodeURIComponent(texto)}`;
}

/** Indicador para "Cotizaciones guardadas": pagada, saldo o nada si no hay pagos. */
export function indicadorPago(
  c: Pick<CotizacionDto, 'total' | 'pagado' | 'saldo' | 'moneda'>,
): { texto: string; clase: string } | null {
  const pagado = c.pagado ?? 0;
  if (pagado <= 0) return null;
  const saldo = c.saldo ?? c.total - pagado;
  if (saldo <= 0) return { texto: 'Pagada', clase: 'badge-success' };
  return { texto: `Saldo ${formatMoney(saldo, c.moneda)}`, clase: 'badge-info' };
}

/** Un enlace pendiente cuya fecha de vencimiento ya pasó (se sugiere verificar). */
export function enlaceExpirado(pago: Pick<PagoDto, 'estado' | 'expiresAt'>, now = new Date()): boolean {
  return pago.estado === 'pendiente' && !!pago.expiresAt && new Date(pago.expiresAt) < now;
}

/** Copia al portapapeles; false si el navegador no lo permite. */
export async function copiarTexto(texto: string): Promise<boolean> {
  try {
    if (!navigator.clipboard) return false;
    await navigator.clipboard.writeText(texto);
    return true;
  } catch {
    return false;
  }
}

/** "a@x.com, b@y.com" → ['a@x.com', 'b@y.com'] (para el CC del recibo). */
export function parseEmails(value: string): string[] {
  return value
    .split(/[,;\s]+/)
    .map((e) => e.trim())
    .filter(Boolean);
}

/** Formulario de envío del recibo por email. */
export interface EnvioReciboForm {
  reciboId: string;
  to: string;
  cc: string;
  /** Spec 16: marcado por defecto (el envío del recibo es después del pago). */
  incluirCalendario: boolean;
}

/** Estado inicial del formulario: al cliente y con recordatorios si hay fechas. */
export function nuevoEnvioRecibo(
  reciboId: string,
  clienteEmail: string | null,
  hayFechas: boolean,
): EnvioReciboForm {
  return { reciboId, to: clienteEmail ?? '', cc: '', incluirCalendario: hayFechas };
}

/**
 * Cuerpo de POST /recibos/:id/enviar. `incluirCalendario` solo va si se puede
 * agendar algo (hay líneas con fecha) y la casilla está marcada.
 */
export function payloadEnviarRecibo(form: EnvioReciboForm, hayFechas: boolean): EnviarReciboPayload {
  return {
    to: form.to.trim() || undefined,
    cc: parseEmails(form.cc),
    ...(hayFechas && form.incluirCalendario ? { incluirCalendario: true } : {}),
  };
}

/** Cada cuánto se refrescan los pagos mientras haya enlaces de Bold pendientes (el webhook los confirma solo). */
export const REFRESCO_PAGOS_MS = 30_000;

/** Hay enlaces de Bold pendientes: el webhook (spec 17) puede confirmarlos en cualquier momento. */
export function hayEnlacesPendientes(data: PagosCotizacionDto | undefined): boolean {
  return !!data?.pagos.some((p) => p.metodo === 'bold' && p.estado === 'pendiente');
}

/** Texto del estado de envío de un recibo: enviado, anulado o "sin enviar". */
export function estadoEnvioRecibo(
  recibo: Pick<NonNullable<PagoDto['recibo']>, 'enviadoAt' | 'enviadoA' | 'anuladoAt'>,
  formatearFecha: (iso: string) => string,
): string {
  if (recibo.anuladoAt) return 'anulado';
  if (recibo.enviadoAt) return `enviado a ${recibo.enviadoA ?? ''} (${formatearFecha(recibo.enviadoAt)})`;
  return 'sin enviar';
}

export const ETIQUETA_RESULTADO_BOLD: Record<EventoBoldDto['resultado'], string> = {
  pendiente: 'En proceso',
  procesado: 'Procesado',
  ignorado: 'Ignorado',
  error: 'Error',
};

/** Clase del badge según el resultado del evento. */
export function badgeResultadoBold(evento: Pick<EventoBoldDto, 'resultado' | 'firmaValida'>): string {
  if (!evento.firmaValida || evento.resultado === 'error') return 'badge-error';
  if (evento.resultado === 'procesado') return 'badge-success';
  return 'badge-info';
}

/** Mensaje de estado tras "Verificar pago", con el resultado del envío automático del recibo. */
export function mensajeVerificacion(estado: PagosCotizacionDto, pagoId: string): string {
  const pago = estado.pagos.find((p) => p.id === pagoId);
  if (pago?.estado === 'pagado') {
    const base = `Pago confirmado por Bold. Recibo N.º ${pago.recibo?.numero ?? ''} generado.`;
    if (estado.envioRecibo === undefined) return base;
    return estado.reciboEnviado
      ? `${base} Recibo ${estado.envioRecibo}.`
      : `${base} Recibo sin enviar: ${estado.envioRecibo}.`;
  }
  if (pago?.estado === 'vencido') return 'El enlace venció sin pago.';
  return `Bold aún no reporta el pago (${estado.estadoBold ?? 'pendiente'}).`;
}
