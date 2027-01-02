import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useId, useState, type FormEvent } from 'react';
import type { ListaBilingue, ProductoDto } from '../../api/cotizaciones-types';
import { createProducto, updateProducto } from '../../api/productos';
import { ApiError } from '../../api/types';
import { formatMoney } from '../../lib/cotizacion';
import {
  esUrlImagenValida,
  margenTour,
  moverItem,
  parseMonto,
  tourFormInicial,
  tourPayload,
  validarTourForm,
  type PriceOptionForm,
  type TourForm as TourFormState,
} from '../../lib/tours';
import { ListaEditable } from './ListaEditable';
import { OperadorSelect } from '../proveedores/OperadorSelect';

interface TourFormProps {
  /** Si viene, edita (o muestra) ese tour; si no, crea uno nuevo. */
  initial: ProductoDto | null;
  destinos: string[];
  /** Asesores: solo lectura, sin guardar. */
  readOnly: boolean;
  onSaved: (producto: ProductoDto) => void;
  onCancel: () => void;
}

type ListaKey = 'highlights' | 'includes' | 'notIncludes';

const LISTAS: { key: ListaKey; titulo: string }[] = [
  { key: 'highlights', titulo: 'Destacados' },
  { key: 'includes', titulo: 'Incluye' },
  { key: 'notIncludes', titulo: 'No incluye' },
];

/** Vista previa de una imagen; si no carga, lo dice en vez del ícono roto. */
function ImagenPreview({ url }: { url: string }) {
  const [fallo, setFallo] = useState(false);
  if (fallo) {
    return (
      <span className="tour-imagen-preview tour-imagen-preview-error" role="img" aria-label="Imagen no disponible">
        No se pudo cargar la imagen
      </span>
    );
  }
  return (
    <img className="tour-imagen-preview" src={url} alt="" loading="lazy" onError={() => setFallo(true)} />
  );
}

/** Formulario del administrador de tours (spec 15). */
export function TourForm({ initial, destinos, readOnly, onSaved, onCancel }: TourFormProps) {
  const queryClient = useQueryClient();
  const destinosListId = useId();
  const [form, setForm] = useState<TourFormState>(() => tourFormInicial(initial));
  const [errores, setErrores] = useState<string[]>([]);

  const mutation = useMutation({
    mutationFn: (payload: ReturnType<typeof tourPayload>) =>
      initial ? updateProducto(initial.id, payload) : createProducto(payload),
    onSuccess: (producto) => {
      // ['productos'] cubre el listado, los destinos y el buscador de Cotizaciones.
      void queryClient.invalidateQueries({ queryKey: ['productos'] });
      onSaved(producto);
    },
  });

  const set = <K extends keyof TourFormState>(key: K, value: TourFormState[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  const setLista = (key: ListaKey, idioma: keyof ListaBilingue, items: string[]) =>
    setForm((f) => ({ ...f, [key]: { ...f[key], [idioma]: items } }));

  const setOpcion = (index: number, cambios: Partial<PriceOptionForm>) =>
    set(
      'priceOptions',
      form.priceOptions.map((o, i) => (i === index ? { ...o, ...cambios } : o)),
    );

  function submit(e: FormEvent) {
    e.preventDefault();
    if (readOnly) return;
    const encontrados = validarTourForm(form);
    setErrores(encontrados);
    if (encontrados.length) return;
    mutation.mutate(tourPayload(form));
  }

  const moneda = form.moneda.trim().toUpperCase() || 'COP';
  const monedaValida = /^[A-Z]{3}$/.test(moneda);
  const margen = margenTour(
    parseMonto(form.precioPublico),
    parseMonto(form.neto),
    parseMonto(form.costoMuelle),
  );
  const titulo = readOnly ? 'Detalle del tour' : initial ? 'Editar tour' : 'Nuevo tour';

  return (
    <form className={`tour-form${readOnly ? ' tour-readonly' : ''}`} onSubmit={submit} noValidate>
      <div className="panel-title-row">
        <h2>
          {titulo}
          {initial && (
            <span className={`badge ${initial.activo ? 'badge-success' : 'badge-error'}`}>
              {initial.activo ? 'activo' : 'inactivo'}
            </span>
          )}
        </h2>
        {initial && <code className="tour-slug">{initial.slug}</code>}
      </div>

      <fieldset className="tour-fieldset" disabled={readOnly}>
        <section className="tour-seccion">
          <h3>Datos básicos</h3>
          <div className="form-grid">
            <label className="field-label span-2">
              Nombre *
              <input
                type="text"
                required
                maxLength={200}
                value={form.nombre}
                onChange={(e) => set('nombre', e.target.value)}
              />
            </label>
            <label className="field-label">
              Destino *
              <input
                type="text"
                required
                maxLength={80}
                list={destinosListId}
                placeholder="Ej. Cartagena"
                value={form.destino}
                onChange={(e) => set('destino', e.target.value)}
              />
              <datalist id={destinosListId}>
                {destinos.map((d) => (
                  <option key={d} value={d} />
                ))}
              </datalist>
            </label>
            <label className="field-label">
              Lugar de embarque
              <input
                type="text"
                value={form.lugarEmbarque}
                onChange={(e) => set('lugarEmbarque', e.target.value)}
              />
            </label>
            {/* Spec 19: el operador se copia a cada venta (editable allí). */}
            <label className="field-label span-2">
              Operador
              <OperadorSelect
                value={form.proveedorId || null}
                onChange={(v) => set('proveedorId', v ?? '')}
                disabled={readOnly}
              />
            </label>
            <label className="field-label">
              Hora de inicio
              <input
                type="time"
                value={form.horaInicio}
                onChange={(e) => set('horaInicio', e.target.value)}
              />
            </label>
            <label className="field-label">
              Hora de fin
              <input
                type="time"
                value={form.horaFin}
                onChange={(e) => set('horaFin', e.target.value)}
              />
            </label>
            <p className="panel-hint span-2 tour-horario-hint">
              Si un tour tiene varios horarios (ej. City Tour mañana y tarde), crea un tour por horario:
              en los buscadores se muestran como “City Tour · 8:00–12:00”.
            </p>
            <label className="field-label span-2">
              Descripción
              <textarea
                rows={3}
                value={form.descripcion}
                onChange={(e) => set('descripcion', e.target.value)}
              />
            </label>
            <label className="checkbox-label span-2">
              <input
                type="checkbox"
                checked={form.activo}
                onChange={(e) => set('activo', e.target.checked)}
              />
              Activo (aparece en el buscador de Cotizaciones)
            </label>
          </div>
        </section>

        <section className="tour-seccion">
          <h3>Precios</h3>
          <div className="form-grid tour-precios">
            <label className="field-label">
              Precio al público *
              <input
                type="text"
                inputMode="decimal"
                required
                placeholder="390000"
                value={form.precioPublico}
                onChange={(e) => set('precioPublico', e.target.value)}
              />
            </label>
            <label className="field-label">
              Neto
              <input
                type="text"
                inputMode="decimal"
                value={form.neto}
                onChange={(e) => set('neto', e.target.value)}
              />
            </label>
            <label className="field-label">
              Costo del muelle
              <input
                type="text"
                inputMode="decimal"
                value={form.costoMuelle}
                onChange={(e) => set('costoMuelle', e.target.value)}
              />
            </label>
            <label className="field-label">
              Precio en dólares (USD)
              <input
                type="text"
                inputMode="decimal"
                value={form.precioDolar}
                onChange={(e) => set('precioDolar', e.target.value)}
              />
            </label>
            <label className="field-label">
              Moneda
              <input
                type="text"
                maxLength={3}
                value={form.moneda}
                onChange={(e) => set('moneda', e.target.value.toUpperCase())}
              />
            </label>
            <label className="field-label">
              Unidad de precio
              <input
                type="text"
                maxLength={40}
                placeholder="COP / persona"
                value={form.priceUnit}
                onChange={(e) => set('priceUnit', e.target.value)}
              />
            </label>
          </div>

          {margen && (
            <p className={`tour-margen${margen.valor < 0 ? ' negativo' : ''}`} role="status">
              Margen: <strong>{monedaValida ? formatMoney(margen.valor, moneda) : margen.valor}</strong>
              {margen.porcentaje !== null && <span> ({margen.porcentaje}% del precio)</span>}
              <small> = precio al público − neto − costo del muelle</small>
            </p>
          )}

          <div className="tour-opciones" role="group" aria-label="Opciones de precio">
            <span className="lista-editable-label">Opciones de precio</span>
            {form.priceOptions.length === 0 && <p className="lista-vacia">Sin opciones.</p>}
            {form.priceOptions.map((o, index) => (
              <div className="tour-opcion" key={index}>
                <input
                  type="text"
                  inputMode="decimal"
                  placeholder="Precio"
                  aria-label={`Precio de la opción ${index + 1}`}
                  value={o.price}
                  onChange={(e) => setOpcion(index, { price: e.target.value })}
                />
                <input
                  type="text"
                  placeholder="Etiqueta (español)"
                  aria-label={`Etiqueta en español de la opción ${index + 1}`}
                  value={o.labelEs}
                  onChange={(e) => setOpcion(index, { labelEs: e.target.value })}
                />
                <input
                  type="text"
                  placeholder="Label (English)"
                  aria-label={`Etiqueta en inglés de la opción ${index + 1}`}
                  value={o.labelEn}
                  onChange={(e) => setOpcion(index, { labelEn: e.target.value })}
                />
                <div className="lista-item-acciones">
                  <button
                    type="button"
                    className="icon-button"
                    title="Subir"
                    disabled={index === 0}
                    onClick={() => set('priceOptions', moverItem(form.priceOptions, index, -1))}
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    className="icon-button"
                    title="Bajar"
                    disabled={index === form.priceOptions.length - 1}
                    onClick={() => set('priceOptions', moverItem(form.priceOptions, index, 1))}
                  >
                    ↓
                  </button>
                  <button
                    type="button"
                    className="icon-button danger"
                    title="Quitar"
                    aria-label={`Quitar opción ${index + 1}`}
                    onClick={() =>
                      set(
                        'priceOptions',
                        form.priceOptions.filter((_, i) => i !== index),
                      )
                    }
                  >
                    ✕
                  </button>
                </div>
              </div>
            ))}
            <button
              type="button"
              className="secondary lista-agregar"
              onClick={() =>
                set('priceOptions', [...form.priceOptions, { price: '', labelEs: '', labelEn: '' }])
              }
            >
              + Agregar opción
            </button>
          </div>
        </section>

        <section className="tour-seccion">
          <h3>Contenido</h3>
          {LISTAS.map(({ key, titulo: tituloLista }) => (
            <div className="tour-bilingue" key={key}>
              <ListaEditable
                label={`${tituloLista} (español)`}
                items={form[key].es}
                onChange={(items) => setLista(key, 'es', items)}
                addLabel="Agregar ítem"
              />
              <ListaEditable
                label={`${tituloLista} (inglés)`}
                items={form[key].en}
                onChange={(items) => setLista(key, 'en', items)}
                addLabel="Add item"
              />
            </div>
          ))}
          <div className="form-grid">
            <label className="field-label">
              Upsell (español)
              <textarea rows={2} value={form.upsellEs} onChange={(e) => set('upsellEs', e.target.value)} />
            </label>
            <label className="field-label">
              Upsell (inglés)
              <textarea rows={2} value={form.upsellEn} onChange={(e) => set('upsellEn', e.target.value)} />
            </label>
            <label className="field-label">
              Descripción (inglés)
              <textarea
                rows={3}
                value={form.descriptionEn}
                onChange={(e) => set('descriptionEn', e.target.value)}
              />
            </label>
            <label className="field-label">
              Lugar de embarque (inglés)
              <textarea
                rows={3}
                value={form.embarkationEn}
                onChange={(e) => set('embarkationEn', e.target.value)}
              />
            </label>
          </div>
        </section>

        <section className="tour-seccion">
          <h3>Imágenes</h3>
          <ListaEditable
            label="URLs de imágenes"
            items={form.images}
            onChange={(items) => set('images', items)}
            inputType="url"
            placeholder="https://luxuryhorizon.lat/website/images/…"
            addLabel="Agregar imagen"
            renderExtra={(url) =>
              esUrlImagenValida(url) ? (
                <ImagenPreview key={url.trim()} url={url.trim()} />
              ) : url.trim() ? (
                <small className="tour-imagen-error">La URL debe empezar por https://</small>
              ) : null
            }
          />
        </section>
      </fieldset>

      {errores.length > 0 && (
        <div className="status status-error" role="alert">
          <ul className="tour-errores">
            {errores.map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
        </div>
      )}
      {mutation.isError && (
        <p className="status status-error" role="alert">
          {mutation.error instanceof ApiError ? mutation.error.message : 'No se pudo guardar el tour.'}
        </p>
      )}

      <div className="actions-row tour-acciones">
        {!readOnly && (
          <button type="submit" disabled={mutation.isPending}>
            {mutation.isPending ? 'Guardando…' : initial ? 'Guardar cambios' : 'Crear tour'}
          </button>
        )}
        <button type="button" className="secondary" onClick={onCancel}>
          {readOnly ? 'Cerrar' : 'Cancelar'}
        </button>
      </div>
    </form>
  );
}
