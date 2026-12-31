import { API_BASE_URL, CREDENTIALS } from './config';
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

export interface ApiRequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  errorLabel: string;
}

/**
 * fetch JSON con la cookie de sesión (spec 13). Respuestas 204 devuelven
 * undefined. Un 401 llega como ApiError(status 401): React Query lo
 * intercepta globalmente y devuelve al login (ver main.tsx).
 */
export async function apiRequest<T>(
  path: string,
  { method = 'GET', body, errorLabel }: ApiRequestOptions,
): Promise<T> {
  const headers: Record<string, string> = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers,
      credentials: CREDENTIALS,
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

  if (response.status === 204) return undefined as T;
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
