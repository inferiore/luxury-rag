import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import {
  getResumenProveedores,
  listProveedores,
  type ProveedorDto,
} from '../../api/proveedores';
import { ApiError } from '../../api/types';
import { formatMoney } from '../../lib/cotizacion';
import { claseSaldo, textoSaldo } from '../../lib/proveedores';
import { ProveedorDetalle } from './ProveedorDetalle';
import { ProveedorForm } from './ProveedorForm';

const DEBOUNCE_MS = 300;
const PAGE_SIZE = 20;

type Panel =
  | { tipo: 'nuevo' }
  | { tipo: 'editar'; proveedor: ProveedorDto }
  | { tipo: 'detalle'; proveedor: ProveedorDto }
  | null;

/** Pestaña Proveedores (spec 19, solo admin): saldos, datos y estado de cuenta. */
export function ProveedoresView() {
  const [search, setSearch] = useState('');
  const [term, setTerm] = useState('');
  const [estado, setEstado] = useState<'' | 'true' | 'false'>('true');
  const [page, setPage] = useState(1);
  const [panel, setPanel] = useState<Panel>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const panelRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const t = setTimeout(() => setTerm(search.trim()), DEBOUNCE_MS);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => {
    if (panel) panelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [panel]);

  const filters = {
    search: term,
    activo: estado === '' ? undefined : estado === 'true',
    page,
    limit: PAGE_SIZE,
  };
  const listado = useQuery({
    queryKey: ['proveedores', 'listado', filters],
    queryFn: () => listProveedores(filters),
    placeholderData: keepPreviousData,
  });
  const resumen = useQuery({
    queryKey: ['proveedores', 'resumen'],
    queryFn: getResumenProveedores,
  });
  const saldos = new Map((resumen.data?.proveedores ?? []).map((p) => [p.id, p]));
  const items = listado.data?.items ?? [];
  const totalPages = Math.max(listado.data?.totalPages ?? 1, 1);

  return (
    <div className="cotizaciones proveedores-view">
      <section className="panel">
        <div className="panel-title-row">
          <h2>
            Proveedores
            {listado.data && <span className="badge badge-info">{listado.data.total}</span>}
          </h2>
          <button
            type="button"
            onClick={() => {
              setAviso(null);
              setPanel({ tipo: 'nuevo' });
            }}
          >
            Nuevo proveedor
          </button>
        </div>
        <p className="panel-hint">
          Operadores logísticos y lo que se deben con la agencia. Cuentan las líneas con operador
          de cotizaciones con al menos un pago confirmado.
        </p>

        <div className="pagos-resumen proveedores-totales">
          <div className="saldo-por-cobrar">
            <span>Total por cobrar (te deben)</span>
            <strong>{resumen.data ? formatMoney(resumen.data.totalPorCobrar) : '…'}</strong>
          </div>
          <div className="saldo-por-pagar">
            <span>Total por pagar (les debes)</span>
            <strong>{resumen.data ? formatMoney(resumen.data.totalPorPagar) : '…'}</strong>
          </div>
        </div>
        {resumen.isError && (
          <p className="status status-error" role="alert">
            {resumen.error instanceof ApiError
              ? resumen.error.message
              : 'No se pudo cargar el resumen de saldos.'}
          </p>
        )}

        <div className="clientes-filtros proveedores-filtros" role="search">
          <label className="field-label">
            Buscar
            <input
              type="text"
              placeholder="Nombre, NIT o contacto"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
          </label>
          <label className="field-label">
            Estado
            <select
              value={estado}
              onChange={(e) => {
                setEstado(e.target.value as '' | 'true' | 'false');
                setPage(1);
              }}
            >
              <option value="true">Activos</option>
              <option value="false">Inactivos</option>
              <option value="">Todos</option>
            </select>
          </label>
        </div>

        {aviso && (
          <p className="status status-success" role="status">
            {aviso}
          </p>
        )}
        {listado.isError && (
          <p className="status status-error" role="alert">
            {listado.error instanceof ApiError
              ? listado.error.message
              : 'No se pudo cargar el listado de proveedores.'}
          </p>
        )}

        <div className="table-scroll">
          <table className="data-table clientes-table proveedores-table" aria-busy={listado.isFetching}>
            <thead>
              <tr>
                <th>Proveedor</th>
                <th>Contacto</th>
                <th className="col-money">Saldo</th>
                <th>
                  <span className="visually-hidden">Acciones</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {listado.isPending && (
                <tr>
                  <td colSpan={4} className="empty-row">
                    Cargando proveedores…
                  </td>
                </tr>
              )}
              {listado.isSuccess && items.length === 0 && (
                <tr>
                  <td colSpan={4} className="empty-row">
                    {term
                      ? 'Ningún proveedor coincide con la búsqueda.'
                      : 'Todavía no hay proveedores. Crea el primero con “Nuevo proveedor”.'}
                  </td>
                </tr>
              )}
              {items.map((p) => {
                const saldo = saldos.get(p.id);
                const seleccionado = panel && panel.tipo !== 'nuevo' && panel.proveedor.id === p.id;
                return (
                  <tr
                    key={p.id}
                    className={`document-row${seleccionado ? ' row-selected' : ''}`}
                    onClick={() => setPanel({ tipo: 'detalle', proveedor: p })}
                  >
                    <td data-label="Proveedor">
                      <strong>{p.nombre}</strong>
                      {!p.activo && <span className="badge badge-error">inactivo</span>}
                      {p.nit && <div className="linea-meta">NIT {p.nit}</div>}
                    </td>
                    <td data-label="Contacto">
                      {[p.contactoNombre, p.telefono].filter(Boolean).join(' · ') || '—'}
                    </td>
                    <td data-label="Saldo" className="col-money">
                      {saldo ? (
                        <span className={`saldo-texto ${claseSaldo(saldo.estado)}`}>
                          {textoSaldo(saldo.saldo)}
                        </span>
                      ) : (
                        '…'
                      )}
                    </td>
                    <td className="cell-actions">
                      <button
                        type="button"
                        className="secondary"
                        aria-label={`Estado de cuenta de ${p.nombre}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          setAviso(null);
                          setPanel({ tipo: 'detalle', proveedor: p });
                        }}
                      >
                        Estado de cuenta
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="pagination">
          <button
            type="button"
            className="secondary"
            onClick={() => setPage((x) => x - 1)}
            disabled={page <= 1}
          >
            Anterior
          </button>
          <span className="pagination-label">
            página {Math.min(page, totalPages)} de {totalPages}
          </span>
          <button
            type="button"
            className="secondary"
            onClick={() => setPage((x) => x + 1)}
            disabled={page >= totalPages}
          >
            Siguiente
          </button>
        </div>
      </section>

      {panel && (
        <section className="panel" ref={panelRef}>
          {panel.tipo === 'detalle' ? (
            <ProveedorDetalle
              key={panel.proveedor.id}
              proveedor={panel.proveedor}
              onEditar={() => setPanel({ tipo: 'editar', proveedor: panel.proveedor })}
              onCerrar={() => setPanel(null)}
            />
          ) : (
            <ProveedorForm
              key={panel.tipo === 'nuevo' ? 'nuevo' : panel.proveedor.id}
              initial={panel.tipo === 'nuevo' ? null : panel.proveedor}
              onSaved={(p) => {
                setAviso(
                  panel.tipo === 'nuevo'
                    ? `Proveedor ${p.nombre} creado.`
                    : `Proveedor ${p.nombre} actualizado.`,
                );
                setPanel({ tipo: 'detalle', proveedor: p });
              }}
              onCancel={() =>
                setPanel(panel.tipo === 'editar' ? { tipo: 'detalle', proveedor: panel.proveedor } : null)
              }
            />
          )}
        </section>
      )}
    </div>
  );
}
