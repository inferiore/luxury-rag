/** Redondeo a 2 decimales evitando errores de coma flotante (0.1 + 0.2). */
export function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export interface LineaCalculable {
  cantidad: number;
  precioUnitario: number;
}

export interface TotalesCotizacion<T extends LineaCalculable> {
  items: (T & { subtotal: number })[];
  subtotal: number;
  descuento: number;
  total: number;
}

/**
 * subtotal de línea = cantidad × precio; total = max(0, Σ − descuento).
 * El descuento se limita al subtotal para que el total nunca sea negativo.
 */
export function calcularTotales<T extends LineaCalculable>(
  lineas: T[],
  descuento = 0,
): TotalesCotizacion<T> {
  const items = lineas.map((linea) => ({
    ...linea,
    subtotal: round2(linea.cantidad * linea.precioUnitario),
  }));
  const subtotal = round2(items.reduce((acc, i) => acc + i.subtotal, 0));
  const descuentoAplicado = round2(Math.min(Math.max(descuento, 0), subtotal));
  return {
    items,
    subtotal,
    descuento: descuentoAplicado,
    total: round2(subtotal - descuentoAplicado),
  };
}

/** Fecha de hoy en Colombia como 'YYYY-MM-DD'. */
export function hoyEnColombia(now: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Bogota',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}
