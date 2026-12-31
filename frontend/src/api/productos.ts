import type { ProductoDto } from './cotizaciones-types';
import { apiRequest, withSearch } from './http';

/** GET /productos?search=&destino= — productos activos (máx. 20). */
export function searchProductos(
  search: string,
  destino?: string,
): Promise<ProductoDto[]> {
  return apiRequest<ProductoDto[]>(
    withSearch('/productos', { search, destino }),
    { errorLabel: 'buscar productos' },
  );
}

/** GET /productos/:id */
export function getProducto(id: string): Promise<ProductoDto> {
  return apiRequest<ProductoDto>(`/productos/${encodeURIComponent(id)}`, {
    errorLabel: 'cargar el producto',
  });
}
