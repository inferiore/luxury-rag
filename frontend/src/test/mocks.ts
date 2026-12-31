import { vi } from 'vitest';

/** Respuesta mínima de fetch. */
export function jsonResponse(body: unknown, status = 200): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: () => Promise.resolve(body),
  } as Response;
}

export function installFetch() {
  const fetchMock = vi.fn<typeof fetch>();
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

/** [url, init] de la llamada n de fetch. */
export function fetchCall(fetchMock: ReturnType<typeof installFetch>, n = 0) {
  const [url, init] = fetchMock.mock.calls[n] as [string, RequestInit | undefined];
  return { url, init: init ?? {} };
}
