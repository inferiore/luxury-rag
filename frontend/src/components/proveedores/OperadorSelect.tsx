import { opcionesOperador } from '../../lib/proveedores';
import { useOperadores } from './useOperadores';

interface OperadorSelectProps {
  value: string | null;
  onChange: (value: string | null) => void;
  ariaLabel?: string;
  className?: string;
  disabled?: boolean;
}

/** Select de operador: activos por nombre (y el actual aunque esté inactivo). */
export function OperadorSelect({
  value,
  onChange,
  ariaLabel,
  className,
  disabled,
}: OperadorSelectProps) {
  const operadores = useOperadores();
  const opciones = opcionesOperador(operadores.data ?? [], value);
  const desconocido = value && operadores.isSuccess && !opciones.some((p) => p.id === value);
  return (
    <select
      className={className}
      aria-label={ariaLabel}
      disabled={disabled}
      value={value ?? ''}
      onChange={(e) => onChange(e.target.value || null)}
    >
      <option value="">{operadores.isPending ? 'Cargando operadores…' : 'Sin operador'}</option>
      {opciones.map((p) => (
        <option key={p.id} value={p.id}>
          {p.activo ? p.nombre : `${p.nombre} (inactivo)`}
        </option>
      ))}
      {desconocido && <option value={value}>Operador desconocido</option>}
    </select>
  );
}
