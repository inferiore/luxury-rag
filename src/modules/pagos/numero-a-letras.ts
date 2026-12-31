/**
 * Valor en letras para recibos de caja (spec 14), en mayúsculas como se usa
 * en Colombia: 2.038.000 → "DOS MILLONES TREINTA Y OCHO MIL PESOS M/CTE".
 * Soporta hasta 999.999.999.999; los centavos se escriben "CON 50/100".
 */
const UNIDADES = [
  '',
  'UN',
  'DOS',
  'TRES',
  'CUATRO',
  'CINCO',
  'SEIS',
  'SIETE',
  'OCHO',
  'NUEVE',
];
const DIEZ_A_VEINTINUEVE = [
  'DIEZ',
  'ONCE',
  'DOCE',
  'TRECE',
  'CATORCE',
  'QUINCE',
  'DIECISÉIS',
  'DIECISIETE',
  'DIECIOCHO',
  'DIECINUEVE',
  'VEINTE',
  'VEINTIÚN',
  'VEINTIDÓS',
  'VEINTITRÉS',
  'VEINTICUATRO',
  'VEINTICINCO',
  'VEINTISÉIS',
  'VEINTISIETE',
  'VEINTIOCHO',
  'VEINTINUEVE',
];
const DECENAS = [
  '',
  '',
  '',
  'TREINTA',
  'CUARENTA',
  'CINCUENTA',
  'SESENTA',
  'SETENTA',
  'OCHENTA',
  'NOVENTA',
];
const CENTENAS = [
  '',
  'CIENTO',
  'DOSCIENTOS',
  'TRESCIENTOS',
  'CUATROCIENTOS',
  'QUINIENTOS',
  'SEISCIENTOS',
  'SETECIENTOS',
  'OCHOCIENTOS',
  'NOVECIENTOS',
];

export const NUMERO_A_LETRAS_MAX = 999_999_999_999;

/** 0..99 con apócope ("UN", "VEINTIÚN"): siempre va antes de MIL/MILLONES/PESOS. */
function decenas(n: number): string {
  if (n < 10) return UNIDADES[n];
  if (n < 30) return DIEZ_A_VEINTINUEVE[n - 10];
  const d = Math.floor(n / 10);
  const u = n % 10;
  return u ? `${DECENAS[d]} Y ${UNIDADES[u]}` : DECENAS[d];
}

/** 0..999 ('' para 0). */
function centenas(n: number): string {
  if (n === 100) return 'CIEN';
  const c = Math.floor(n / 100);
  const resto = n % 100;
  return [CENTENAS[c], decenas(resto)].filter(Boolean).join(' ');
}

/** 0..999.999 ('' para 0). */
function miles(n: number): string {
  const m = Math.floor(n / 1000);
  const resto = n % 1000;
  const parteMiles = m === 0 ? '' : m === 1 ? 'MIL' : `${centenas(m)} MIL`;
  return [parteMiles, centenas(resto)].filter(Boolean).join(' ');
}

/** Entero ≥ 0 en letras, sin la palabra "PESOS" ("CERO" para 0). */
export function enteroALetras(n: number): string {
  if (!Number.isInteger(n) || n < 0 || n > NUMERO_A_LETRAS_MAX) {
    throw new RangeError(`Solo enteros entre 0 y ${NUMERO_A_LETRAS_MAX}: ${n}`);
  }
  if (n === 0) return 'CERO';
  const millones = Math.floor(n / 1_000_000);
  const resto = n % 1_000_000;
  const parteMillones =
    millones === 0
      ? ''
      : millones === 1
        ? 'UN MILLÓN'
        : `${miles(millones)} MILLONES`;
  return [parteMillones, miles(resto)].filter(Boolean).join(' ');
}

/** Monto en pesos colombianos en letras, con "M/CTE" (moneda corriente). */
export function numeroALetras(monto: number): string {
  if (!Number.isFinite(monto) || monto < 0) {
    throw new RangeError(`Monto inválido: ${monto}`);
  }
  const centavosTotales = Math.round(monto * 100);
  const entero = Math.floor(centavosTotales / 100);
  const centavos = centavosTotales % 100;
  const letras = enteroALetras(entero);
  // "UN MILLÓN DE PESOS", "TREINTA MILLONES DE PESOS"; "UN PESO".
  const moneda =
    entero === 1
      ? 'PESO'
      : entero >= 1_000_000 && entero % 1_000_000 === 0
        ? 'DE PESOS'
        : 'PESOS';
  const cents = centavos ? ` CON ${String(centavos).padStart(2, '0')}/100` : '';
  return `${letras} ${moneda}${cents} M/CTE`;
}
