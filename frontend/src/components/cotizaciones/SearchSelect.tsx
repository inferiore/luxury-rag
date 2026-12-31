import { useQuery } from '@tanstack/react-query';
import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { ApiError } from '../../api/types';

interface SearchSelectProps<T> {
  label: string;
  placeholder: string;
  queryKey: string;
  fetcher: (term: string) => Promise<T[]>;
  getKey: (item: T) => string;
  renderOption: (item: T) => ReactNode;
  onSelect: (item: T) => void;
  /** Texto que queda en el input tras elegir; '' lo limpia (para agregar varios). */
  selectedLabel?: (item: T) => string;
  emptyMessage?: string;
  footer?: ReactNode;
  autoFocus?: boolean;
}

const DEBOUNCE_MS = 250;

/**
 * Lista desplegable con búsqueda en el servidor: escribe, espera 250 ms y
 * consulta. Navegable con ↑ ↓ Enter Esc.
 */
export function SearchSelect<T>({
  label,
  placeholder,
  queryKey,
  fetcher,
  getKey,
  renderOption,
  onSelect,
  selectedLabel,
  emptyMessage = 'Sin resultados.',
  footer,
  autoFocus,
}: SearchSelectProps<T>) {
  const listId = useId();
  const [text, setText] = useState('');
  const [term, setTerm] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const wrapperRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const t = setTimeout(() => setTerm(text.trim()), DEBOUNCE_MS);
    return () => clearTimeout(t);
  }, [text]);

  useEffect(() => {
    function onClickOutside(e: MouseEvent) {
      if (!wrapperRef.current?.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, []);

  const query = useQuery({
    queryKey: [queryKey, term],
    queryFn: () => fetcher(term),
    enabled: open,
    staleTime: 30_000,
  });
  const items = query.data ?? [];

  function choose(item: T) {
    onSelect(item);
    setText(selectedLabel ? selectedLabel(item) : '');
    setOpen(false);
  }

  function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setOpen(true);
      setActive((i) => Math.min(i + 1, Math.max(items.length - 1, 0)));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((i) => Math.max(i - 1, 0));
    } else if (e.key === 'Enter') {
      if (open && items[active]) {
        e.preventDefault();
        choose(items[active]);
      }
    } else if (e.key === 'Escape') {
      setOpen(false);
    }
  }

  return (
    <div className="search-select" ref={wrapperRef}>
      <label className="field-label">
        {label}
        <input
          type="text"
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
          value={text}
          placeholder={placeholder}
          autoFocus={autoFocus}
          onChange={(e) => {
            setText(e.target.value);
            setActive(0);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKeyDown}
        />
      </label>

      {open && (
        <div className="search-select-menu">
          <ul id={listId} role="listbox">
            {query.isFetching && !items.length && (
              <li className="search-select-hint">Buscando…</li>
            )}
            {query.isError && (
              <li className="search-select-hint error">
                {query.error instanceof ApiError
                  ? query.error.message
                  : 'Error al buscar.'}
              </li>
            )}
            {query.isSuccess && !items.length && (
              <li className="search-select-hint">{emptyMessage}</li>
            )}
            {items.map((item, index) => (
              <li
                key={getKey(item)}
                role="option"
                aria-selected={index === active}
                className={index === active ? 'active' : undefined}
                onMouseEnter={() => setActive(index)}
                onMouseDown={(e) => {
                  e.preventDefault();
                  choose(item);
                }}
              >
                {renderOption(item)}
              </li>
            ))}
          </ul>
          {footer && <div className="search-select-footer">{footer}</div>}
        </div>
      )}
    </div>
  );
}
