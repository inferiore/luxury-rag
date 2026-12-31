import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import {
  filtrarPaises,
  formatTelefono,
  parseTelefono,
  soloDigitos,
  type Pais,
} from '../../lib/paises';

interface PhoneInputProps {
  /** Teléfono completo, ej. "+57 3001234567". */
  value: string;
  /** Recibe siempre el teléfono completo con indicativo. */
  onChange: (value: string) => void;
  label?: string;
  required?: boolean;
  className?: string;
}

/**
 * Teléfono con selector de país: bandera + indicativo fijo a la izquierda
 * (fuera del input, así no se puede borrar) y un input solo para el número.
 */
export function PhoneInput({
  value,
  onChange,
  label = 'Teléfono',
  required,
  className,
}: PhoneInputProps) {
  const inputId = useId();
  const listId = useId();
  const wrapperRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const numberRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);

  // El texto "+1 …" no distingue EE. UU. de Canadá: se recuerda el país
  // elegido mientras el indicativo del valor siga coincidiendo.
  const [elegido, setElegido] = useState<Pais | null>(null);
  const parsed = parseTelefono(value);
  const pais = elegido && elegido.codigo === parsed.pais.codigo ? elegido : parsed.pais;
  const numero = parsed.numero;

  const [open, setOpen] = useState(false);
  const [busqueda, setBusqueda] = useState('');
  const [active, setActive] = useState(0);
  const opciones = useMemo(() => filtrarPaises(busqueda), [busqueda]);

  useEffect(() => {
    if (!open) return;
    function onClickOutside(e: MouseEvent) {
      if (!wrapperRef.current?.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    listRef.current
      ?.querySelector<HTMLElement>(`[data-index="${active}"]`)
      ?.scrollIntoView({ block: 'nearest' });
  }, [active, open]);

  function abrir() {
    setBusqueda('');
    setActive(Math.max(filtrarPaises('').findIndex((p) => p.iso === pais.iso), 0));
    setOpen(true);
  }

  function elegir(p: Pais) {
    setElegido(p);
    onChange(formatTelefono(p, numero));
    setOpen(false);
    numberRef.current?.focus();
  }

  function onNumeroChange(raw: string) {
    // Si pegan un número internacional completo, se toma también su país.
    if (raw.trim().startsWith('+')) {
      const pegado = parseTelefono(raw);
      setElegido(pegado.pais);
      onChange(formatTelefono(pegado.pais, pegado.numero));
      return;
    }
    onChange(formatTelefono(pais, soloDigitos(raw)));
  }

  function onSearchKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive((i) => Math.min(i + 1, Math.max(opciones.length - 1, 0)));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((i) => Math.max(i - 1, 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (opciones[active]) elegir(opciones[active]);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      setOpen(false);
      buttonRef.current?.focus();
    } else if (e.key === 'Tab') {
      setOpen(false);
    }
  }

  return (
    <div className={`field-label${className ? ` ${className}` : ''}`}>
      <label htmlFor={inputId}>
        {label}
        {required && ' *'}
      </label>
      <div className="phone-input" ref={wrapperRef}>
        <button
          ref={buttonRef}
          type="button"
          className="phone-country"
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-label={`País del teléfono: ${pais.nombre} (+${pais.codigo}). Cambiar país`}
          title={pais.nombre}
          onClick={() => (open ? setOpen(false) : abrir())}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown' && !open) {
              e.preventDefault();
              abrir();
            }
          }}
        >
          <span className="phone-flag" aria-hidden="true">
            {pais.bandera}
          </span>
          <span className="phone-code">+{pais.codigo}</span>
          <span className="phone-caret" aria-hidden="true">
            ▾
          </span>
        </button>
        <input
          ref={numberRef}
          id={inputId}
          type="tel"
          inputMode="numeric"
          autoComplete="tel-national"
          required={required}
          minLength={4}
          placeholder="Número"
          aria-describedby={`${inputId}-prefijo`}
          value={numero}
          onChange={(e) => onNumeroChange(e.target.value)}
        />
        <span id={`${inputId}-prefijo`} className="visually-hidden">
          Indicativo +{pais.codigo} ({pais.nombre}) incluido automáticamente
        </span>

        {open && (
          <div className="phone-menu">
            <input
              type="text"
              role="combobox"
              aria-label="Buscar país o indicativo"
              aria-expanded="true"
              aria-controls={listId}
              aria-autocomplete="list"
              aria-activedescendant={opciones[active] ? `${listId}-${opciones[active].iso}` : undefined}
              placeholder="Buscar país o indicativo"
              autoFocus
              value={busqueda}
              onChange={(e) => {
                setBusqueda(e.target.value);
                setActive(0);
              }}
              onKeyDown={onSearchKeyDown}
            />
            <ul id={listId} role="listbox" ref={listRef} aria-label="Países">
              {opciones.length === 0 && <li className="search-select-hint">Sin resultados.</li>}
              {opciones.map((p, index) => (
                <li
                  key={p.iso}
                  id={`${listId}-${p.iso}`}
                  data-index={index}
                  role="option"
                  aria-selected={p.iso === pais.iso}
                  className={index === active ? 'active' : undefined}
                  onMouseEnter={() => setActive(index)}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    elegir(p);
                  }}
                >
                  <span className="phone-flag" aria-hidden="true">
                    {p.bandera}
                  </span>
                  <span className="phone-option-name">{p.nombre}</span>
                  <small>+{p.codigo}</small>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}
