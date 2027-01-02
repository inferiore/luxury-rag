import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import {
  METODOS_MOVIMIENTO,
  anularMovimiento,
  crearMovimiento,
  getEstadoCuenta,
  type DireccionMovimiento,
  type FilaEstadoCuentaDto,
  type MetodoMovimiento,
  type MovimientoPayload,
  type ProveedorDto,
} from '../../api/proveedores';
import { ApiError } from '../../api/types';
import { formatMoney, formatNumero } from '../../lib/cotizacion';
import { hoyColombia } from '../../lib/pagos';
import {
  ETIQUETA_DIRECCION,
  ETIQUETA_METODO_MOVIMIENTO,
  claseSaldo,
  montoParaSaldar,
  movimientoFormInicial,
  movimientoPayload,
  textoSaldo,
  validarMovimiento,
  type MovimientoForm,
} from '../../lib/proveedores';

const errorTexto = (error: unknown, fallback: string) =>
  error instanceof ApiError ? error.message : fallback;

/** Formulario de un pago (en cualquier sentido) con el operador. */
function PagoForm({
  direccion,
  saldo,
  pending,
  error,
  onSubmit,
  onCancel,
}: {
  direccion: DireccionMovimiento;
  saldo: number;
  pending: boolean;
  error: unknown;
  onSubmit: (payload: MovimientoPayload) => void;
  onCancel: () => void;
}) {
  const hoy = hoyColombia();
  const [form, setForm] = useState<MovimientoForm>(() =>
    movimientoFormInicial(hoy, montoParaSaldar(saldo, direccion)),
  );
  const [errores, setErrores] = useState<string[]>([]);
  const set = <K extends keyof MovimientoForm>(k: K, v: MovimientoForm[K]) =>
    setForm((f) => ({ ...f, [k]: v }));

  function submit(e: FormEvent) {
    e.preventDefault();
    const encontrados = validarMovimiento(form, hoy);
    setErrores(encontrados);
    if (!encontrados.length) onSubmit(movimientoPayload(direccion, form));
  }

  return (
    <form className="pagos-form proveedor-pago-form" onSubmit={submit} noValidate>
      <h3>
        {direccion === 'agencia_a_proveedor'
          ? 'Registrar pago al proveedor'
          : 'Registrar pago del proveedor'}
      </h3>
      <p className="panel-hint">
        {direccion === 'agencia_a_proveedor'
          ? 'Lo que la agencia le transfirió al operador. Baja lo que le debes.'
          : 'Lo que el operador le pagó a la agencia. Baja lo que te debe.'}
      </p>
      <div className="form-grid pagos-form-grid">
        <label className="field-label">
          Monto *
          <input
            inputMode="decimal"
            placeholder="120000"
            value={form.monto}
            onChange={(e) => set('monto', e.target.value)}
          />
        </label>
        <label className="field-label">
          Fecha *
          <input
            type="date"
            max={hoy}
            value={form.fecha}
            onChange={(e) => set('fecha', e.target.value)}
          />
        </label>
        <label className="field-label">
          Método
          <select
            value={form.metodo}
            onChange={(e) => set('metodo', e.target.value as MetodoMovimiento)}
          >
            {METODOS_MOVIMIENTO.map((m) => (
              <option key={m} value={m}>
                {ETIQUETA_METODO_MOVIMIENTO[m]}
              </option>
            ))}
          </select>
        </label>
        <label className="field-label">
          Referencia
          <input
            maxLength={200}
            placeholder="N.º de transferencia"
            value={form.referencia}
            onChange={(e) => set('referencia', e.target.value)}
          />
        </label>
        <label className="field-label span-2">
          Notas
          <input value={form.notas} onChange={(e) => set('notas', e.target.value)} />
        </label>
      </div>
      {errores.length > 0 && (
        <ul className="status status-error" role="alert">
          {errores.map((e) => (
            <li key={e}>{e}</li>
          ))}
        </ul>
      )}
      {error !== null && error !== undefined && (
        <p className="status status-error" role="alert">
          {errorTexto(error, 'No se pudo registrar el pago.')}
        </p>
      )}
      <div className="actions-row">
        <button type="submit" disabled={pending}>
          {pending ? 'Guardando…' : 'Registrar pago'}
        </button>
        <button type="button" className="secondary" onClick={onCancel}>
          Cancelar
        </button>
      </div>
    </form>
  );
}

function DescripcionFila({ fila }: { fila: FilaEstadoCuentaDto }) {
  if (fila.tipo === 'cargo') {
    const doc = fila.tipoCotizacion === 'itinerario' ? 'Itinerario' : 'Cotización';
    return (
      <>
        <strong>{fila.servicio}</strong>
        {fila.cantidad > 1 && ` × ${fila.cantidad}`}
        <div className="linea-meta">
          {doc} N.º {formatNumero(fila.cotizacionNumero)}
          {fila.cliente && ` · ${fila.cliente}`}
        </div>
        <div className="linea-meta">
          Neto {fila.netoUnitario === null ? 'sin neto' : formatMoney(fila.netoTotal)} · Cobró en
          destino {formatMoney(fila.cobroOperador)}
          {!fila.cobroRegistrado && ' (supuesto: el neto)'}
        </div>
      </>
    );
  }
  return (
    <>
      <strong>{ETIQUETA_DIRECCION[fila.direccion]}</strong>
      {fila.anulado && <span className="badge badge-error">anulado</span>}
      <div className="linea-meta">
        {ETIQUETA_METODO_MOVIMIENTO[fila.metodo]} · {formatMoney(fila.monto)}
        {fila.referencia && ` · Ref. ${fila.referencia}`}
        {fila.creadoPor && ` · ${fila.creadoPor}`}
      </div>
      {fila.notas && <div className="linea-meta">{fila.notas}</div>}
    </>
  );
}

/** Efecto de la fila en palabras: + aumenta lo que debes, − lo disminuye. */
function efectoTexto(efecto: number): string {
  if (!efecto) return '—';
  return `${efecto > 0 ? '+' : '−'} ${formatMoney(Math.abs(efecto))}`;
}

/** Detalle de un proveedor: datos, estado de cuenta y pagos (spec 19, admin). */
export function ProveedorDetalle({
  proveedor,
  onEditar,
  onCerrar,
}: {
  proveedor: ProveedorDto;
  onEditar: () => void;
  onCerrar: () => void;
}) {
  const queryClient = useQueryClient();
  const [desde, setDesde] = useState('');
  const [hasta, setHasta] = useState('');
  const [pago, setPago] = useState<DireccionMovimiento | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);

  const rango = { desde, hasta };
  const estado = useQuery({
    queryKey: ['proveedores', 'estado-cuenta', proveedor.id, rango],
    queryFn: () => getEstadoCuenta(proveedor.id, rango),
    enabled: !desde || !hasta || desde <= hasta,
  });

  const refrescar = () => void queryClient.invalidateQueries({ queryKey: ['proveedores'] });

  const registrar = useMutation({
    mutationFn: (payload: MovimientoPayload) => crearMovimiento(proveedor.id, payload),
    onSuccess: (m) => {
      setAviso(`${ETIQUETA_DIRECCION[m.direccion]} de ${formatMoney(m.monto)} registrado.`);
      setPago(null);
      refrescar();
    },
  });
  const anular = useMutation({
    mutationFn: anularMovimiento,
    onSuccess: () => {
      setAviso('Pago anulado.');
      refrescar();
    },
  });

  const data = estado.data;
  const saldoActual = data?.saldoFinal ?? 0;
  const rangoInvalido = Boolean(desde && hasta && desde > hasta);

  return (
    <div className="proveedor-detalle">
      <div className="panel-title-row">
        <h2>
          {proveedor.nombre}
          <span className={`badge ${proveedor.activo ? 'badge-success' : 'badge-error'}`}>
            {proveedor.activo ? 'activo' : 'inactivo'}
          </span>
        </h2>
        <div className="actions-row">
          <button type="button" className="secondary" onClick={onEditar}>
            Editar datos
          </button>
          <button type="button" className="secondary" onClick={onCerrar}>
            Cerrar
          </button>
        </div>
      </div>

      <dl className="proveedor-datos">
        {[
          ['NIT', proveedor.nit],
          ['Contacto', proveedor.contactoNombre],
          ['Teléfono', proveedor.telefono],
          ['Email', proveedor.email],
          [
            'Cuenta',
            [proveedor.banco, proveedor.tipoCuenta, proveedor.numeroCuenta]
              .filter(Boolean)
              .join(' · ') || null,
          ],
          ['Titular', proveedor.titularCuenta],
          ['Notas', proveedor.notas],
        ]
          .filter(([, v]) => v)
          .map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
      </dl>

      <h3>Estado de cuenta</h3>
      <div className="estado-cuenta-filtros">
        <label className="field-label">
          Desde
          <input type="date" value={desde} onChange={(e) => setDesde(e.target.value)} />
        </label>
        <label className="field-label">
          Hasta
          <input type="date" value={hasta} onChange={(e) => setHasta(e.target.value)} />
        </label>
        {(desde || hasta) && (
          <button
            type="button"
            className="link-button"
            onClick={() => {
              setDesde('');
              setHasta('');
            }}
          >
            Quitar filtro
          </button>
        )}
      </div>
      {rangoInvalido && (
        <p className="status status-error" role="alert">
          La fecha “desde” no puede ser posterior a “hasta”.
        </p>
      )}

      {data && (
        <div className="pagos-resumen estado-cuenta-resumen">
          <div>
            <span>{desde ? 'Saldo inicial' : 'Servicios (neto − cobro)'}</span>
            <strong>{desde ? textoSaldo(data.saldoInicial) : formatMoney(data.totales.cargos)}</strong>
          </div>
          <div>
            <span>Pagos al proveedor / del proveedor</span>
            <strong>
              {formatMoney(data.totales.pagadoAlProveedor)} /{' '}
              {formatMoney(data.totales.pagadoPorProveedor)}
            </strong>
          </div>
          <div className={claseSaldo(data.estado)}>
            <span>{hasta ? `Saldo al ${hasta}` : 'Saldo'}</span>
            <strong>{textoSaldo(data.saldoFinal)}</strong>
          </div>
        </div>
      )}

      <div className="actions-row proveedor-pagos-botones">
        <button
          type="button"
          onClick={() => {
            setAviso(null);
            registrar.reset();
            setPago('agencia_a_proveedor');
          }}
        >
          Registrar pago al proveedor
        </button>
        <button
          type="button"
          className="secondary"
          onClick={() => {
            setAviso(null);
            registrar.reset();
            setPago('proveedor_a_agencia');
          }}
        >
          Registrar pago del proveedor
        </button>
      </div>

      {pago && (
        <PagoForm
          key={pago}
          direccion={pago}
          saldo={saldoActual}
          pending={registrar.isPending}
          error={registrar.error}
          onSubmit={(payload) => registrar.mutate(payload)}
          onCancel={() => setPago(null)}
        />
      )}

      {aviso && (
        <p className="status status-success" role="status">
          {aviso}
        </p>
      )}
      {anular.isError && (
        <p className="status status-error" role="alert">
          {errorTexto(anular.error, 'No se pudo anular el pago.')}
        </p>
      )}
      {estado.isError && (
        <p className="status status-error" role="alert">
          {errorTexto(estado.error, 'No se pudo cargar el estado de cuenta.')}
        </p>
      )}

      <div className="table-scroll">
        <table className="data-table estado-cuenta-table" aria-busy={estado.isFetching}>
          <thead>
            <tr>
              <th>Fecha</th>
              <th>Detalle</th>
              <th className="col-money">Movimiento</th>
              <th className="col-money">Saldo</th>
              <th>
                <span className="visually-hidden">Acciones</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {estado.isPending && !rangoInvalido && (
              <tr>
                <td colSpan={5} className="empty-row">
                  Cargando estado de cuenta…
                </td>
              </tr>
            )}
            {data && data.desde && (
              <tr className="fila-saldo-inicial">
                <td data-label="Fecha">{data.desde}</td>
                <td data-label="Detalle">Saldo anterior</td>
                <td className="col-money" />
                <td data-label="Saldo" className="col-money">
                  {textoSaldo(data.saldoInicial)}
                </td>
                <td />
              </tr>
            )}
            {data && data.filas.length === 0 && (
              <tr>
                <td colSpan={5} className="empty-row">
                  No hay servicios ni pagos{desde || hasta ? ' en este periodo' : ''}. Solo cuentan
                  las líneas con este operador de cotizaciones con pagos confirmados.
                </td>
              </tr>
            )}
            {data?.filas.map((fila) => (
              <tr
                key={fila.tipo === 'cargo' ? fila.itemId : fila.movimientoId}
                className={fila.tipo === 'movimiento' && fila.anulado ? 'fila-anulada' : undefined}
              >
                <td data-label="Fecha">{fila.fecha}</td>
                <td data-label="Detalle">
                  {/* Un solo hijo: en móvil la celda es una grilla etiqueta | valor */}
                  <div>
                    <DescripcionFila fila={fila} />
                  </div>
                </td>
                <td data-label="Movimiento" className="col-money">
                  {efectoTexto(fila.efecto)}
                </td>
                <td data-label="Saldo" className="col-money">
                  {textoSaldo(fila.saldo)}
                </td>
                <td className="cell-actions">
                  {fila.tipo === 'movimiento' && !fila.anulado && (
                    <button
                      type="button"
                      className="link-button"
                      disabled={anular.isPending}
                      onClick={() => {
                        if (window.confirm('¿Anular este pago? Dejará de contar en el saldo.')) {
                          setAviso(null);
                          anular.mutate(fila.movimientoId);
                        }
                      }}
                    >
                      Anular
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="panel-hint">
        Movimiento: “+” aumenta lo que le debes al operador (o baja lo que te debe); “−” lo
        disminuye.
      </p>
    </div>
  );
}
