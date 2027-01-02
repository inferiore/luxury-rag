import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import type { ProductoDto } from '../../api/cotizaciones-types';
import {
  catalogoJsonUrl,
  getCatalogoEstado,
  listDestinos,
  listProductosAdmin,
  publicarCatalogo,
  updateProducto,
} from '../../api/productos';
import { ApiError } from '../../api/types';
import { formatMoney } from '../../lib/cotizacion';
import {
  mensajePublicacion,
  motivoSinPublicar,
  primeraImagen,
  textoHorario,
  textoUltimaPublicacion,
} from '../../lib/tours';
import { isAdmin, useAuthStore } from '../../store/authStore';
import { TourForm } from './TourForm';

const DEBOUNCE_MS = 300;
const PAGE_SIZE = 20;

type Estado = 'todos' | 'activos' | 'inactivos';
const ESTADO_FILTRO: Record<Estado, boolean | undefined> = {
  todos: undefined,
  activos: true,
  inactivos: false,
};

function useDebounced(value: string, ms: number): string {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value.trim()), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return debounced;
}

function Miniatura({ producto }: { producto: ProductoDto }) {
  const [fallo, setFallo] = useState(false);
  const src = primeraImagen(producto);
  if (!src || fallo) return <span className="tour-thumb tour-thumb-vacia" aria-hidden="true" />;
  return (
    <img
      className="tour-thumb"
      src={src}
      alt=""
      loading="lazy"
      onError={() => setFallo(true)}
    />
  );
}

/**
 * Administrador de tours (spec 15). Todos los usuarios ven el listado y el
 * detalle; solo el admin crea, edita y activa/desactiva.
 */
export function ToursView() {
  const queryClient = useQueryClient();
  const admin = isAdmin(useAuthStore((s) => s.user));
  const [search, setSearch] = useState('');
  const [destino, setDestino] = useState('');
  const [estado, setEstado] = useState<Estado>('todos');
  const [page, setPage] = useState(1);
  const [abierto, setAbierto] = useState<ProductoDto | 'nuevo' | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const formRef = useRef<HTMLElement>(null);

  const searchTerm = useDebounced(search, DEBOUNCE_MS);
  const filters = {
    search: searchTerm,
    destino,
    activo: ESTADO_FILTRO[estado],
    page,
    limit: PAGE_SIZE,
  };

  const query = useQuery({
    queryKey: ['productos', 'admin', filters],
    queryFn: () => listProductosAdmin(filters),
    placeholderData: keepPreviousData,
  });
  const destinosQuery = useQuery({
    queryKey: ['productos', 'destinos'],
    queryFn: listDestinos,
    staleTime: 5 * 60_000,
  });
  const destinos = destinosQuery.data ?? [];

  const toggle = useMutation({
    mutationFn: (p: ProductoDto) => updateProducto(p.id, { activo: !p.activo }),
    onSuccess: (p) => {
      setAviso(`Tour ${p.nombre} ${p.activo ? 'activado' : 'desactivado'}.`);
      if (abierto !== 'nuevo' && abierto?.id === p.id) setAbierto(null);
      void queryClient.invalidateQueries({ queryKey: ['productos'] });
    },
  });

  // Spec 20: publicar el catálogo del sitio (catalogo.json en la carpeta compartida) desde los tours activos.
  const catalogoEstado = useQuery({
    queryKey: ['productos', 'catalogo', 'estado'],
    queryFn: getCatalogoEstado,
    enabled: admin,
    staleTime: 5 * 60_000,
  });
  const publicar = useMutation({
    mutationFn: publicarCatalogo,
    onSuccess: (r) => {
      setAviso(mensajePublicacion(r));
      void queryClient.invalidateQueries({ queryKey: ['productos', 'catalogo', 'estado'] });
    },
  });
  const motivoPublicar = motivoSinPublicar(catalogoEstado.data);

  function confirmarPublicacion() {
    setAviso(null);
    const pregunta =
      '¿Publicar el catálogo en el sitio web? Se generará catalogo.json con los tours ACTIVOS ' +
      '(sin netos ni operadores) y las páginas de Cartagena y Medellín lo mostrarán de inmediato.';
    if (window.confirm(pregunta)) publicar.mutate();
  }

  const data = query.data;
  const items = data?.items ?? [];
  const totalPages = Math.max(data?.totalPages ?? 1, 1);
  const hayFiltros = Boolean(search || destino || estado !== 'todos');

  useEffect(() => {
    if (abierto) formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [abierto]);

  function abrir(p: ProductoDto | 'nuevo') {
    setAviso(null);
    toggle.reset();
    setAbierto(p);
  }

  function cambiarEstado(p: ProductoDto) {
    const pregunta = p.activo
      ? `¿Desactivar "${p.nombre}"? Dejará de aparecer en el buscador de Cotizaciones; las cotizaciones existentes no cambian.`
      : `¿Activar "${p.nombre}"? Volverá a aparecer en el buscador de Cotizaciones.`;
    if (window.confirm(pregunta)) toggle.mutate(p);
  }

  return (
    <div className="cotizaciones tours-view">
      {abierto && (
        <section className="panel" ref={formRef}>
          <TourForm
            key={abierto === 'nuevo' ? 'nuevo' : abierto.id}
            initial={abierto === 'nuevo' ? null : abierto}
            destinos={destinos}
            readOnly={!admin}
            onSaved={(p) => {
              setAviso(abierto === 'nuevo' ? `Tour ${p.nombre} creado.` : `Tour ${p.nombre} actualizado.`);
              setAbierto(null);
            }}
            onCancel={() => setAbierto(null)}
          />
        </section>
      )}

      <section className="panel">
        <div className="panel-title-row">
          <h2>
            Tours
            {data && <span className="badge badge-info">{data.total}</span>}
          </h2>
          {admin && (
            <div className="tours-acciones">
              <a className="link-button" href={catalogoJsonUrl()} target="_blank" rel="noopener noreferrer">
                Ver JSON del catálogo
              </a>
              <button
                type="button"
                className="secondary"
                onClick={confirmarPublicacion}
                disabled={Boolean(motivoPublicar) || publicar.isPending}
                title={motivoPublicar ?? 'Publica los tours activos en el catálogo del sitio (al instante)'}
              >
                {publicar.isPending ? 'Publicando…' : 'Publicar catálogo en el sitio'}
              </button>
              <button type="button" onClick={() => abrir('nuevo')}>
                Nuevo tour
              </button>
            </div>
          )}
        </div>
        {admin && catalogoEstado.data && (
          <p className="panel-hint">
            {textoUltimaPublicacion(catalogoEstado.data.ultimaPublicacion)}
            {motivoPublicar && ` ${motivoPublicar}`}
          </p>
        )}
        {!admin && (
          <p className="panel-hint">Consulta de tours. Solo un administrador puede crearlos o editarlos.</p>
        )}

        <div className="clientes-filtros tours-filtros" role="search">
          <label className="field-label">
            Buscar
            <input
              type="text"
              placeholder="Nombre o slug"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
          </label>
          <label className="field-label">
            Destino
            <select
              value={destino}
              onChange={(e) => {
                setDestino(e.target.value);
                setPage(1);
              }}
            >
              <option value="">Todos</option>
              {destinos.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </label>
          <label className="field-label">
            Estado
            <select
              value={estado}
              onChange={(e) => {
                setEstado(e.target.value as Estado);
                setPage(1);
              }}
            >
              <option value="todos">Todos</option>
              <option value="activos">Activos</option>
              <option value="inactivos">Inactivos</option>
            </select>
          </label>
          {hayFiltros && (
            <button
              type="button"
              className="link-button clientes-limpiar"
              onClick={() => {
                setSearch('');
                setDestino('');
                setEstado('todos');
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
        {publicar.isError && (
          <p className="status status-error" role="alert">
            {publicar.error instanceof ApiError ? publicar.error.message : 'No se pudo publicar el catálogo.'}
          </p>
        )}
        {toggle.isError && (
          <p className="status status-error" role="alert">
            {toggle.error instanceof ApiError ? toggle.error.message : 'No se pudo cambiar el estado.'}
          </p>
        )}
        {query.isError && (
          <p className="status status-error" role="alert">
            {query.error instanceof ApiError ? query.error.message : 'No se pudo cargar el listado de tours.'}
          </p>
        )}

        <div className="table-scroll">
          <table className="data-table tours-table" aria-busy={query.isFetching}>
            <thead>
              <tr>
                <th>
                  <span className="visually-hidden">Imagen</span>
                </th>
                <th>Nombre</th>
                <th>Destino</th>
                <th className="col-money">Precio público</th>
                <th className="col-money">Neto</th>
                <th>Estado</th>
                <th>
                  <span className="visually-hidden">Acciones</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {query.isPending && (
                <tr>
                  <td colSpan={7} className="empty-row">
                    Cargando tours…
                  </td>
                </tr>
              )}
              {query.isSuccess && items.length === 0 && (
                <tr>
                  <td colSpan={7} className="empty-row">
                    {hayFiltros ? 'Ningún tour coincide con los filtros.' : 'Todavía no hay tours.'}
                  </td>
                </tr>
              )}
              {items.map((p) => (
                <tr
                  key={p.id}
                  className={`document-row${p.activo ? '' : ' row-inactive'}${
                    abierto !== 'nuevo' && abierto?.id === p.id ? ' row-selected' : ''
                  }`}
                  onClick={() => abrir(p)}
                >
                  <td className="cell-thumb">
                    <Miniatura producto={p} />
                  </td>
                  <td data-label="Nombre">
                    <strong>{p.nombre}</strong>
                    {textoHorario(p) && (
                      <span className="badge badge-info tour-horario-badge" title="Horario">
                        {textoHorario(p)}
                      </span>
                    )}
                    <small className="tour-slug-cell">{p.slug}</small>
                  </td>
                  <td data-label="Destino">{p.destino}</td>
                  <td data-label="Precio público" className="col-money">
                    {formatMoney(p.precioPublico, p.moneda)}
                  </td>
                  <td data-label="Neto" className="col-money">
                    {p.neto === null ? '—' : formatMoney(p.neto, p.moneda)}
                  </td>
                  <td data-label="Estado">
                    <span className={`badge ${p.activo ? 'badge-success' : 'badge-error'}`}>
                      {p.activo ? 'activo' : 'inactivo'}
                    </span>
                  </td>
                  <td className="cell-actions">
                    {admin ? (
                      <>
                        <button
                          type="button"
                          className="secondary"
                          aria-label={`Editar ${p.nombre}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            abrir(p);
                          }}
                        >
                          Editar
                        </button>
                        <button
                          type="button"
                          className={p.activo ? 'secondary danger-button' : 'secondary'}
                          aria-label={`${p.activo ? 'Desactivar' : 'Activar'} ${p.nombre}`}
                          disabled={toggle.isPending}
                          onClick={(e) => {
                            e.stopPropagation();
                            cambiarEstado(p);
                          }}
                        >
                          {p.activo ? 'Desactivar' : 'Activar'}
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        className="secondary"
                        aria-label={`Ver ${p.nombre}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          abrir(p);
                        }}
                      >
                        Ver
                      </button>
                    )}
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
            onClick={() => setPage((n) => n - 1)}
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
            onClick={() => setPage((n) => n + 1)}
            disabled={page >= totalPages}
          >
            Siguiente
          </button>
        </div>
      </section>
    </div>
  );
}
