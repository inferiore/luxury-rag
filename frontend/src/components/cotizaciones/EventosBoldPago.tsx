import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { getEventosBold } from '../../api/pagos';
import { ApiError } from '../../api/types';
import { badgeResultadoBold, ETIQUETA_RESULTADO_BOLD } from '../../lib/pagos';

function fechaHora(iso: string): string {
  return new Date(iso).toLocaleString('es-CO', { dateStyle: 'medium', timeStyle: 'short' });
}

/** Spec 17: notificaciones del webhook de Bold de un pago (solo admin). Se cargan al abrir. */
export function EventosBoldPago({ pagoId }: { pagoId: string }) {
  const [abierto, setAbierto] = useState(false);
  const query = useQuery({
    queryKey: ['eventos-bold', pagoId],
    queryFn: () => getEventosBold({ pagoId }),
    enabled: abierto,
  });

  return (
    <details className="pago-eventos" onToggle={(e) => setAbierto((e.target as HTMLDetailsElement).open)}>
      <summary>Notificaciones de Bold</summary>
      {query.isLoading && <p className="pago-meta">Cargando…</p>}
      {query.error && (
        <p className="status status-error">
          {query.error instanceof ApiError ? query.error.message : 'No se pudieron cargar las notificaciones.'}
        </p>
      )}
      {query.data && !query.data.items.length && <p className="pago-meta">Bold aún no ha notificado este pago.</p>}
      {query.data && query.data.items.length > 0 && (
        <ul className="pago-eventos-lista">
          {query.data.items.map((ev) => (
            <li key={ev.id}>
              <span className={`badge ${badgeResultadoBold(ev)}`}>
                {ev.firmaValida ? ETIQUETA_RESULTADO_BOLD[ev.resultado] : 'Firma inválida'}
              </span>{' '}
              <strong>{ev.tipo ?? 'Sin tipo'}</strong> · {fechaHora(ev.recibidoAt)}
              {ev.detalle && <div className="pago-meta">{ev.detalle}</div>}
            </li>
          ))}
        </ul>
      )}
    </details>
  );
}
