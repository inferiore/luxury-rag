import { vi } from 'vitest';

/** localStorage en memoria para el entorno node de Vitest. */
export function installMemoryStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  const storage = {
    getItem: vi.fn((k: string) => data.get(k) ?? null),
    setItem: vi.fn((k: string, v: string) => void data.set(k, String(v))),
    removeItem: vi.fn((k: string) => void data.delete(k)),
    clear: vi.fn(() => data.clear()),
  };
  vi.stubGlobal('localStorage', storage);
  return storage;
}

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
