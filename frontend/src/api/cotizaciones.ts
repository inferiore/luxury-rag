import type {
  CotizacionDto,
  EnviarCotizacionPayload,
  UpsertCotizacionPayload,
} from './cotizaciones-types';
import { API_BASE_URL, CREDENTIALS } from './config';
import { apiRequest, backendMessage, NETWORK_ERROR_MESSAGE, withSearch } from './http';
import { ApiError } from './types';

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

export interface ArchivoDescargado {
  blob: Blob;
  filename: string;
}

/**
 * Nombre de archivo de un Content-Disposition (`filename="x.pdf"` o
 * `filename*=UTF-8''x.pdf`); `fallback` si no viene o es inválido.
 */
export function filenameFromDisposition(header: string | null, fallback: string): string {
  if (!header) return fallback;
  const extendido = /filename\*\s*=\s*(?:UTF-8'')?([^;]+)/i.exec(header);
  if (extendido) {
    try {
      return decodeURIComponent(extendido[1].trim().replace(/^"|"$/g, ''));
    } catch {
      // codificación inválida: se intenta con filename=
    }
  }
  const simple = /filename\s*=\s*"?([^";]+)"?/i.exec(header);
  return simple?.[1].trim() || fallback;
}

/**
 * Descarga binaria (PDF, .ics) con la cookie de sesión. Errores como ApiError
 * (401 → login). `fallback` es el nombre si no viene Content-Disposition.
 */
export async function descargarArchivo(
  path: string,
  fallback: string,
  etiqueta = 'el PDF',
): Promise<ArchivoDescargado> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, { credentials: CREDENTIALS });
  } catch {
    throw new ApiError(NETWORK_ERROR_MESSAGE, null, false);
  }
  if (!response.ok) {
    let parsed: unknown = null;
    try {
      parsed = await response.json();
    } catch {
      // sin JSON: mensaje genérico
    }
    throw new ApiError(
      backendMessage(parsed, `Error ${response.status} al descargar ${etiqueta}.`),
      response.status,
      true,
    );
  }
  return {
    blob: await response.blob(),
    filename: filenameFromDisposition(response.headers.get('Content-Disposition'), fallback),
  };
}

/**
 * GET /cotizaciones/:id/pdf — el backend lo guarda en disco y lo reutiliza si
 * la cotización no cambió (spec 12).
 */
export function descargarCotizacionPdf(id: string): Promise<ArchivoDescargado> {
  return descargarArchivo(`/cotizaciones/${encodeURIComponent(id)}/pdf`, 'cotizacion.pdf');
}

/**
 * GET /cotizaciones/:id/calendario.ics — recordatorios del itinerario para
 * Google Calendar, Outlook o Apple (spec 16).
 */
export function descargarCalendarioIcs(id: string): Promise<ArchivoDescargado> {
  return descargarArchivo(
    `/cotizaciones/${encodeURIComponent(id)}/calendario.ics`,
    'itinerario.ics',
    'el calendario',
  );
}
