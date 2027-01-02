import { useQuery } from '@tanstack/react-query';
import { listOperadores } from '../../api/proveedores';

/**
 * Operadores para los selects de Tours y Cotizaciones (spec 19). Se
 * invalida con ['proveedores'] al crear o editar un proveedor.
 */
export function useOperadores() {
  return useQuery({
    queryKey: ['proveedores', 'operadores'],
    queryFn: listOperadores,
    staleTime: 60_000,
  });
}
