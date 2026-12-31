import { create } from 'zustand';
import type {
  ClienteDto,
  CotizacionDto,
  ProductoDto,
  TipoCotizacion,
} from '../api/cotizaciones-types';
import {
  draftDesdeCotizacion,
  emptyDraft,
  firmaDraft,
  lineaDesdeProducto,
  type CotizacionDraft,
  type LineaDraft,
} from '../lib/cotizacion';

/**
 * Borrador de la cotización/itinerario que se está editando (spec 12). El
 * estado de red vive en React Query; aquí solo lo que el usuario edita.
 */
interface CotizacionState {
  draft: CotizacionDraft;
  /** firmaDraft de la última versión cargada/guardada; null si es nueva. */
  firmaGuardada: string | null;
  setCliente: (cliente: ClienteDto | null) => void;
  setTipo: (tipo: TipoCotizacion) => void;
  setFechaEmision: (fecha: string) => void;
  setDescuento: (descuento: number) => void;
  setObservaciones: (texto: string) => void;
  agregarProducto: (producto: ProductoDto) => void;
  actualizarLinea: (key: string, cambios: Partial<Omit<LineaDraft, 'key'>>) => void;
  eliminarLinea: (key: string) => void;
  moverLinea: (key: string, delta: -1 | 1) => void;
  cargar: (cotizacion: CotizacionDto) => void;
  nueva: () => void;
}

export const useCotizacionStore = create<CotizacionState>((set) => {
  const patch = (cambios: Partial<CotizacionDraft>) =>
    set((s) => ({ draft: { ...s.draft, ...cambios } }));

  return {
    draft: emptyDraft(),
    firmaGuardada: null,
    setCliente: (cliente) => patch({ cliente }),
    setTipo: (tipo) => patch({ tipo }),
    setFechaEmision: (fechaEmision) => patch({ fechaEmision }),
    setDescuento: (descuento) => patch({ descuento }),
    setObservaciones: (observaciones) => patch({ observaciones }),

    // La fecha por defecto es la de la última línea: los itinerarios suelen
    // armarse en orden cronológico.
    agregarProducto: (producto) =>
      set((s) => {
        const ultimaFecha = s.draft.lineas.at(-1)?.fechaServicio ?? '';
        return {
          draft: {
            ...s.draft,
            lineas: [...s.draft.lineas, lineaDesdeProducto(producto, ultimaFecha)],
          },
        };
      }),

    actualizarLinea: (key, cambios) =>
      set((s) => ({
        draft: {
          ...s.draft,
          lineas: s.draft.lineas.map((l) => (l.key === key ? { ...l, ...cambios } : l)),
        },
      })),

    eliminarLinea: (key) =>
      set((s) => ({
        draft: { ...s.draft, lineas: s.draft.lineas.filter((l) => l.key !== key) },
      })),

    moverLinea: (key, delta) =>
      set((s) => {
        const lineas = [...s.draft.lineas];
        const from = lineas.findIndex((l) => l.key === key);
        const to = from + delta;
        if (from < 0 || to < 0 || to >= lineas.length) return s;
        [lineas[from], lineas[to]] = [lineas[to], lineas[from]];
        return { draft: { ...s.draft, lineas } };
      }),

    cargar: (cotizacion) => {
      const draft = draftDesdeCotizacion(cotizacion);
      set({ draft, firmaGuardada: firmaDraft(draft) });
    },
    nueva: () => set({ draft: emptyDraft(), firmaGuardada: null }),
  };
});
