import { apiRequest, withSearch } from './http';
import type { PaginatedResponse } from './types';

// Contratos de rag/specs/19-proveedores-cuentas-operadores.md.

export interface ProveedorDto {
  id: string;
  nombre: string;
  nit: string | null;
  contactoNombre: string | null;
  telefono: string | null;
  email: string | null;
  banco: string | null;
  tipoCuenta: string | null;
  numeroCuenta: string | null;
  titularCuenta: string | null;
  notas: string | null;
  activo: boolean;
  createdAt: string;
  updatedAt: string;
}

export type ProveedorPayload = Partial<
  Omit<ProveedorDto, 'id' | 'createdAt' | 'updatedAt'>
> & { nombre?: string };

export type EstadoSaldo = 'por_pagar' | 'por_cobrar' | 'al_dia';
export type DireccionMovimiento = 'agencia_a_proveedor' | 'proveedor_a_agencia';
export const METODOS_MOVIMIENTO = ['transferencia', 'efectivo', 'otro'] as const;
export type MetodoMovimiento = (typeof METODOS_MOVIMIENTO)[number];

export interface ResumenProveedorDto {
  id: string;
  nombre: string;
  activo: boolean;
  /** > 0 la agencia debe (por pagar); < 0 el operador debe (por cobrar). */
  saldo: number;
  estado: EstadoSaldo;
}

export interface ResumenProveedoresDto {
  totalPorPagar: number;
  totalPorCobrar: number;
  proveedores: ResumenProveedorDto[];
}

export interface CargoDto {
  tipo: 'cargo';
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
  cobroOperador: number;
  cobroRegistrado: boolean;
  saldoLinea: number;
  efecto: number;
  saldo: number;
}

export interface MovimientoFilaDto {
  tipo: 'movimiento';
  fecha: string;
  movimientoId: string;
  direccion: DireccionMovimiento;
  monto: number;
  metodo: MetodoMovimiento;
  referencia: string | null;
  notas: string | null;
  anulado: boolean;
  creadoPor: string | null;
  efecto: number;
  saldo: number;
}

export type FilaEstadoCuentaDto = CargoDto | MovimientoFilaDto;

export interface EstadoCuentaDto {
  proveedor: ProveedorDto;
  desde: string | null;
  hasta: string | null;
  saldoInicial: number;
  saldoFinal: number;
  estado: EstadoSaldo;
  totales: { cargos: number; pagadoAlProveedor: number; pagadoPorProveedor: number };
  filas: FilaEstadoCuentaDto[];
}

export interface MovimientoPayload {
  direccion: DireccionMovimiento;
  monto: number;
  metodo: MetodoMovimiento;
  fecha?: string;
  referencia?: string | null;
  notas?: string | null;
}

export interface MovimientoDto {
  id: string;
  proveedorId: string;
  direccion: DireccionMovimiento;
  monto: number;
  fecha: string;
  metodo: MetodoMovimiento;
  referencia: string | null;
  notas: string | null;
  anuladoAt: string | null;
  createdAt: string;
}

export interface ListProveedoresFilters {
  search?: string;
  /** true activos, false inactivos, undefined todos. */
  activo?: boolean;
  page?: number;
  limit?: number;
}

const id = (value: string) => encodeURIComponent(value);

/** GET /proveedores — cualquier sesión (el asesor elige el operador de la línea). */
export function listProveedores(
  filters: ListProveedoresFilters = {},
): Promise<PaginatedResponse<ProveedorDto>> {
  const { search, activo, page, limit } = filters;
  return apiRequest<PaginatedResponse<ProveedorDto>>(
    withSearch('/proveedores', {
      search,
      activo: activo === undefined ? undefined : String(activo),
      page: page === undefined ? undefined : String(page),
      limit: limit === undefined ? undefined : String(limit),
    }),
    { errorLabel: 'listar los proveedores' },
  );
}

/** Operadores para los selects de tours y cotizaciones (máx. 100, activos e inactivos). */
export async function listOperadores(): Promise<ProveedorDto[]> {
  const page = await listProveedores({ limit: 100 });
  return page.items;
}

/** GET /proveedores/resumen (admin): saldo de cada operador y totales. */
export function getResumenProveedores(): Promise<ResumenProveedoresDto> {
  return apiRequest<ResumenProveedoresDto>('/proveedores/resumen', {
    errorLabel: 'cargar el resumen de proveedores',
  });
}

/** POST /proveedores (admin) */
export function createProveedor(payload: ProveedorPayload): Promise<ProveedorDto> {
  return apiRequest<ProveedorDto>('/proveedores', {
    method: 'POST',
    body: payload,
    errorLabel: 'crear el proveedor',
  });
}

/** PATCH /proveedores/:id (admin). Desactivar = `{ activo: false }`. */
export function updateProveedor(
  proveedorId: string,
  payload: ProveedorPayload,
): Promise<ProveedorDto> {
  return apiRequest<ProveedorDto>(`/proveedores/${id(proveedorId)}`, {
    method: 'PATCH',
    body: payload,
    errorLabel: 'actualizar el proveedor',
  });
}

/** GET /proveedores/:id/estado-cuenta?desde=&hasta= (admin) */
export function getEstadoCuenta(
  proveedorId: string,
  rango: { desde?: string; hasta?: string } = {},
): Promise<EstadoCuentaDto> {
  return apiRequest<EstadoCuentaDto>(
    withSearch(`/proveedores/${id(proveedorId)}/estado-cuenta`, {
      desde: rango.desde || undefined,
      hasta: rango.hasta || undefined,
    }),
    { errorLabel: 'cargar el estado de cuenta' },
  );
}

/** POST /proveedores/:id/movimientos (admin): pago en cualquier sentido. */
export function crearMovimiento(
  proveedorId: string,
  payload: MovimientoPayload,
): Promise<MovimientoDto> {
  return apiRequest<MovimientoDto>(`/proveedores/${id(proveedorId)}/movimientos`, {
    method: 'POST',
    body: payload,
    errorLabel: 'registrar el pago',
  });
}

/** POST /proveedores/movimientos/:id/anular (admin) */
export function anularMovimiento(movimientoId: string): Promise<MovimientoDto> {
  return apiRequest<MovimientoDto>(`/proveedores/movimientos/${id(movimientoId)}/anular`, {
    method: 'POST',
    errorLabel: 'anular el pago',
  });
}
