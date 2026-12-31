import type {
  CrearEnlacePayload,
  EnviarReciboPayload,
  EventoBoldDto,
  PagoManualPayload,
  PagosCotizacionDto,
} from './cotizaciones-types';
import { descargarArchivo, type ArchivoDescargado } from './cotizaciones';
import { apiRequest } from './http';
import type { PaginatedResponse } from './types';

// Spec 14: todas las mutaciones devuelven el estado completo de pagos de la cotización.

const enc = encodeURIComponent;

/** GET /cotizaciones/:id/pagos — resumen, pagos y recibos. */
export function getPagos(cotizacionId: string): Promise<PagosCotizacionDto> {
  return apiRequest<PagosCotizacionDto>(`/cotizaciones/${enc(cotizacionId)}/pagos`, {
    errorLabel: 'cargar los pagos',
  });
}

/** POST /cotizaciones/:id/pagos/enlace — crea un enlace de Bold. */
export function crearEnlacePago(
  cotizacionId: string,
  payload: CrearEnlacePayload,
): Promise<PagosCotizacionDto> {
  return apiRequest<PagosCotizacionDto>(`/cotizaciones/${enc(cotizacionId)}/pagos/enlace`, {
    method: 'POST',
    body: payload,
    errorLabel: 'generar el enlace de pago',
  });
}

/** POST /cotizaciones/:id/pagos/manual — pago ya recibido (genera su recibo). */
export function registrarPagoManual(
  cotizacionId: string,
  payload: PagoManualPayload,
): Promise<PagosCotizacionDto> {
  return apiRequest<PagosCotizacionDto>(`/cotizaciones/${enc(cotizacionId)}/pagos/manual`, {
    method: 'POST',
    body: payload,
    errorLabel: 'registrar el pago',
  });
}

/** POST /pagos/:id/verificar — consulta a Bold si el enlace se pagó. */
export function verificarPago(pagoId: string): Promise<PagosCotizacionDto> {
  return apiRequest<PagosCotizacionDto>(`/pagos/${enc(pagoId)}/verificar`, {
    method: 'POST',
    errorLabel: 'verificar el pago',
  });
}

/** POST /pagos/:id/anular — solo admin. */
export function anularPago(pagoId: string): Promise<PagosCotizacionDto> {
  return apiRequest<PagosCotizacionDto>(`/pagos/${enc(pagoId)}/anular`, {
    method: 'POST',
    errorLabel: 'anular el pago',
  });
}

/** POST /recibos/:id/enviar — email con el recibo en PDF. */
export function enviarRecibo(
  reciboId: string,
  payload: EnviarReciboPayload,
): Promise<PagosCotizacionDto> {
  return apiRequest<PagosCotizacionDto>(`/recibos/${enc(reciboId)}/enviar`, {
    method: 'POST',
    body: payload,
    errorLabel: 'enviar el recibo',
  });
}

/** GET /recibos/:id/pdf */
export function descargarReciboPdf(reciboId: string): Promise<ArchivoDescargado> {
  return descargarArchivo(`/recibos/${enc(reciboId)}/pdf`, 'recibo.pdf');
}

/** GET /webhooks/bold/eventos — notificaciones de Bold (solo admin, spec 17). */
export function getEventosBold(
  filtros: { pagoId?: string; page?: number } = {},
): Promise<PaginatedResponse<EventoBoldDto>> {
  const params = new URLSearchParams();
  if (filtros.pagoId) params.set('pagoId', filtros.pagoId);
  if (filtros.page) params.set('page', String(filtros.page));
  const qs = params.toString();
  return apiRequest<PaginatedResponse<EventoBoldDto>>(`/webhooks/bold/eventos${qs ? `?${qs}` : ''}`, {
    errorLabel: 'cargar las notificaciones de Bold',
  });
}
