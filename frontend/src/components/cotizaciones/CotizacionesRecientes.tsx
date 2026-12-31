import { useMutation, useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { getCotizacion, listCotizaciones } from '../../api/cotizaciones';
import { ApiError } from '../../api/types';
import { formatMoney, formatNumero } from '../../lib/cotizacion';
import { descargarYGuardarPdf } from '../../lib/descargas';
import { indicadorPago } from '../../lib/pagos';
import { useCotizacionStore } from '../../store/cotizacionStore';

export function CotizacionesRecientes({ onOpen }: { onOpen?: () => void }) {
  const cargar = useCotizacionStore((s) => s.cargar);
  const [text, setText] = useState('');
  const [term, setTerm] = useState('');

  useEffect(() => {
    const t = setTimeout(() => setTerm(text.trim()), 300);
    return () => clearTimeout(t);
  }, [text]);

  const query = useQuery({
    queryKey: ['cotizaciones', term],
    queryFn: () => listCotizaciones(term),
  });
  const abrir = useMutation({
    mutationFn: getCotizacion,
    onSuccess: (c) => {
      cargar(c);
      onOpen?.();
    },
  });

  const pdf = useMutation({ mutationFn: descargarYGuardarPdf });

  return (
    <section className="panel">
      <h2>Cotizaciones guardadas</h2>
      <div className="field-row">
        <input
          type="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Buscar por número o nombre del cliente"
        />
      </div>

      {query.isError && (
        <p className="status status-error" role="alert">
          {query.error instanceof ApiError ? query.error.message : 'Error al listar.'}
        </p>
      )}
      {pdf.isError && (
        <p className="status status-error" role="alert">
          {pdf.error instanceof ApiError ? pdf.error.message : 'No se pudo descargar el PDF.'}
        </p>
      )}
      {abrir.isError && (
        <p className="status status-error" role="alert">
          {abrir.error instanceof ApiError ? abrir.error.message : 'No se pudo abrir.'}
        </p>
      )}

      <div className="table-scroll">
      <table className="data-table recientes-table">
        <thead>
          <tr>
            <th>N.º</th>
            <th>Cliente</th>
            <th>Tipo</th>
            <th>Emisión</th>
            <th className="col-money">Total</th>
            <th>Estado</th>
            <th>Pago</th>
            <th aria-label="PDF" />
          </tr>
        </thead>
        <tbody>
          {query.isLoading && (
            <tr>
              <td colSpan={8} className="empty-row">
                Cargando…
              </td>
            </tr>
          )}
          {query.isSuccess && !query.data.length && (
            <tr>
              <td colSpan={8} className="empty-row">
                No hay cotizaciones.
              </td>
            </tr>
          )}
          {query.data?.map((c) => (
            <tr
              key={c.id}
              className="document-row"
              tabIndex={0}
              onClick={() => abrir.mutate(c.id)}
              onKeyDown={(e) => e.key === 'Enter' && abrir.mutate(c.id)}
            >
              <td>{formatNumero(c.numero)}</td>
              <td>{c.cliente?.nombresApellidos ?? '—'}</td>
              <td>{c.tipo === 'itinerario' ? 'Itinerario' : 'Cotización'}</td>
              <td>{c.fechaEmision}</td>
              <td className="col-money">{formatMoney(c.total, c.moneda)}</td>
              <td>
                <span
                  className={`badge ${c.estado === 'enviada' ? 'badge-success' : 'badge-info'}`}
                >
                  {c.estado}
                </span>
              </td>
              <td>
                {(() => {
                  const ind = indicadorPago(c);
                  return ind ? (
                    <span className={`badge badge-pago ${ind.clase}`}>{ind.texto}</span>
                  ) : (
                    <span className="pago-meta">—</span>
                  );
                })()}
              </td>
              <td>
                <button
                  type="button"
                  className="icon-button"
                  disabled={pdf.isPending && pdf.variables === c.id}
                  title={`Descargar PDF N.º ${formatNumero(c.numero)}`}
                  aria-label={`Descargar PDF N.º ${formatNumero(c.numero)}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    pdf.mutate(c.id);
                  }}
                  onKeyDown={(e) => e.stopPropagation()}
                >
                  {pdf.isPending && pdf.variables === c.id ? '…' : 'PDF'}
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      </div>
    </section>
  );
}
