import {
  atajoActual,
  cobroOperadorEfectivo,
  cobroSegunAtajo,
  formatMoney,
  gananciaLinea,
  netoTotalLinea,
  saldoOperadorLinea,
  type AtajoCobro,
  type LineaDraft,
} from '../../lib/cotizacion';
import { textoSaldo } from '../../lib/proveedores';
import { useCotizacionStore } from '../../store/cotizacionStore';
import { OperadorSelect } from '../proveedores/OperadorSelect';

const ATAJOS: { atajo: AtajoCobro; texto: string; ayuda: string }[] = [
  { atajo: 'A', texto: 'Cobra el neto', ayuda: 'A: el operador cobra el neto en destino' },
  { atajo: 'B', texto: 'Cobra todo', ayuda: 'B: el operador cobra el total de la línea' },
  { atajo: 'C', texto: 'Agencia cobró todo', ayuda: 'C: la agencia cobró todo; el operador no cobra' },
];

/** Monto en un input numérico: '' = null. */
const montoONull = (texto: string): number | null => {
  if (!texto.trim()) return null;
  const n = Number(texto);
  return Number.isFinite(n) && n >= 0 ? n : null;
};

/**
 * Operador, neto, cobro del operador (atajos A/B/C) y ganancia de una línea
 * (spec 19). Internos: nunca salen en el PDF, el recibo, el email ni el .ics.
 */
export function LineaOperador({ linea, index }: { linea: LineaDraft; index: number }) {
  const actualizar = useCotizacionStore((s) => s.actualizarLinea);
  const n = index + 1;
  const ganancia = gananciaLinea(linea);
  const neto = netoTotalLinea(linea);
  const activo = atajoActual(linea);
  const saldo = saldoOperadorLinea(linea);

  return (
    <div className="linea-operador">
      <label className="field-label">
        Operador
        <OperadorSelect
          ariaLabel={`Operador de la línea ${n}`}
          value={linea.proveedorId}
          onChange={(proveedorId) => actualizar(linea.key, { proveedorId })}
        />
      </label>
      <label className="field-label">
        Neto unit.
        <input
          type="number"
          min={0}
          step={1000}
          placeholder="Sin neto"
          aria-label={`Neto unitario de la línea ${n}`}
          value={linea.netoUnitario ?? ''}
          onChange={(e) => actualizar(linea.key, { netoUnitario: montoONull(e.target.value) })}
        />
      </label>
      <div className="field-label linea-cobro">
        <span>Cobro del operador</span>
        <input
          type="number"
          min={0}
          step={1000}
          aria-label={`Cobro del operador en la línea ${n}`}
          value={cobroOperadorEfectivo(linea)}
          onChange={(e) =>
            actualizar(linea.key, { cobroOperador: montoONull(e.target.value) ?? 0 })
          }
        />
        <div className="linea-atajos" role="group" aria-label={`Atajos de cobro de la línea ${n}`}>
          {ATAJOS.map(({ atajo, texto, ayuda }) => (
            <button
              key={atajo}
              type="button"
              className={`chip${activo === atajo ? ' chip-activo' : ''}`}
              title={ayuda}
              aria-pressed={activo === atajo}
              onClick={() =>
                actualizar(linea.key, {
                  // A vuelve al valor por defecto (null = el neto, aunque cambie).
                  cobroOperador: atajo === 'A' ? null : cobroSegunAtajo(atajo, linea),
                })
              }
            >
              {atajo} · {texto}
            </button>
          ))}
        </div>
      </div>
      <div className="linea-resultados">
        <span>
          Ganancia{' '}
          <strong className={ganancia !== null && ganancia < 0 ? 'texto-negativo' : undefined}>
            {ganancia === null ? 'sin neto' : formatMoney(ganancia)}
          </strong>
        </span>
        {linea.proveedorId && (
          <span className="linea-saldo-operador">
            Con el operador:{' '}
            {linea.cancelado
              ? 'no cuenta (cancelado)'
              : neto === null && !saldo
                ? 'sin neto'
                : textoSaldo(saldo)}
          </span>
        )}
        <label className="checkbox-label">
          <input
            type="checkbox"
            checked={linea.cancelado}
            onChange={(e) => actualizar(linea.key, { cancelado: e.target.checked })}
          />
          Cancelado (no se realizó)
        </label>
      </div>
    </div>
  );
}
