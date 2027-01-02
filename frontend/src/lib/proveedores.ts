import type {
  DireccionMovimiento,
  EstadoSaldo,
  MetodoMovimiento,
  MovimientoPayload,
  ProveedorDto,
  ProveedorPayload,
} from '../api/proveedores';
import { formatMoney } from './cotizacion';
import { PAIS_POR_DEFECTO, formatTelefono, parseTelefono } from './paises';
import { parseMonto } from './tours';

/** Estado del formulario de proveedor (spec 19); los textos se editan tal cual. */
export interface ProveedorForm {
  nombre: string;
  nit: string;
  contactoNombre: string;
  telefono: string;
  email: string;
  banco: string;
  tipoCuenta: string;
  numeroCuenta: string;
  titularCuenta: string;
  notas: string;
  activo: boolean;
}

export const TIPOS_CUENTA = ['Ahorros', 'Corriente', 'Nequi', 'Daviplata', 'Otra'];

/** Vacío para crear o los datos del proveedor para editar. */
export function proveedorFormInicial(p?: ProveedorDto | null): ProveedorForm {
  const tel = parseTelefono(p?.telefono ?? '');
  return {
    nombre: p?.nombre ?? '',
    nit: p?.nit ?? '',
    contactoNombre: p?.contactoNombre ?? '',
    telefono: p?.telefono
      ? formatTelefono(tel.pais, tel.numero)
      : formatTelefono(PAIS_POR_DEFECTO, ''),
    email: p?.email ?? '',
    banco: p?.banco ?? '',
    tipoCuenta: p?.tipoCuenta ?? '',
    numeroCuenta: p?.numeroCuenta ?? '',
    titularCuenta: p?.titularCuenta ?? '',
    notas: p?.notas ?? '',
    activo: p?.activo ?? true,
  };
}

const opcional = (v: string) => (v.trim() ? v.trim() : null);

/** Errores de validación en español; vacío si se puede guardar. */
export function validarProveedorForm(form: ProveedorForm): string[] {
  const errores: string[] = [];
  if (!form.nombre.trim()) errores.push('El nombre es obligatorio.');
  const email = form.email.trim();
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
    errores.push('El email no es válido.');
  return errores;
}

/** Payload para POST/PATCH. El teléfono con solo el indicativo se envía como null. */
export function proveedorPayload(form: ProveedorForm): ProveedorPayload & { nombre: string } {
  const { numero } = parseTelefono(form.telefono);
  return {
    nombre: form.nombre.trim(),
    nit: opcional(form.nit),
    contactoNombre: opcional(form.contactoNombre),
    telefono: numero ? form.telefono.trim() : null,
    email: opcional(form.email),
    banco: opcional(form.banco),
    tipoCuenta: opcional(form.tipoCuenta),
    numeroCuenta: opcional(form.numeroCuenta),
    titularCuenta: opcional(form.titularCuenta),
    notas: opcional(form.notas),
    activo: form.activo,
  };
}

/**
 * Saldo en palabras, sin signo (spec 19): positivo = la agencia debe
 * ("Le debes"), negativo = el operador debe ("Te debe").
 */
export function textoSaldo(saldo: number): string {
  const monto = formatMoney(Math.abs(saldo));
  if (Math.round(saldo * 100) > 0) return `Le debes ${monto}`;
  if (Math.round(saldo * 100) < 0) return `Te debe ${monto}`;
  return 'Al día';
}

export function claseSaldo(estado: EstadoSaldo): string {
  if (estado === 'por_pagar') return 'saldo-por-pagar';
  if (estado === 'por_cobrar') return 'saldo-por-cobrar';
  return 'saldo-al-dia';
}

export const ETIQUETA_DIRECCION: Record<DireccionMovimiento, string> = {
  agencia_a_proveedor: 'Pago al proveedor',
  proveedor_a_agencia: 'Pago del proveedor',
};

export const ETIQUETA_METODO_MOVIMIENTO: Record<MetodoMovimiento, string> = {
  transferencia: 'Transferencia',
  efectivo: 'Efectivo',
  otro: 'Otro',
};

/** Formulario de un pago entre la agencia y el operador. */
export interface MovimientoForm {
  monto: string;
  fecha: string;
  metodo: MetodoMovimiento;
  referencia: string;
  notas: string;
}

export function movimientoFormInicial(hoy: string, montoSugerido = 0): MovimientoForm {
  return {
    monto: montoSugerido > 0 ? String(montoSugerido) : '',
    fecha: hoy,
    metodo: 'transferencia',
    referencia: '',
    notas: '',
  };
}

/** Errores del pago; vacío si se puede registrar. */
export function validarMovimiento(form: MovimientoForm, hoy: string): string[] {
  const errores: string[] = [];
  const monto = parseMonto(form.monto);
  if (monto === null || !Number.isFinite(monto) || monto <= 0)
    errores.push('Escribe un monto mayor que 0.');
  if (!form.fecha) errores.push('Indica la fecha del pago.');
  else if (form.fecha > hoy) errores.push('La fecha del pago no puede ser futura.');
  return errores;
}

export function movimientoPayload(
  direccion: DireccionMovimiento,
  form: MovimientoForm,
): MovimientoPayload {
  return {
    direccion,
    monto: parseMonto(form.monto) ?? 0,
    metodo: form.metodo,
    fecha: form.fecha,
    referencia: opcional(form.referencia),
    notas: opcional(form.notas),
  };
}

/**
 * Monto sugerido para saldar: si la agencia debe, el pago al proveedor; si el
 * operador debe, el pago del proveedor. 0 si el pago no salda nada.
 */
export function montoParaSaldar(saldo: number, direccion: DireccionMovimiento): number {
  if (direccion === 'agencia_a_proveedor') return saldo > 0 ? saldo : 0;
  return saldo < 0 ? -saldo : 0;
}

/** Nombre del operador por id ("—" si no hay; marca los inactivos). */
export function nombreOperador(
  proveedores: Pick<ProveedorDto, 'id' | 'nombre' | 'activo'>[],
  id: string | null,
): string {
  if (!id) return '—';
  const p = proveedores.find((x) => x.id === id);
  if (!p) return 'Operador desconocido';
  return p.activo ? p.nombre : `${p.nombre} (inactivo)`;
}

/**
 * Opciones del select de operador: los activos por nombre y, si el valor
 * actual es un inactivo, también ese (para no perderlo al editar).
 */
export function opcionesOperador(
  proveedores: ProveedorDto[],
  actual: string | null,
): ProveedorDto[] {
  return proveedores
    .filter((p) => p.activo || p.id === actual)
    .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
}
