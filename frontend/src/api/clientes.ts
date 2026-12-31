import type { ClienteDto, CreateClientePayload } from './cotizaciones-types';
import { quotesRequest, withSearch } from './http';

/** GET /clientes?search= — por nombre o número de identificación (máx. 20). */
export function searchClientes(search: string): Promise<ClienteDto[]> {
  return quotesRequest<ClienteDto[]>(withSearch('/clientes', { search }), {
    errorLabel: 'buscar clientes',
  });
}

/** POST /clientes */
export function createCliente(payload: CreateClientePayload): Promise<ClienteDto> {
  return quotesRequest<ClienteDto>('/clientes', {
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
  return quotesRequest<ClienteDto>(`/clientes/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: payload,
    errorLabel: 'actualizar el cliente',
  });
}
