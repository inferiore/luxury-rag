import type {
  CotizacionDto,
  EnviarCotizacionPayload,
  UpsertCotizacionPayload,
} from './cotizaciones-types';
import { apiRequest, withSearch } from './http';

/** GET /cotizaciones?search= — últimas 50 (número o nombre del cliente). */
export function listCotizaciones(search: string): Promise<CotizacionDto[]> {
  return apiRequest<CotizacionDto[]>(withSearch('/cotizaciones', { search }), {
    errorLabel: 'listar las cotizaciones',
  });
}

/** GET /cotizaciones/:id — con cliente e items. */
export function getCotizacion(id: string): Promise<CotizacionDto> {
  return apiRequest<CotizacionDto>(`/cotizaciones/${encodeURIComponent(id)}`, {
    errorLabel: 'cargar la cotización',
  });
}

/** POST /cotizaciones o PUT /cotizaciones/:id según exista `id`. */
export function saveCotizacion(
  id: string | null,
  payload: UpsertCotizacionPayload,
): Promise<CotizacionDto> {
  return id
    ? apiRequest<CotizacionDto>(`/cotizaciones/${encodeURIComponent(id)}`, {
        method: 'PUT',
        body: payload,
        errorLabel: 'guardar la cotización',
      })
    : apiRequest<CotizacionDto>('/cotizaciones', {
        method: 'POST',
        body: payload,
        errorLabel: 'guardar la cotización',
      });
}

/** POST /cotizaciones/:id/enviar */
export function enviarCotizacion(
  id: string,
  payload: EnviarCotizacionPayload,
): Promise<CotizacionDto> {
  return apiRequest<CotizacionDto>(
    `/cotizaciones/${encodeURIComponent(id)}/enviar`,
    { method: 'POST', body: payload, errorLabel: 'enviar la cotización' },
  );
}
