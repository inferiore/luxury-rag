import type {
  ClienteDto,
  CreateClientePayload,
  TipoIdentificacion,
} from './cotizaciones-types';
import { apiRequest, withSearch } from './http';
import type { PaginatedResponse } from './types';

export interface ListClientesFilters {
  /** Nombre, identificación, email o teléfono. */
  search?: string;
  ciudad?: string;
  tipoIdentificacion?: TipoIdentificacion | '';
  page?: number;
  limit?: number;
}

/** GET /clientes?search= — por nombre o número de identificación (máx. 20). */
export function searchClientes(search: string): Promise<ClienteDto[]> {
  return apiRequest<ClienteDto[]>(withSearch('/clientes', { search }), {
    errorLabel: 'buscar clientes',
  });
}

/** GET /clientes/listado — listado paginado con filtros (módulo Clientes). */
export function listClientes(
  filters: ListClientesFilters = {},
): Promise<PaginatedResponse<ClienteDto>> {
  const { search, ciudad, tipoIdentificacion, page, limit } = filters;
  return apiRequest<PaginatedResponse<ClienteDto>>(
    withSearch('/clientes/listado', {
      search,
      ciudad,
      tipoIdentificacion: tipoIdentificacion || undefined,
      page: page === undefined ? undefined : String(page),
      limit: limit === undefined ? undefined : String(limit),
    }),
    { errorLabel: 'listar los clientes' },
  );
}

/** POST /clientes */
export function createCliente(payload: CreateClientePayload): Promise<ClienteDto> {
  return apiRequest<ClienteDto>('/clientes', {
    method: 'POST',
    body: payload,
    errorLabel: 'crear el cliente',
  });
}

/** PATCH /clientes/:id */
export function updateCliente(
  id: string,
  payload: Partial<CreateClientePayload>,
): Promise<ClienteDto> {
  return apiRequest<ClienteDto>(`/clientes/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: payload,
    errorLabel: 'actualizar el cliente',
  });
}
