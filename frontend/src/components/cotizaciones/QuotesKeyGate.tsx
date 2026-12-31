import { useState, type FormEvent, type ReactNode } from 'react';
import { searchProductos } from '../../api/productos';
import { clearQuotesKey, getQuotesKey, setQuotesKey } from '../../api/quotes-key';
import { ApiError } from '../../api/types';

/**
 * Pide la API key de "cotizaciones-admin" antes de mostrar el módulo. Se
 * valida con una búsqueda de productos (barata) y se guarda en localStorage.
 */
export function QuotesKeyGate({ children }: { children: ReactNode }) {
  const [hasKey, setHasKey] = useState(() => Boolean(getQuotesKey()));
  const [input, setInput] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setChecking(true);
    setError(null);
    setQuotesKey(input);
    try {
      await searchProductos('');
      setHasKey(true);
      setInput('');
    } catch (err) {
      clearQuotesKey();
      if (err instanceof ApiError && err.status === 403) {
        setError('Esta key es válida pero no tiene permiso de cotizaciones.');
      } else if (err instanceof ApiError && err.status === 401) {
        setError('Key inválida.');
      } else {
        setError(err instanceof ApiError ? err.message : 'No se pudo validar la key.');
      }
    } finally {
      setChecking(false);
    }
  }

  if (!hasKey) {
    return (
      <section className="panel">
        <h2>Acceso a cotizaciones</h2>
        <p className="panel-hint">
          Ingresa la API key del cliente <code>cotizaciones-admin</code>. Se guarda solo en
          este navegador.
        </p>
        <form className="field-row" onSubmit={submit}>
          <input
            type="password"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="API key"
            autoComplete="off"
          />
          <button type="submit" disabled={!input.trim() || checking}>
            {checking ? 'Validando…' : 'Entrar'}
          </button>
        </form>
        {error && (
          <p className="status status-error" role="alert">
            {error}
          </p>
        )}
      </section>
    );
  }

  return (
    <>
      {children}
      <p className="key-footer">
        <button
          type="button"
          className="link-button"
          onClick={() => {
            clearQuotesKey();
            setHasKey(false);
          }}
        >
          Cerrar sesión de cotizaciones
        </button>
      </p>
    </>
  );
}
