import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { listClientes } from '../../api/clientes';
import {
  TIPOS_IDENTIFICACION,
  type ClienteDto,
  type TipoIdentificacion,
} from '../../api/cotizaciones-types';
import { ApiError } from '../../api/types';
import { telefonoParaMostrar } from '../../lib/clientes';
import { ClienteForm } from './ClienteForm';

const DEBOUNCE_MS = 300;
const PAGE_SIZE = 20;

function useDebounced(value: string, ms: number): string {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value.trim()), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return debounced;
}

function Telefono({ telefono }: { telefono: string }) {
  const { bandera, pais, texto } = telefonoParaMostrar(telefono);
  return (
    <span className="telefono-cell">
      {bandera && (
        <span className="phone-flag" role="img" aria-label={pais} title={pais}>
          {bandera}
        </span>
      )}
      {texto}
    </span>
  );
}

/** Módulo Clientes: listado con filtros, creación y edición (admin y asesor). */
export function ClientesView() {
  const [search, setSearch] = useState('');
  const [ciudad, setCiudad] = useState('');
  const [tipo, setTipo] = useState<TipoIdentificacion | ''>('');
  const [page, setPage] = useState(1);
  const [editando, setEditando] = useState<ClienteDto | 'nuevo' | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const formRef = useRef<HTMLElement>(null);

  const searchTerm = useDebounced(search, DEBOUNCE_MS);
  const ciudadTerm = useDebounced(ciudad, DEBOUNCE_MS);
  const filters = {
    search: searchTerm,
    ciudad: ciudadTerm,
    tipoIdentificacion: tipo,
    page,
    limit: PAGE_SIZE,
  };

  const query = useQuery({
    queryKey: ['clientes', 'listado', filters],
    queryFn: () => listClientes(filters),
    placeholderData: keepPreviousData,
  });
  const data = query.data;
  const items = data?.items ?? [];
  const totalPages = Math.max(data?.totalPages ?? 1, 1);

  useEffect(() => {
    if (editando) formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [editando]);

  const hayFiltros = Boolean(search || ciudad || tipo);

  function abrir(cliente: ClienteDto | 'nuevo') {
    setAviso(null);
    setEditando(cliente);
  }

  return (
    <div className="cotizaciones clientes-view">
      {editando && (
        <section className="panel" ref={formRef}>
          <ClienteForm
            key={editando === 'nuevo' ? 'nuevo' : editando.id}
            initial={editando === 'nuevo' ? null : editando}
            onSaved={(c) => {
              setAviso(
                editando === 'nuevo'
                  ? `Cliente ${c.nombresApellidos} creado.`
                  : `Cliente ${c.nombresApellidos} actualizado.`,
              );
              setEditando(null);
            }}
            onCancel={() => setEditando(null)}
          />
        </section>
      )}

      <section className="panel">
        <div className="panel-title-row">
          <h2>
            Clientes
            {data && <span className="badge badge-info">{data.total}</span>}
          </h2>
          <button type="button" onClick={() => abrir('nuevo')}>
            Nuevo cliente
          </button>
        </div>

        <div className="clientes-filtros" role="search">
          <label className="field-label">
            Buscar
            <input
              type="text"
              placeholder="Nombre, identificación, email o teléfono"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
          </label>
          <label className="field-label">
            Ciudad
            <input
              type="text"
              placeholder="Todas"
              value={ciudad}
              onChange={(e) => {
                setCiudad(e.target.value);
                setPage(1);
              }}
            />
          </label>
          <label className="field-label">
            Tipo de identificación
            <select
              value={tipo}
              onChange={(e) => {
                setTipo(e.target.value as TipoIdentificacion | '');
                setPage(1);
              }}
            >
              <option value="">Todos</option>
              {TIPOS_IDENTIFICACION.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </label>
          {hayFiltros && (
            <button
              type="button"
              className="link-button clientes-limpiar"
              onClick={() => {
                setSearch('');
                setCiudad('');
                setTipo('');
                setPage(1);
              }}
            >
              Limpiar filtros
            </button>
          )}
        </div>

        {aviso && (
          <p className="status status-success" role="status">
            {aviso}
          </p>
        )}
        {query.isError && (
          <p className="status status-error" role="alert">
            {query.error instanceof ApiError
              ? query.error.message
              : 'No se pudo cargar el listado de clientes.'}
          </p>
        )}

        <div className="table-scroll">
          <table className="data-table clientes-table" aria-busy={query.isFetching}>
            <thead>
              <tr>
                <th>Nombre</th>
                <th>Identificación</th>
                <th>Teléfono</th>
                <th>Email</th>
                <th>Ciudad</th>
                <th>
                  <span className="visually-hidden">Acciones</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {query.isPending && (
                <tr>
                  <td colSpan={6} className="empty-row">
                    Cargando clientes…
                  </td>
                </tr>
              )}
              {query.isSuccess && items.length === 0 && (
                <tr>
                  <td colSpan={6} className="empty-row">
                    {hayFiltros
                      ? 'Ningún cliente coincide con los filtros.'
                      : 'Todavía no hay clientes registrados.'}
                  </td>
                </tr>
              )}
              {items.map((c) => (
                <tr
                  key={c.id}
                  className={`document-row${
                    editando !== 'nuevo' && editando?.id === c.id ? ' row-selected' : ''
                  }`}
                  onClick={() => abrir(c)}
                >
                  <td data-label="Nombre">
                    <strong>{c.nombresApellidos}</strong>
                  </td>
                  <td data-label="Identificación">
                    {c.tipoIdentificacion} {c.numeroIdentificacion}
                  </td>
                  <td data-label="Teléfono">
                    <Telefono telefono={c.telefono} />
                  </td>
                  <td data-label="Email" className="cell-break">
                    {c.email ?? '—'}
                  </td>
                  <td data-label="Ciudad">{c.ciudad ?? '—'}</td>
                  <td className="cell-actions">
                    <button
                      type="button"
                      className="secondary"
                      aria-label={`Editar ${c.nombresApellidos}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        abrir(c);
                      }}
                    >
                      Editar
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="pagination">
          <button
            type="button"
            className="secondary"
            onClick={() => setPage((p) => p - 1)}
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
            onClick={() => setPage((p) => p + 1)}
            disabled={page >= totalPages}
          >
            Siguiente
          </button>
        </div>
      </section>
    </div>
  );
}
