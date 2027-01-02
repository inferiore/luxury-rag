import type {
  CreateProductoPayload,
  ProductoDto,
  UpdateProductoPayload,
} from './cotizaciones-types';
import { API_BASE_URL } from './config';
import { apiRequest, withSearch } from './http';
import type { PaginatedResponse } from './types';

export interface ListProductosFilters {
  /** Nombre o slug. */
  search?: string;
  destino?: string;
  /** true activos, false inactivos, undefined todos. */
  activo?: boolean;
  page?: number;
  limit?: number;
}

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

/** GET /productos/admin/listado — administrador de tours (incluye inactivos). */
export function listProductosAdmin(
  filters: ListProductosFilters = {},
): Promise<PaginatedResponse<ProductoDto>> {
  const { search, destino, activo, page, limit } = filters;
  return apiRequest<PaginatedResponse<ProductoDto>>(
    withSearch('/productos/admin/listado', {
      search,
      destino,
      activo: activo === undefined ? undefined : String(activo),
      page: page === undefined ? undefined : String(page),
      limit: limit === undefined ? undefined : String(limit),
    }),
    { errorLabel: 'listar los tours' },
  );
}

/** GET /productos/destinos — destinos distintos, para filtros y sugerencias. */
export function listDestinos(): Promise<string[]> {
  return apiRequest<string[]>('/productos/destinos', {
    errorLabel: 'cargar los destinos',
  });
}

/** GET /productos/:id */
export function getProducto(id: string): Promise<ProductoDto> {
  return apiRequest<ProductoDto>(`/productos/${encodeURIComponent(id)}`, {
    errorLabel: 'cargar el producto',
  });
}

/** POST /productos (admin) */
export function createProducto(payload: CreateProductoPayload): Promise<ProductoDto> {
  return apiRequest<ProductoDto>('/productos', {
    method: 'POST',
    body: payload,
    errorLabel: 'crear el tour',
  });
}

/** PATCH /productos/:id (admin). Desactivar = `{ activo: false }`. */
export function updateProducto(
  id: string,
  payload: UpdateProductoPayload,
): Promise<ProductoDto> {
  return apiRequest<ProductoDto>(`/productos/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: payload,
    errorLabel: 'actualizar el tour',
  });
}

/** Spec 20: estado de la publicación del catálogo en el sitio. */
export interface CatalogoEstadoDto {
  /** false → falta GITHUB_CATALOG_TOKEN en el servidor. */
  configurado: boolean;
  repo: string;
  path: string;
}

export interface CatalogoPublicadoDto {
  estado: 'publicado' | 'sin-cambios';
  repo: string;
  path: string;
  commitUrl?: string;
  productos: number;
}

/** GET /productos/catalogo/estado (admin) */
export function getCatalogoEstado(): Promise<CatalogoEstadoDto> {
  return apiRequest<CatalogoEstadoDto>('/productos/catalogo/estado', {
    errorLabel: 'consultar la publicación del catálogo',
  });
}

/** POST /productos/catalogo/publicar (admin): commit de catalogo.json si cambió. */
export function publicarCatalogo(): Promise<CatalogoPublicadoDto> {
  return apiRequest<CatalogoPublicadoDto>('/productos/catalogo/publicar', {
    method: 'POST',
    errorLabel: 'publicar el catálogo',
  });
}

/** URL de la vista previa del catálogo (GET /productos/catalogo.json, admin, con cookie). */
export function catalogoJsonUrl(): string {
  return `${API_BASE_URL}/productos/catalogo.json`;
}
