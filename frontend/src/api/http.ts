import { API_BASE_URL } from './config';
import { quotesAuthHeaders } from './quotes-key';
import { ApiError } from './types';

export const NETWORK_ERROR_MESSAGE =
  'No se pudo conectar con el servidor. Verifica que el backend esté corriendo.';

/**
 * Extrae el mensaje de error del backend. El ValidationPipe de Nest devuelve
 * `message` como arreglo; el resto de errores, como string.
 */
export function backendMessage(body: unknown, fallback: string): string {
  const message = (body as { message?: unknown } | null)?.message;
  if (Array.isArray(message) && message.length) return message.join('. ');
  if (typeof message === 'string' && message) return message;
  return fallback;
}

export interface QuotesRequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH';
  body?: unknown;
  errorLabel: string;
}

/** fetch JSON contra las rutas de spec 12 con la key de cotizaciones. */
export async function quotesRequest<T>(
  path: string,
  { method = 'GET', body, errorLabel }: QuotesRequestOptions,
): Promise<T> {
  const headers: Record<string, string> = { ...quotesAuthHeaders() };
  if (body !== undefined) headers['Content-Type'] = 'application/json';

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(NETWORK_ERROR_MESSAGE, null, false);
  }

  if (!response.ok) {
    let parsed: unknown = null;
    try {
      parsed = await response.json();
    } catch {
      // sin JSON: se usa el mensaje genérico
    }
    throw new ApiError(
      backendMessage(parsed, `Error ${response.status} al ${errorLabel}.`),
      response.status,
      true,
    );
  }

  return (await response.json()) as T;
}

export function withSearch(path: string, params: Record<string, string | undefined>): string {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value?.trim()) query.set(key, value.trim());
  }
  const qs = query.toString();
  return qs ? `${path}?${qs}` : path;
}
