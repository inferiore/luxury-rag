import type { ReactNode } from 'react';
import { moverItem } from '../../lib/tours';

interface ListaEditableProps {
  label: string;
  items: string[];
  onChange: (items: string[]) => void;
  placeholder?: string;
  addLabel?: string;
  /** Contenido extra por ítem (p. ej. vista previa de una imagen). */
  renderExtra?: (item: string, index: number) => ReactNode;
  inputType?: 'text' | 'url';
}

/** Lista de textos con agregar, quitar y reordenar (↑ ↓). */
export function ListaEditable({
  label,
  items,
  onChange,
  placeholder,
  addLabel = 'Agregar',
  renderExtra,
  inputType = 'text',
}: ListaEditableProps) {
  const set = (index: number, value: string) =>
    onChange(items.map((item, i) => (i === index ? value : item)));

  return (
    <div className="lista-editable" role="group" aria-label={label}>
      <span className="lista-editable-label">{label}</span>
      {items.length === 0 && <p className="lista-vacia">Sin ítems.</p>}
      <ol>
        {items.map((item, index) => (
          // El índice es la identidad: los ítems pueden repetirse y no tienen id.
          <li key={index}>
            <div className="lista-item">
              <input
                type={inputType}
                value={item}
                placeholder={placeholder}
                aria-label={`${label} ${index + 1}`}
                onChange={(e) => set(index, e.target.value)}
              />
              <div className="lista-item-acciones">
                <button
                  type="button"
                  className="icon-button"
                  title="Subir"
                  aria-label={`Subir ${label} ${index + 1}`}
                  disabled={index === 0}
                  onClick={() => onChange(moverItem(items, index, -1))}
                >
                  ↑
                </button>
                <button
                  type="button"
                  className="icon-button"
                  title="Bajar"
                  aria-label={`Bajar ${label} ${index + 1}`}
                  disabled={index === items.length - 1}
                  onClick={() => onChange(moverItem(items, index, 1))}
                >
                  ↓
                </button>
                <button
                  type="button"
                  className="icon-button danger"
                  title="Quitar"
                  aria-label={`Quitar ${label} ${index + 1}`}
                  onClick={() => onChange(items.filter((_, i) => i !== index))}
                >
                  ✕
                </button>
              </div>
            </div>
            {renderExtra?.(item, index)}
          </li>
        ))}
      </ol>
      <button type="button" className="secondary lista-agregar" onClick={() => onChange([...items, ''])}>
        + {addLabel}
      </button>
    </div>
  );
}
