// Key del cliente "cotizaciones-admin" (scope 'quotes', spec 12). A diferencia
// de VITE_API_KEY, NUNCA va en el bundle: el usuario la ingresa en la UI y
// queda solo en el localStorage de su navegador.
export const QUOTES_KEY_STORAGE = 'lh-quotes-key';

export function getQuotesKey(): string {
  try {
    return localStorage.getItem(QUOTES_KEY_STORAGE) ?? '';
  } catch {
    return '';
  }
}

export function setQuotesKey(key: string): void {
  localStorage.setItem(QUOTES_KEY_STORAGE, key.trim());
}

export function clearQuotesKey(): void {
  localStorage.removeItem(QUOTES_KEY_STORAGE);
}

export function quotesAuthHeaders(): Record<string, string> {
  return { Authorization: `Bearer ${getQuotesKey()}` };
}
