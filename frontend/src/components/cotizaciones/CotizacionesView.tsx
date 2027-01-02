import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { searchClientes } from '../../api/clientes';
import { enviarCotizacion, saveCotizacion } from '../../api/cotizaciones';
import type { ClienteDto, CotizacionDto, ProductoDto } from '../../api/cotizaciones-types';
import { searchProductos } from '../../api/productos';
import { ApiError } from '../../api/types';
import {
  calcularTotales,
  gananciaTotal,
  describeCliente,
  formatMoney,
  formatNumero,
  parseAmount,
  payloadEnviarCotizacion,
  tieneCambiosSinGuardar,
  tieneLineasConFecha,
  toUpsertPayload,
  validarDraft,
} from '../../lib/cotizacion';
import { descargarYGuardarCalendario, descargarYGuardarPdf } from '../../lib/descargas';
import { useCotizacionStore } from '../../store/cotizacionStore';
import { ClienteForm } from '../clientes/ClienteForm';
import { CotizacionesRecientes } from './CotizacionesRecientes';
import { LineasTable } from './LineasTable';
import { PagosPanel } from './PagosPanel';
import { SearchSelect } from './SearchSelect';
import { etiquetaHorario } from '../../lib/tours';

function errorMessage(error: unknown, fallback: string): string {
  return error instanceof ApiError ? error.message : fallback;
}

export function CotizacionesView() {
  const queryClient = useQueryClient();
  const draft = useCotizacionStore((s) => s.draft);
  const firmaGuardada = useCotizacionStore((s) => s.firmaGuardada);
  const store = useCotizacionStore.getState();
  const [creandoCliente, setCreandoCliente] = useState(false);
  // Lo que el usuario escribe como destinatario, ligado al cliente para el
  // que lo escribió; si cambia el cliente se vuelve a su email por defecto.
  const [destinatarioEditado, setDestinatarioEditado] = useState<{
    clienteId: string | undefined;
    value: string;
  } | null>(null);
  const [errores, setErrores] = useState<string[]>([]);
  // Spec 16: desmarcada por defecto en cotizaciones (el envío del recibo,
  // después del pago, la trae marcada).
  const [incluirCalendario, setIncluirCalendario] = useState(false);
  const hayFechas = tieneLineasConFecha(draft.lineas);
  const [aviso, setAviso] = useState<string | null>(null);

  const destinatario =
    destinatarioEditado && destinatarioEditado.clienteId === draft.cliente?.id
      ? destinatarioEditado.value
      : (draft.cliente?.email ?? '');

  const totales = calcularTotales(draft.lineas, draft.descuento);
  const ganancia = gananciaTotal(draft.lineas, draft.descuento);
  const etiqueta = draft.tipo === 'itinerario' ? 'Itinerario' : 'Cotización';

  function onSaved(cotizacion: CotizacionDto) {
    store.cargar(cotizacion);
    void queryClient.invalidateQueries({ queryKey: ['cotizaciones'] });
  }

  const guardar = useMutation({
    mutationFn: () => saveCotizacion(draft.id, toUpsertPayload(draft)),
    onSuccess: (c) => {
      onSaved(c);
      setAviso(`${etiqueta} N.º ${formatNumero(c.numero)} guardada.`);
    },
  });

  // Enviar siempre guarda primero: lo que se envía es lo que se ve.
  const enviar = useMutation({
    mutationFn: async (to: string) => {
      const saved = await saveCotizacion(draft.id, toUpsertPayload(draft));
      onSaved(saved);
      return enviarCotizacion(saved.id, payloadEnviarCotizacion(to, incluirCalendario, draft.lineas));
    },
    onSuccess: (c) => {
      onSaved(c);
      setAviso(`${etiqueta} N.º ${formatNumero(c.numero)} enviada a ${c.enviadaA}.`);
    },
  });

  // Si hay cambios sin guardar se guardan primero: el PDF refleja lo que se ve.
  const descargar = useMutation({
    mutationFn: async () => {
      let id = draft.id;
      if (!id || tieneCambiosSinGuardar(draft, firmaGuardada)) {
        const saved = await saveCotizacion(draft.id, toUpsertPayload(draft));
        onSaved(saved);
        id = saved.id;
      }
      return descargarYGuardarPdf(id);
    },
    onSuccess: (filename) => setAviso(`PDF ${filename} descargado.`),
  });

  // Igual que el PDF: guarda primero si hay cambios para que el .ics refleje lo que se ve.
  const descargarIcs = useMutation({
    mutationFn: async () => {
      let id = draft.id;
      if (!id || tieneCambiosSinGuardar(draft, firmaGuardada)) {
        const saved = await saveCotizacion(draft.id, toUpsertPayload(draft));
        onSaved(saved);
        id = saved.id;
      }
      return descargarYGuardarCalendario(id);
    },
    onSuccess: (filename) =>
      setAviso(`Calendario ${filename} descargado: ábrelo o envíalo al cliente para agregar los recordatorios.`),
  });

  const ocupado =
    guardar.isPending || enviar.isPending || descargar.isPending || descargarIcs.isPending;

  function validarYCorrer(accion: () => void) {
    const encontrados = validarDraft(draft);
    setErrores(encontrados);
    setAviso(null);
    guardar.reset();
    enviar.reset();
    descargar.reset();
    descargarIcs.reset();
    if (!encontrados.length) accion();
  }

  return (
    <div className="cotizaciones">
      <section className="panel">
        <div className="panel-title-row">
          <h2>
            {etiqueta} N.º {formatNumero(draft.numero)}
            {draft.estado && (
              <span
                className={`badge ${draft.estado === 'enviada' ? 'badge-success' : 'badge-info'}`}
              >
                {draft.estado}
              </span>
            )}
          </h2>
          <button
            type="button"
            className="secondary"
            onClick={() => {
              store.nueva();
              setErrores([]);
              setAviso(null);
            }}
          >
            Nueva
          </button>
        </div>
        {draft.enviadaAt && (
          <p className="panel-hint">
            Última vez enviada a {draft.enviadaA} el{' '}
            {new Date(draft.enviadaAt).toLocaleString('es-CO')}. Si la modificas, guárdala o
            reenvíala.
          </p>
        )}

        <div className="tipo-toggle" role="radiogroup" aria-label="Tipo de documento">
          {(['cotizacion', 'itinerario'] as const).map((t) => (
            <label key={t} className={draft.tipo === t ? 'selected' : undefined}>
              <input
                type="radio"
                name="tipo"
                value={t}
                checked={draft.tipo === t}
                onChange={() => store.setTipo(t)}
              />
              {t === 'cotizacion' ? 'Cotización' : 'Itinerario'}
            </label>
          ))}
          <label className="field-label inline">
            Fecha de emisión
            <input
              type="date"
              value={draft.fechaEmision}
              onChange={(e) => store.setFechaEmision(e.target.value)}
            />
          </label>
        </div>
        {draft.tipo === 'itinerario' && (
          <p className="panel-hint">
            El itinerario ordena las líneas por fecha e incluye lugar de embarque y qué incluye
            cada producto.
          </p>
        )}
      </section>

      <section className="panel">
        <h2>1. Cliente</h2>
        {draft.cliente ? (
          <div className="cliente-card">
            <div>
              <strong>{draft.cliente.nombresApellidos}</strong>
              <div className="cliente-card-meta">
                {draft.cliente.tipoIdentificacion} {draft.cliente.numeroIdentificacion} ·{' '}
                {draft.cliente.telefono}
                {draft.cliente.email && ` · ${draft.cliente.email}`}
                {draft.cliente.ciudad && ` · ${draft.cliente.ciudad}`}
              </div>
            </div>
            <button type="button" className="secondary" onClick={() => store.setCliente(null)}>
              Cambiar
            </button>
          </div>
        ) : creandoCliente ? (
          <ClienteForm
            onSaved={(c) => {
              store.setCliente(c);
              setCreandoCliente(false);
            }}
            onCancel={() => setCreandoCliente(false)}
          />
        ) : (
          <SearchSelect<ClienteDto>
            label="Buscar cliente"
            placeholder="Nombre o número de identificación"
            queryKey="clientes"
            fetcher={searchClientes}
            getKey={(c) => c.id}
            renderOption={(c) => (
              <>
                <span>{c.nombresApellidos}</span>
                <small>
                  {c.tipoIdentificacion} {c.numeroIdentificacion}
                  {c.ciudad && ` · ${c.ciudad}`}
                </small>
              </>
            )}
            selectedLabel={describeCliente}
            onSelect={(c) => store.setCliente(c)}
            emptyMessage="No hay clientes con ese nombre o identificación."
            footer={
              <button
                type="button"
                className="link-button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => setCreandoCliente(true)}
              >
                + Crear cliente nuevo
              </button>
            }
          />
        )}
      </section>

      <section className="panel">
        <h2>2. Productos / tours</h2>
        <SearchSelect<ProductoDto>
          label="Agregar producto"
          placeholder="Ej. Bora Bora, Guatapé, City Tour…"
          queryKey="productos"
          fetcher={(term) => searchProductos(term)}
          getKey={(p) => p.id}
          renderOption={(p) => (
            <>
              <span>{etiquetaHorario(p)}</span>
              <small>
                {p.destino} · {formatMoney(p.precioPublico, p.moneda)}
              </small>
            </>
          )}
          onSelect={(p) => store.agregarProducto(p)}
          emptyMessage="No hay productos con ese nombre."
        />
        <LineasTable />

        <div className="totales">
          <div>
            <span>Subtotal</span>
            <span>{formatMoney(totales.subtotal)}</span>
          </div>
          <div>
            <label htmlFor="descuento">Descuento</label>
            <input
              id="descuento"
              type="number"
              min={0}
              step={1000}
              value={draft.descuento}
              onChange={(e) => store.setDescuento(parseAmount(e.target.value))}
            />
          </div>
          <div className="total-row">
            <span>Total</span>
            <span>{formatMoney(totales.total)}</span>
          </div>
          {/* Spec 19: dato interno (no sale en el PDF ni en el email) */}
          {draft.lineas.length > 0 && (
            <div className="ganancia-row" title="Σ (precio − neto) × cantidad − descuento">
              <span>
                Ganancia total <small>(interno)</small>
              </span>
              <span className={ganancia.ganancia < 0 ? 'texto-negativo' : undefined}>
                {formatMoney(ganancia.ganancia)}
              </span>
            </div>
          )}
          {(ganancia.sinNeto > 0 || ganancia.canceladas > 0) && (
            <p className="ganancia-nota">
              {[
                ganancia.sinNeto > 0 &&
                  `${ganancia.sinNeto} ${ganancia.sinNeto === 1 ? 'línea sin neto no suma' : 'líneas sin neto no suman'}`,
                ganancia.canceladas > 0 &&
                  `${ganancia.canceladas} ${ganancia.canceladas === 1 ? 'cancelada excluida' : 'canceladas excluidas'}`,
              ]
                .filter(Boolean)
                .join(' · ')}
            </p>
          )}
        </div>

        <label className="field-label">
          Observaciones
          <textarea
            rows={3}
            value={draft.observaciones}
            onChange={(e) => store.setObservaciones(e.target.value)}
            placeholder="Condiciones de pago, vigencia, notas para el cliente…"
          />
        </label>
      </section>

      <section className="panel">
        <h2>3. Guardar, descargar y enviar</h2>
        <div className="field-row">
          <button type="button" disabled={ocupado} onClick={() => validarYCorrer(() => guardar.mutate())}>
            {guardar.isPending ? 'Guardando…' : draft.id ? 'Guardar cambios' : 'Guardar'}
          </button>
          {draft.id && (
            <button
              type="button"
              className="secondary"
              disabled={ocupado}
              onClick={() => validarYCorrer(() => descargar.mutate())}
              title={
                tieneCambiosSinGuardar(draft, firmaGuardada)
                  ? 'Guarda los cambios y descarga el PDF'
                  : 'Descarga el PDF guardado'
              }
            >
              {descargar.isPending ? 'Generando PDF…' : 'Descargar PDF'}
            </button>
          )}
          {draft.id && hayFechas && (
            <button
              type="button"
              className="secondary"
              disabled={ocupado}
              onClick={() => validarYCorrer(() => descargarIcs.mutate())}
              title="Recordatorios para Google Calendar, Outlook o Apple (un evento por tour con fecha)"
            >
              {descargarIcs.isPending ? 'Generando…' : 'Descargar calendario (.ics)'}
            </button>
          )}
        </div>
        <div className="field-row enviar-row">
          <input
            type="email"
            value={destinatario}
            onChange={(e) =>
              setDestinatarioEditado({ clienteId: draft.cliente?.id, value: e.target.value })
            }
            placeholder="Email del destinatario"
            aria-label="Email del destinatario"
          />
          <button
            type="button"
            disabled={ocupado || !destinatario.trim()}
            onClick={() => validarYCorrer(() => enviar.mutate(destinatario.trim()))}
          >
            {enviar.isPending ? 'Enviando…' : 'Guardar y enviar por email'}
          </button>
        </div>
        {hayFechas && (
          <label className="checkbox-label calendario-check">
            <input
              type="checkbox"
              checked={incluirCalendario}
              onChange={(e) => setIncluirCalendario(e.target.checked)}
            />
            Incluir recordatorios de calendario
            <small>Adjunta el .ics y botones de Google Calendar con los tours que tienen fecha.</small>
          </label>
        )}

        {errores.length > 0 && (
          <ul className="status status-error" role="alert">
            {errores.map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
        )}
        {guardar.isError && (
          <p className="status status-error" role="alert">
            {errorMessage(guardar.error, 'No se pudo guardar.')}
          </p>
        )}
        {enviar.isError && (
          <p className="status status-error" role="alert">
            {errorMessage(enviar.error, 'No se pudo enviar.')}
          </p>
        )}
        {descargar.isError && (
          <p className="status status-error" role="alert">
            {errorMessage(descargar.error, 'No se pudo descargar el PDF.')}
          </p>
        )}
        {descargarIcs.isError && (
          <p className="status status-error" role="alert">
            {errorMessage(descargarIcs.error, 'No se pudo descargar el calendario.')}
          </p>
        )}
        {aviso && (
          <p className="status status-success" role="status">
            {aviso}
          </p>
        )}
      </section>

      {draft.id && (
        <PagosPanel
          key={draft.id}
          cotizacionId={draft.id}
          numero={draft.numero}
          tipo={draft.tipo}
          clienteNombre={draft.cliente?.nombresApellidos ?? null}
          clienteEmail={draft.cliente?.email ?? null}
          hayCambiosSinGuardar={tieneCambiosSinGuardar(draft, firmaGuardada)}
          hayFechas={hayFechas}
        />
      )}

      <CotizacionesRecientes
        onOpen={() => {
          setErrores([]);
          setAviso(null);
          guardar.reset();
          enviar.reset();
          descargar.reset();
          descargarIcs.reset();
        }}
      />
    </div>
  );
}
