import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import {
  METODOS_PAGO_MANUAL,
  type MetodoPagoManual,
  type PagoDto,
  type PagosCotizacionDto,
  type TipoCotizacion,
} from '../../api/cotizaciones-types';
import {
  anularPago,
  crearEnlacePago,
  enviarRecibo,
  getPagos,
  registrarPagoManual,
  verificarPago,
} from '../../api/pagos';
import { ApiError } from '../../api/types';
import { formatMoney, parseAmount } from '../../lib/cotizacion';
import { descargarYGuardarRecibo } from '../../lib/descargas';
import {
  badgeEstado,
  copiarTexto,
  enlaceExpirado,
  estadoEnvioRecibo,
  ETIQUETA_ESTADO,
  ETIQUETA_METODO,
  hayEnlacesPendientes,
  hoyColombia,
  mensajeWhatsAppPago,
  montoSugerido,
  nuevoEnvioRecibo,
  payloadEnviarRecibo,
  REFRESCO_PAGOS_MS,
  type EnvioReciboForm,
  validarMontoEnlace,
  validarPagoManual,
  whatsappUrl,
} from '../../lib/pagos';
import { isAdmin, useAuthStore } from '../../store/authStore';
import { EventosBoldPago } from './EventosBoldPago';

interface Props {
  cotizacionId: string;
  numero: number | null;
  tipo: TipoCotizacion;
  clienteNombre: string | null;
  clienteEmail: string | null;
  /** La cotización tiene cambios sin guardar: el saldo usa el total guardado. */
  hayCambiosSinGuardar: boolean;
  /** Alguna línea tiene fecha: se pueden enviar recordatorios de calendario (spec 16). */
  hayFechas: boolean;
}

function errorMessage(error: unknown, fallback: string): string {
  return error instanceof ApiError ? error.message : fallback;
}

function fechaHora(iso: string | null): string {
  return iso ? new Date(iso).toLocaleString('es-CO', { dateStyle: 'medium', timeStyle: 'short' }) : '';
}

export function PagosPanel(props: Props) {
  const { cotizacionId } = props;
  const queryClient = useQueryClient();
  const admin = isAdmin(useAuthStore((s) => s.user));
  const queryKey = ['pagos', cotizacionId];
  const [aviso, setAviso] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Spec 17: el webhook de Bold confirma pagos en segundo plano; mientras haya
  // enlaces pendientes se refresca solo para mostrar el pago y el recibo.
  const query = useQuery({
    queryKey,
    queryFn: () => getPagos(cotizacionId),
    refetchInterval: (q) => (hayEnlacesPendientes(q.state.data) ? REFRESCO_PAGOS_MS : false),
  });
  const data = query.data;
  const saldo = data?.resumen.saldo ?? 0;

  function aplicar(estado: PagosCotizacionDto, mensaje: string) {
    queryClient.setQueryData(queryKey, estado);
    void queryClient.invalidateQueries({ queryKey: ['cotizaciones'] });
    setError(null);
    setAviso(mensaje);
  }
  const onError = (fallback: string) => (e: unknown) => {
    setAviso(null);
    setError(errorMessage(e, fallback));
  };

  // ---- Enlace de pago (monto prellenado con el saldo y editable)
  const [montoEditado, setMontoEditado] = useState<{ saldo: number; value: string } | null>(null);
  const montoTexto =
    montoEditado && montoEditado.saldo === saldo
      ? montoEditado.value
      : String(montoSugerido(data?.resumen) || '');
  const [descripcion, setDescripcion] = useState('');
  const crearEnlace = useMutation({
    mutationFn: (monto: number) =>
      crearEnlacePago(cotizacionId, { monto, descripcion: descripcion.trim() || undefined }),
    onSuccess: (estado) => {
      setDescripcion('');
      setMontoEditado(null);
      aplicar(estado, 'Enlace de pago generado. Cópialo o compártelo por WhatsApp.');
    },
    onError: onError('No se pudo generar el enlace.'),
  });

  // ---- Pago manual
  const [manual, setManual] = useState({
    monto: '',
    metodo: 'transferencia' as MetodoPagoManual,
    referencia: '',
    fecha: '',
    descripcion: '',
  });
  const registrar = useMutation({
    mutationFn: () =>
      registrarPagoManual(cotizacionId, {
        monto: parseAmount(manual.monto),
        metodo: manual.metodo,
        referencia: manual.referencia.trim() || undefined,
        descripcion: manual.descripcion.trim() || undefined,
        fecha: manual.fecha || undefined,
      }),
    onSuccess: (estado) => {
      setManual((m) => ({ ...m, monto: '', referencia: '', descripcion: '', fecha: '' }));
      aplicar(estado, 'Pago registrado y recibo de caja generado.');
    },
    onError: onError('No se pudo registrar el pago.'),
  });

  const verificar = useMutation({
    mutationFn: verificarPago,
    onSuccess: (estado, pagoId) => {
      const pago = estado.pagos.find((p) => p.id === pagoId);
      const msg =
        pago?.estado === 'pagado'
          ? `Pago confirmado por Bold. Recibo N.º ${pago.recibo?.numero ?? ''} generado.`
          : pago?.estado === 'vencido'
            ? 'El enlace venció sin pago.'
            : `Bold aún no reporta el pago (${estado.estadoBold ?? 'pendiente'}).`;
      aplicar(estado, msg);
    },
    onError: onError('No se pudo verificar el pago.'),
  });

  const anular = useMutation({
    mutationFn: anularPago,
    onSuccess: (estado) => aplicar(estado, 'Pago anulado.'),
    onError: onError('No se pudo anular el pago.'),
  });

  const descargar = useMutation({
    mutationFn: descargarYGuardarRecibo,
    onSuccess: (filename) => {
      setError(null);
      setAviso(`Recibo ${filename} descargado.`);
    },
    onError: onError('No se pudo descargar el recibo.'),
  });

  // ---- Envío del recibo por email (un formulario abierto a la vez)
  const [envio, setEnvio] = useState<EnvioReciboForm | null>(null);
  const enviar = useMutation({
    mutationFn: (e: EnvioReciboForm) =>
      enviarRecibo(e.reciboId, payloadEnviarRecibo(e, props.hayFechas)),
    onSuccess: (estado, e) => {
      setEnvio(null);
      aplicar(estado, `Recibo enviado a ${e.to.trim() || props.clienteEmail}.`);
    },
    onError: onError('No se pudo enviar el recibo.'),
  });

  function onCrearEnlace(e: React.FormEvent) {
    e.preventDefault();
    const monto = parseAmount(montoTexto);
    const problema = validarMontoEnlace(monto, saldo);
    if (problema) {
      setAviso(null);
      setError(problema);
      return;
    }
    crearEnlace.mutate(monto);
  }

  function onRegistrar(e: React.FormEvent) {
    e.preventDefault();
    const problema = validarPagoManual(parseAmount(manual.monto), saldo, manual.fecha, hoyColombia());
    if (problema) {
      setAviso(null);
      setError(problema);
      return;
    }
    registrar.mutate();
  }

  async function onCopiar(pago: PagoDto) {
    const ok = pago.boldUrl ? await copiarTexto(pago.boldUrl) : false;
    setError(ok ? null : 'No se pudo copiar: selecciona el enlace y cópialo a mano.');
    setAviso(ok ? 'Enlace copiado.' : null);
  }

  const ocupado =
    crearEnlace.isPending || registrar.isPending || verificar.isPending || anular.isPending || enviar.isPending;

  return (
    <section className="panel pagos-panel">
      <h2>4. Pagos</h2>
      {query.isLoading && <p className="panel-hint">Cargando pagos…</p>}
      {query.isError && (
        <p className="status status-error" role="alert">
          {errorMessage(query.error, 'No se pudieron cargar los pagos.')}
        </p>
      )}

      {data && (
        <>
          <div className="pagos-resumen">
            <div>
              <span>Total</span>
              <strong>{formatMoney(data.resumen.total)}</strong>
            </div>
            <div>
              <span>Pagado</span>
              <strong>{formatMoney(data.resumen.pagado)}</strong>
            </div>
            <div className={saldo > 0 ? 'saldo-pendiente' : 'saldo-cero'}>
              <span>Saldo</span>
              <strong>{saldo > 0 ? formatMoney(saldo) : 'Pagada'}</strong>
            </div>
          </div>
          {props.hayCambiosSinGuardar && (
            <p className="panel-hint">
              Hay cambios sin guardar: el saldo se calcula con el total guardado.
            </p>
          )}

          <form className="pagos-form" onSubmit={onCrearEnlace}>
            <h3>Generar enlace de pago (Bold)</h3>
            <div className="pagos-form-grid">
              <label className="field-label">
                Monto (COP)
                <input
                  type="number"
                  min={1000}
                  step={1}
                  inputMode="numeric"
                  value={montoTexto}
                  onChange={(e) => setMontoEditado({ saldo, value: e.target.value })}
                />
              </label>
              <label className="field-label">
                Descripción (opcional)
                <input
                  type="text"
                  maxLength={100}
                  value={descripcion}
                  onChange={(e) => setDescripcion(e.target.value)}
                  placeholder="Por defecto: N.º de cotización y cliente"
                />
              </label>
            </div>
            <button type="submit" disabled={ocupado || saldo <= 0}>
              {crearEnlace.isPending ? 'Generando…' : 'Generar enlace'}
            </button>
          </form>

          <details className="pagos-form">
            <summary>Registrar pago manual (efectivo, transferencia…)</summary>
            <form onSubmit={onRegistrar}>
              <div className="pagos-form-grid">
                <label className="field-label">
                  Monto
                  <input
                    type="number"
                    min={0}
                    step="any"
                    inputMode="decimal"
                    value={manual.monto}
                    placeholder={saldo > 0 ? String(saldo) : ''}
                    onChange={(e) => setManual({ ...manual, monto: e.target.value })}
                  />
                </label>
                <label className="field-label">
                  Método
                  <select
                    value={manual.metodo}
                    onChange={(e) => setManual({ ...manual, metodo: e.target.value as MetodoPagoManual })}
                  >
                    {METODOS_PAGO_MANUAL.map((m) => (
                      <option key={m} value={m}>
                        {ETIQUETA_METODO[m]}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="field-label">
                  Referencia
                  <input
                    type="text"
                    maxLength={200}
                    value={manual.referencia}
                    placeholder="N.º de transferencia, banco…"
                    onChange={(e) => setManual({ ...manual, referencia: e.target.value })}
                  />
                </label>
                <label className="field-label">
                  Fecha del pago
                  <input
                    type="date"
                    max={hoyColombia()}
                    value={manual.fecha}
                    onChange={(e) => setManual({ ...manual, fecha: e.target.value })}
                  />
                </label>
                <label className="field-label span-2">
                  Concepto (opcional)
                  <input
                    type="text"
                    maxLength={300}
                    value={manual.descripcion}
                    placeholder="Por defecto: Abono / Pago total a la cotización"
                    onChange={(e) => setManual({ ...manual, descripcion: e.target.value })}
                  />
                </label>
              </div>
              <button type="submit" disabled={ocupado || saldo <= 0}>
                {registrar.isPending ? 'Registrando…' : 'Registrar pago y generar recibo'}
              </button>
            </form>
          </details>

          {error && (
            <p className="status status-error" role="alert">
              {error}
            </p>
          )}
          {aviso && (
            <p className="status status-success" role="status">
              {aviso}
            </p>
          )}

          <ul className="pagos-lista">
            {!data.pagos.length && <li className="empty-lines">Aún no hay pagos ni enlaces.</li>}
            {data.pagos.map((pago) => (
              <li key={pago.id} className="pago-item">
                <div className="pago-cabecera">
                  <span className={`badge ${badgeEstado(pago.estado)}`}>{ETIQUETA_ESTADO[pago.estado]}</span>
                  <strong>{formatMoney(pago.monto)}</strong>
                  <span className="pago-meta">{ETIQUETA_METODO[pago.metodo]}</span>
                </div>
                <div className="pago-meta">
                  {pago.descripcion && <div>{pago.descripcion}</div>}
                  <div>
                    {pago.pagadoAt ? `Pagado: ${fechaHora(pago.pagadoAt)}` : `Creado: ${fechaHora(pago.createdAt)}`}
                    {pago.creadoPor && ` · ${pago.creadoPor.nombre}`}
                    {pago.estado === 'pendiente' && pago.expiresAt && ` · Vence: ${fechaHora(pago.expiresAt)}`}
                  </div>
                  {pago.referencia && <div>Referencia: {pago.referencia}</div>}
                  {enlaceExpirado(pago) && <div>El enlace ya debió vencer: verifica su estado.</div>}
                  {pago.estado === 'anulado' && pago.metodo === 'bold' && !pago.pagadoAt && (
                    <div>Anulado aquí; el enlace sigue activo en Bold hasta que vence. No lo compartas.</div>
                  )}
                </div>

                {pago.metodo === 'bold' && pago.boldUrl && (pago.estado === 'pendiente' || pago.estado === 'vencido') && (
                  <div className="pago-acciones">
                    {pago.estado === 'pendiente' && (
                      <>
                        <input
                          className="pago-url"
                          type="text"
                          readOnly
                          value={pago.boldUrl}
                          aria-label="Enlace de pago"
                          onFocus={(e) => e.target.select()}
                        />
                        <button type="button" className="secondary" onClick={() => void onCopiar(pago)}>
                          Copiar
                        </button>
                        <a className="button-link secondary" href={pago.boldUrl} target="_blank" rel="noopener noreferrer">
                          Abrir
                        </a>
                        <a
                          className="button-link whatsapp"
                          href={whatsappUrl(
                            mensajeWhatsAppPago(pago, {
                              numero: props.numero,
                              tipo: props.tipo,
                              clienteNombre: props.clienteNombre,
                            }),
                          )}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          WhatsApp
                        </a>
                      </>
                    )}
                    <button type="button" disabled={ocupado} onClick={() => verificar.mutate(pago.id)}>
                      {verificar.isPending && verificar.variables === pago.id ? 'Verificando…' : 'Verificar pago'}
                    </button>
                  </div>
                )}

                {pago.recibo && (
                  <div className="pago-recibo">
                    <span>
                      Recibo N.º {String(pago.recibo.numero).padStart(3, '0')}
                      {' · '}
                      {estadoEnvioRecibo(pago.recibo, fechaHora)}
                    </span>
                    <div className="pago-acciones">
                      <button
                        type="button"
                        className="secondary"
                        disabled={descargar.isPending && descargar.variables === pago.recibo.id}
                        onClick={() => descargar.mutate(pago.recibo!.id)}
                      >
                        {descargar.isPending && descargar.variables === pago.recibo.id ? 'Generando…' : 'Descargar recibo'}
                      </button>
                      {!pago.recibo.anuladoAt && (
                        <button
                          type="button"
                          className="secondary"
                          onClick={() =>
                            setEnvio(
                              envio?.reciboId === pago.recibo!.id
                                ? null
                                : nuevoEnvioRecibo(pago.recibo!.id, props.clienteEmail, props.hayFechas),
                            )
                          }
                        >
                          Enviar por email
                        </button>
                      )}
                    </div>
                    {envio?.reciboId === pago.recibo.id && (
                      <form
                        className="pago-envio"
                        onSubmit={(e) => {
                          e.preventDefault();
                          enviar.mutate(envio);
                        }}
                      >
                        <input
                          type="email"
                          required
                          value={envio.to}
                          placeholder="Email del cliente"
                          aria-label="Destinatario del recibo"
                          onChange={(e) => setEnvio({ ...envio, to: e.target.value })}
                        />
                        <input
                          type="text"
                          value={envio.cc}
                          placeholder="CC (opcional, separados por coma)"
                          aria-label="Copia del recibo"
                          onChange={(e) => setEnvio({ ...envio, cc: e.target.value })}
                        />
                        {props.hayFechas && (
                          <label className="checkbox-label">
                            <input
                              type="checkbox"
                              checked={envio.incluirCalendario}
                              onChange={(e) => setEnvio({ ...envio, incluirCalendario: e.target.checked })}
                            />
                            Incluir recordatorios de calendario
                          </label>
                        )}
                        <button type="submit" disabled={enviar.isPending}>
                          {enviar.isPending ? 'Enviando…' : 'Enviar'}
                        </button>
                      </form>
                    )}
                  </div>
                )}

                {admin && pago.metodo === 'bold' && <EventosBoldPago pagoId={pago.id} />}

                {admin && pago.estado !== 'anulado' && (
                  <div className="pago-acciones">
                    <button
                      type="button"
                      className="link-button danger-link"
                      disabled={ocupado}
                      onClick={() => {
                        if (window.confirm('¿Anular este pago? Si tiene recibo, quedará anulado.')) {
                          anular.mutate(pago.id);
                        }
                      }}
                    >
                      Anular
                    </button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
