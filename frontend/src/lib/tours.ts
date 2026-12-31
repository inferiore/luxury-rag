import type {
  ListaBilingue,
  ProductoDto,
  UpdateProductoPayload,
} from '../api/cotizaciones-types';

/** Opción de precio en el formulario (los montos se editan como texto). */
export interface PriceOptionForm {
  price: string;
  labelEs: string;
  labelEn: string;
}

/** Estado del formulario de tour (spec 15). */
export interface TourForm {
  nombre: string;
  destino: string;
  lugarEmbarque: string;
  descripcion: string;
  activo: boolean;
  precioPublico: string;
  neto: string;
  costoMuelle: string;
  precioDolar: string;
  moneda: string;
  priceUnit: string;
  priceOptions: PriceOptionForm[];
  highlights: ListaBilingue;
  includes: ListaBilingue;
  notIncludes: ListaBilingue;
  upsellEs: string;
  upsellEn: string;
  descriptionEn: string;
  embarkationEn: string;
  images: string[];
}

export const PRICE_UNIT_DEFAULT = 'COP / persona';

const montoTexto = (value: number | null | undefined) =>
  value === null || value === undefined ? '' : String(value);

const copiaLista = (lista?: ListaBilingue): ListaBilingue => ({
  es: [...(lista?.es ?? [])],
  en: [...(lista?.en ?? [])],
});

/** Estado inicial: vacío para crear, o los datos del tour para editar. */
export function tourFormInicial(producto?: ProductoDto | null): TourForm {
  const m = producto?.metadata ?? {};
  return {
    nombre: producto?.nombre ?? '',
    destino: producto?.destino ?? '',
    lugarEmbarque: producto?.lugarEmbarque ?? '',
    descripcion: producto?.descripcion ?? '',
    activo: producto?.activo ?? true,
    precioPublico: montoTexto(producto?.precioPublico),
    neto: montoTexto(producto?.neto),
    costoMuelle: montoTexto(producto?.costoMuelle),
    precioDolar: montoTexto(producto?.precioDolar),
    moneda: producto?.moneda ?? 'COP',
    priceUnit: m.price_unit ?? (producto ? '' : PRICE_UNIT_DEFAULT),
    priceOptions: (m.price_options ?? []).map((o) => ({
      price: montoTexto(o.price_cop),
      labelEs: o.label_es ?? '',
      labelEn: o.label_en ?? '',
    })),
    highlights: copiaLista(m.highlights),
    includes: copiaLista(m.includes),
    notIncludes: copiaLista(m.not_includes),
    upsellEs: m.upsell?.es ?? '',
    upsellEn: m.upsell?.en ?? '',
    descriptionEn: m.description_en ?? '',
    embarkationEn: m.embarkation_en ?? '',
    images: [...(m.images ?? [])],
  };
}

/**
 * Monto escrito por el usuario: '' → null; acepta coma o punto decimal y
 * separadores de miles con punto ("390.000"). NaN si no es un monto ≥ 0 con
 * máximo 2 decimales.
 */
export function parseMonto(texto: string): number | null {
  let t = texto.trim().replace(/\s/g, '');
  if (!t) return null;
  if (/^\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(t)) {
    t = t.replace(/\./g, '').replace(',', '.');
  } else {
    t = t.replace(',', '.');
  }
  if (!/^\d+(\.\d{1,2})?$/.test(t)) return Number.NaN;
  return Number(t);
}

const esMontoValido = (n: number | null) => n === null || Number.isFinite(n);

/** ¿URL https válida? (el backend solo acepta https). */
export function esUrlImagenValida(url: string): boolean {
  try {
    return new URL(url.trim()).protocol === 'https:';
  } catch {
    return false;
  }
}

/** Errores de validación en español; vacío si se puede guardar. */
export function validarTourForm(form: TourForm): string[] {
  const errores: string[] = [];
  if (!form.nombre.trim()) errores.push('El nombre es obligatorio.');
  if (!form.destino.trim()) errores.push('El destino es obligatorio.');
  const publico = parseMonto(form.precioPublico);
  if (publico === null) errores.push('El precio al público es obligatorio.');
  else if (!Number.isFinite(publico))
    errores.push('El precio al público no es un monto válido.');
  const montos: [string, string][] = [
    ['neto', form.neto],
    ['costo del muelle', form.costoMuelle],
    ['precio en dólares', form.precioDolar],
  ];
  for (const [nombre, valor] of montos) {
    if (!esMontoValido(parseMonto(valor))) errores.push(`El ${nombre} no es un monto válido.`);
  }
  if (!/^[A-Za-z]{3}$/.test(form.moneda.trim()))
    errores.push('La moneda debe tener 3 letras (ej. COP).');
  form.priceOptions.forEach((o, i) => {
    const vacia = !o.price.trim() && !o.labelEs.trim() && !o.labelEn.trim();
    if (vacia) return;
    const precio = parseMonto(o.price);
    if (precio === null || !Number.isFinite(precio))
      errores.push(`Opción de precio ${i + 1}: el precio no es válido.`);
    if (!o.labelEs.trim()) errores.push(`Opción de precio ${i + 1}: falta la etiqueta en español.`);
  });
  const invalidas = form.images.filter((u) => u.trim() && !esUrlImagenValida(u));
  if (invalidas.length)
    errores.push(`Imágenes con URL inválida (deben empezar por https://): ${invalidas.join(', ')}`);
  return errores;
}

const limpiarLista = (lista: ListaBilingue): ListaBilingue => ({
  es: lista.es.map((s) => s.trim()).filter(Boolean),
  en: lista.en.map((s) => s.trim()).filter(Boolean),
});

const textoONull = (s: string) => (s.trim() ? s.trim() : null);

/**
 * Payload para POST/PATCH: recorta textos, descarta ítems vacíos y convierte
 * montos. Llamar después de validarTourForm.
 */
export function tourPayload(form: TourForm): UpdateProductoPayload & {
  nombre: string;
  destino: string;
  precioPublico: number;
} {
  const upsellEs = form.upsellEs.trim();
  const upsellEn = form.upsellEn.trim();
  return {
    nombre: form.nombre.trim(),
    destino: form.destino.trim(),
    lugarEmbarque: textoONull(form.lugarEmbarque),
    descripcion: textoONull(form.descripcion),
    activo: form.activo,
    precioPublico: parseMonto(form.precioPublico) ?? 0,
    neto: parseMonto(form.neto),
    costoMuelle: parseMonto(form.costoMuelle),
    precioDolar: parseMonto(form.precioDolar),
    moneda: form.moneda.trim().toUpperCase(),
    metadata: {
      price_unit: form.priceUnit.trim(),
      price_options: form.priceOptions
        .filter((o) => o.price.trim() || o.labelEs.trim() || o.labelEn.trim())
        .map((o) => ({
          price_cop: parseMonto(o.price) ?? 0,
          label_es: o.labelEs.trim(),
          label_en: o.labelEn.trim(),
        })),
      highlights: limpiarLista(form.highlights),
      includes: limpiarLista(form.includes),
      not_includes: limpiarLista(form.notIncludes),
      upsell: { es: upsellEs, en: upsellEn },
      description_en: textoONull(form.descriptionEn),
      embarkation_en: textoONull(form.embarkationEn),
      images: form.images.map((u) => u.trim()).filter(Boolean),
    },
  };
}

/**
 * Margen = precio al público − neto − costo del muelle. null si falta el
 * precio o el neto (sin neto no hay margen que mostrar).
 */
export function margenTour(
  precioPublico: number | null,
  neto: number | null,
  costoMuelle: number | null,
): { valor: number; porcentaje: number | null } | null {
  if (precioPublico === null || neto === null) return null;
  if (![precioPublico, neto, costoMuelle ?? 0].every(Number.isFinite)) return null;
  const valor = precioPublico - neto - (costoMuelle ?? 0);
  return {
    valor,
    porcentaje: precioPublico > 0 ? Math.round((valor / precioPublico) * 1000) / 10 : null,
  };
}

/** Mueve el elemento `index` una posición (delta −1 sube, +1 baja). */
export function moverItem<T>(lista: T[], index: number, delta: -1 | 1): T[] {
  const destino = index + delta;
  if (index < 0 || index >= lista.length || destino < 0 || destino >= lista.length) {
    return lista;
  }
  const copia = [...lista];
  [copia[index], copia[destino]] = [copia[destino], copia[index]];
  return copia;
}

/** Primera imagen del tour (miniatura del listado) o null. */
export function primeraImagen(producto: ProductoDto): string | null {
  return producto.metadata?.images?.find((u) => u.trim()) ?? null;
}
