import { round2 } from '../cotizaciones/cotizacion-calculos';
import type { DireccionMovimiento } from './entities/proveedor-movimiento.entity';

/**
 * Cálculos del estado de cuenta con los operadores (spec 19). Funciones
 * puras: el saldo se calcula siempre a partir de las líneas y los
 * movimientos; nunca se guarda.
 *
 * Convención de signo: saldo > 0 = cuenta por pagar (la agencia le debe al
 * operador); saldo < 0 = cuenta por cobrar (el operador le debe a la agencia).
 */

export interface LineaOperador {
  /** NULL = línea "sin neto" (p. ej. anterior a spec 19): cuenta como 0. */
  netoUnitario: number | null;
  cantidad: number;
  /** NULL = caso A: el operador cobra el neto en destino. */
  cobroOperador: number | null;
}

/** neto_total = neto_unitario × cantidad (sin neto = 0). */
export function netoTotal(linea: LineaOperador): number {
  return round2((linea.netoUnitario ?? 0) * linea.cantidad);
}

/** Cobro del operador en destino; por defecto (NULL) el neto total (caso A). */
export function cobroOperadorEfectivo(linea: LineaOperador): number {
  return linea.cobroOperador ?? netoTotal(linea);
}

/**
 * saldo_linea = neto_total − cobro_operador.
 * > 0 la agencia le debe al operador (caso C); = 0 nadie debe (caso A);
 * < 0 el operador le debe a la agencia (caso B).
 */
export function saldoLinea(linea: LineaOperador): number {
  return round2(netoTotal(linea) - cobroOperadorEfectivo(linea));
}

/** Efecto de un pago en el saldo: la agencia paga → baja; el operador paga → sube. Anulado = 0. */
export function efectoMovimiento(mov: {
  direccion: DireccionMovimiento;
  monto: number;
  anulado: boolean;
}): number {
  if (mov.anulado) return 0;
  return mov.direccion === 'agencia_a_proveedor' ? -mov.monto : mov.monto;
}

export type EstadoSaldo = 'por_pagar' | 'por_cobrar' | 'al_dia';

/** por_pagar si la agencia debe, por_cobrar si el operador debe. */
export function estadoSaldo(saldo: number): EstadoSaldo {
  const s = round2(saldo);
  if (s > 0) return 'por_pagar';
  if (s < 0) return 'por_cobrar';
  return 'al_dia';
}

/** Cargo del estado de cuenta: una línea de cotización que cuenta. */
export interface CargoEstadoCuenta {
  tipo: 'cargo';
  /** Fecha del servicio o, si no tiene, la de emisión de la cotización. */
  fecha: string;
  itemId: string;
  cotizacionId: string;
  cotizacionNumero: number;
  tipoCotizacion: string;
  cliente: string | null;
  servicio: string;
  cantidad: number;
  netoUnitario: number | null;
  netoTotal: number;
  /** Cobro efectivo (el registrado o, si no hay, el neto: caso A). */
  cobroOperador: number;
  /** false si se asumió el caso A porque no se registró el cobro. */
  cobroRegistrado: boolean;
  saldoLinea: number;
  efecto: number;
  /** Saldo acumulado después de esta fila. */
  saldo: number;
  /** Desempate estable dentro de la misma fecha. */
  orden: number;
}

export interface MovimientoEstadoCuenta {
  tipo: 'movimiento';
  fecha: string;
  movimientoId: string;
  direccion: DireccionMovimiento;
  monto: number;
  metodo: string;
  referencia: string | null;
  notas: string | null;
  anulado: boolean;
  creadoPor: string | null;
  efecto: number;
  saldo: number;
  /** Desempate estable dentro de la misma fecha (creación). */
  orden: number;
}

export type FilaEstadoCuenta = CargoEstadoCuenta | MovimientoEstadoCuenta;
export type FilaSinSaldo =
  | Omit<CargoEstadoCuenta, 'efecto' | 'saldo'>
  | Omit<MovimientoEstadoCuenta, 'efecto' | 'saldo'>;

export interface EstadoCuenta {
  desde: string | null;
  hasta: string | null;
  /** Saldo de todo lo anterior a `desde` (0 sin filtro). */
  saldoInicial: number;
  /** Saldo al cierre del periodo (sin `hasta`, el saldo actual). */
  saldoFinal: number;
  estado: EstadoSaldo;
  totales: {
    /** Σ saldo de las líneas del periodo. */
    cargos: number;
    /** Σ pagos de la agencia al operador (sin anulados). */
    pagadoAlProveedor: number;
    /** Σ pagos del operador a la agencia (sin anulados). */
    pagadoPorProveedor: number;
  };
  filas: FilaEstadoCuenta[];
}

/** Un cargo suma su saldo de línea; un pago, su efecto (anulado = 0). */
export function efectoFila(fila: FilaSinSaldo): number {
  return fila.tipo === 'cargo' ? fila.saldoLinea : efectoMovimiento(fila);
}

/**
 * Orden cronológico: fecha; en la misma fecha primero los cargos y luego los
 * pagos; después el desempate de cada uno (número de cotización y línea, o
 * momento de creación del pago).
 */
export function compararFilas(a: FilaSinSaldo, b: FilaSinSaldo): number {
  if (a.fecha !== b.fecha) return a.fecha < b.fecha ? -1 : 1;
  if (a.tipo !== b.tipo) return a.tipo === 'cargo' ? -1 : 1;
  return a.orden - b.orden;
}

/**
 * Estado de cuenta de un operador entre `desde` y `hasta` (inclusive, ambos
 * opcionales) con saldo acumulado. Lo anterior a `desde` entra como saldo
 * inicial, así el saldo de cada fila es el real a esa fecha.
 */
export function construirEstadoCuenta(
  filas: FilaSinSaldo[],
  rango: { desde?: string | null; hasta?: string | null } = {},
): EstadoCuenta {
  const desde = rango.desde ?? null;
  const hasta = rango.hasta ?? null;
  const ordenadas = [...filas].sort(compararFilas);

  let saldoInicial = 0;
  let saldo = 0;
  const totales = { cargos: 0, pagadoAlProveedor: 0, pagadoPorProveedor: 0 };
  const resultado: FilaEstadoCuenta[] = [];
  for (const fila of ordenadas) {
    const efecto = efectoFila(fila);
    if (desde && fila.fecha < desde) {
      saldoInicial = round2(saldoInicial + efecto);
      saldo = saldoInicial;
      continue;
    }
    if (hasta && fila.fecha > hasta) continue;
    saldo = round2(saldo + efecto);
    if (fila.tipo === 'cargo') {
      totales.cargos = round2(totales.cargos + fila.saldoLinea);
    } else if (!fila.anulado) {
      if (fila.direccion === 'agencia_a_proveedor') {
        totales.pagadoAlProveedor = round2(
          totales.pagadoAlProveedor + fila.monto,
        );
      } else {
        totales.pagadoPorProveedor = round2(
          totales.pagadoPorProveedor + fila.monto,
        );
      }
    }
    resultado.push({ ...fila, efecto, saldo });
  }
  return {
    desde,
    hasta,
    saldoInicial,
    saldoFinal: saldo,
    estado: estadoSaldo(saldo),
    totales,
    filas: resultado,
  };
}

/** Saldo total de un operador: Σ saldo de líneas + Σ efecto de pagos. */
export function saldoProveedor(
  lineas: LineaOperador[],
  movimientos: {
    direccion: DireccionMovimiento;
    monto: number;
    anulado: boolean;
  }[],
): number {
  const cargos = lineas.reduce((acc, l) => acc + saldoLinea(l), 0);
  const pagos = movimientos.reduce((acc, m) => acc + efectoMovimiento(m), 0);
  return round2(cargos + pagos);
}

export interface ResumenProveedor {
  id: string;
  nombre: string;
  activo: boolean;
  saldo: number;
  estado: EstadoSaldo;
}

export interface ResumenProveedores {
  /** Σ de lo que la agencia debe (saldos positivos). */
  totalPorPagar: number;
  /** Σ de lo que los operadores deben (saldos negativos, en positivo). */
  totalPorCobrar: number;
  proveedores: ResumenProveedor[];
}

/** Saldo de cada operador y totales por cobrar / por pagar. */
export function construirResumen(
  proveedores: { id: string; nombre: string; activo: boolean }[],
  lineas: (LineaOperador & { proveedorId: string | null })[],
  movimientos: {
    proveedorId: string;
    direccion: DireccionMovimiento;
    monto: number;
    anulado: boolean;
  }[],
): ResumenProveedores {
  const resumen = proveedores.map((p) => {
    const saldo = saldoProveedor(
      lineas.filter((l) => l.proveedorId === p.id),
      movimientos.filter((m) => m.proveedorId === p.id),
    );
    return {
      id: p.id,
      nombre: p.nombre,
      activo: p.activo,
      saldo,
      estado: estadoSaldo(saldo),
    };
  });
  return {
    totalPorPagar: round2(
      resumen.reduce((acc, r) => acc + Math.max(r.saldo, 0), 0),
    ),
    totalPorCobrar: round2(
      resumen.reduce((acc, r) => acc + Math.max(-r.saldo, 0), 0),
    ),
    proveedores: resumen,
  };
}
