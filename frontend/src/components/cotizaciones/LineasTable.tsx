import { Fragment } from 'react';
import { formatMoney, lineaSubtotal, parseAmount } from '../../lib/cotizacion';
import { useCotizacionStore } from '../../store/cotizacionStore';
import { LineaOperador } from './LineaOperador';

export function LineasTable() {
  const lineas = useCotizacionStore((s) => s.draft.lineas);
  const actualizar = useCotizacionStore((s) => s.actualizarLinea);
  const eliminar = useCotizacionStore((s) => s.eliminarLinea);
  const mover = useCotizacionStore((s) => s.moverLinea);

  if (!lineas.length) {
    return (
      <p className="empty-lines">
        Busca un producto arriba para agregarlo. Puedes agregar varios.
      </p>
    );
  }

  return (
    <div className="table-scroll">
      <table className="data-table lineas-table">
        <thead>
          <tr>
            <th className="col-fecha">Fecha y horario</th>
            <th>Servicio</th>
            <th className="col-num">Cant.</th>
            <th className="col-money">Precio unit.</th>
            <th className="col-money">Subtotal</th>
            <th className="col-actions" aria-label="Acciones" />
          </tr>
        </thead>
        <tbody>
          {lineas.map((l, index) => {
            const opciones = l.producto?.metadata?.price_options ?? [];
            return (
              <Fragment key={l.key}>
              <tr className={l.cancelado ? 'linea-cancelada' : undefined}>
                <td>
                  <input
                    type="date"
                    aria-label={`Fecha de la línea ${index + 1}`}
                    value={l.fechaServicio}
                    onChange={(e) => actualizar(l.key, { fechaServicio: e.target.value })}
                  />
                  {/* Horario copiado del tour y editable (spec 16) */}
                  <div className="linea-horario" title="Horario (opcional)">
                    <input
                      type="time"
                      aria-label={`Hora de inicio de la línea ${index + 1}`}
                      value={l.horaInicio}
                      onChange={(e) => actualizar(l.key, { horaInicio: e.target.value })}
                    />
                    <span aria-hidden="true">–</span>
                    <input
                      type="time"
                      aria-label={`Hora de fin de la línea ${index + 1}`}
                      value={l.horaFin}
                      onChange={(e) => actualizar(l.key, { horaFin: e.target.value })}
                    />
                  </div>
                </td>
                <td>
                  <input
                    type="text"
                    className="linea-nombre"
                    aria-label={`Servicio de la línea ${index + 1}`}
                    value={l.nombre}
                    onChange={(e) => actualizar(l.key, { nombre: e.target.value })}
                  />
                  {l.producto && (
                    <div className="linea-meta">
                      {l.producto.destino}
                      {l.producto.lugarEmbarque && ` · ${l.producto.lugarEmbarque}`}
                      {l.precioUnitario !== l.producto.precioPublico && (
                        <>
                          {' · '}
                          <button
                            type="button"
                            className="link-button"
                            onClick={() =>
                              actualizar(l.key, { precioUnitario: l.producto!.precioPublico })
                            }
                          >
                            Precio público {formatMoney(l.producto.precioPublico)}
                          </button>
                        </>
                      )}
                    </div>
                  )}
                  {opciones.length > 0 && (
                    <select
                      className="linea-opcion"
                      aria-label={`Opción de precio de la línea ${index + 1}`}
                      value=""
                      onChange={(e) => {
                        const opcion = opciones[Number(e.target.value)];
                        if (opcion) actualizar(l.key, { precioUnitario: opcion.price_cop });
                      }}
                    >
                      <option value="">Opciones de precio…</option>
                      {opciones.map((o, i) => (
                        <option key={o.label_es} value={i}>
                          {o.label_es} — {formatMoney(o.price_cop)}
                        </option>
                      ))}
                    </select>
                  )}
                  <textarea
                    className="linea-descripcion"
                    rows={1}
                    placeholder="Nota para el cliente (opcional)"
                    aria-label={`Nota de la línea ${index + 1}`}
                    value={l.descripcion}
                    onChange={(e) => actualizar(l.key, { descripcion: e.target.value })}
                  />
                </td>
                <td>
                  <input
                    type="number"
                    min={1}
                    step={1}
                    aria-label={`Cantidad de la línea ${index + 1}`}
                    value={l.cantidad}
                    onChange={(e) =>
                      actualizar(l.key, { cantidad: Math.floor(parseAmount(e.target.value)) })
                    }
                  />
                </td>
                <td>
                  <input
                    type="number"
                    min={0}
                    step={1000}
                    aria-label={`Precio de la línea ${index + 1}`}
                    value={l.precioUnitario}
                    onChange={(e) =>
                      actualizar(l.key, { precioUnitario: parseAmount(e.target.value) })
                    }
                  />
                </td>
                <td className="col-money">{formatMoney(lineaSubtotal(l))}</td>
                <td className="col-actions">
                  <button
                    type="button"
                    className="icon-button"
                    title="Subir"
                    disabled={index === 0}
                    onClick={() => mover(l.key, -1)}
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    className="icon-button"
                    title="Bajar"
                    disabled={index === lineas.length - 1}
                    onClick={() => mover(l.key, 1)}
                  >
                    ↓
                  </button>
                  <button
                    type="button"
                    className="icon-button danger"
                    title="Quitar"
                    onClick={() => eliminar(l.key)}
                  >
                    ✕
                  </button>
                </td>
              </tr>
              {/* Spec 19: datos internos del operador (no salen en el PDF) */}
              <tr className="linea-operador-row">
                <td colSpan={6}>
                  <LineaOperador linea={l} index={index} />
                </td>
              </tr>
              </Fragment>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
