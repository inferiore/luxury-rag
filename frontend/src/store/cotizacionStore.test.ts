import { beforeEach, describe, expect, it } from 'vitest';
import type { ClienteDto, CotizacionDto, ProductoDto } from '../api/cotizaciones-types';
import { firmaDraft, tieneCambiosSinGuardar } from '../lib/cotizacion';
import { useCotizacionStore } from './cotizacionStore';

const producto = (id: string, precio = 100) =>
  ({ id, nombre: `P${id}`, destino: 'Cartagena', precioPublico: precio }) as ProductoDto;

const state = () => useCotizacionStore.getState();
const lineas = () => state().draft.lineas;

beforeEach(() => state().nueva());

describe('cotizacionStore', () => {
  it('arranca con un borrador vacío', () => {
    expect(state().draft).toMatchObject({ id: null, cliente: null, tipo: 'cotizacion', lineas: [] });
  });

  it('setters de cabecera', () => {
    const cliente = { id: 'c1' } as ClienteDto;
    state().setCliente(cliente);
    state().setTipo('itinerario');
    state().setFechaEmision('2027-01-01');
    state().setDescuento(500);
    state().setObservaciones('nota');
    expect(state().draft).toMatchObject({
      cliente,
      tipo: 'itinerario',
      fechaEmision: '2027-01-01',
      descuento: 500,
      observaciones: 'nota',
    });
  });

  it('agregarProducto hereda la fecha de la última línea', () => {
    state().agregarProducto(producto('a'));
    state().actualizarLinea(lineas()[0].key, { fechaServicio: '2027-01-10' });
    state().agregarProducto(producto('b', 200));
    expect(lineas().map((l) => [l.productoId, l.fechaServicio, l.precioUnitario])).toEqual([
      ['a', '2027-01-10', 100],
      ['b', '2027-01-10', 200],
    ]);
  });

  it('agregarProducto copia el horario del tour y se puede editar por línea (spec 16)', () => {
    state().agregarProducto({ ...producto('a'), horaInicio: '13:00', horaFin: '17:00' });
    expect(lineas()[0]).toMatchObject({ horaInicio: '13:00', horaFin: '17:00' });
    state().actualizarLinea(lineas()[0].key, { horaInicio: '14:00' });
    expect(lineas()[0]).toMatchObject({ horaInicio: '14:00', horaFin: '17:00' });
  });

  it('actualizarLinea solo cambia la línea indicada', () => {
    state().agregarProducto(producto('a'));
    state().agregarProducto(producto('b'));
    state().actualizarLinea(lineas()[1].key, { cantidad: 4, precioUnitario: 1 });
    expect(lineas()[0]).toMatchObject({ cantidad: 1, precioUnitario: 100 });
    expect(lineas()[1]).toMatchObject({ cantidad: 4, precioUnitario: 1 });
  });

  it('eliminarLinea', () => {
    state().agregarProducto(producto('a'));
    state().agregarProducto(producto('b'));
    state().eliminarLinea(lineas()[0].key);
    expect(lineas().map((l) => l.productoId)).toEqual(['b']);
  });

  it('moverLinea intercambia y respeta los bordes', () => {
    state().agregarProducto(producto('a'));
    state().agregarProducto(producto('b'));
    const [a] = lineas();
    state().moverLinea(a.key, -1);
    expect(lineas().map((l) => l.productoId)).toEqual(['a', 'b']);
    state().moverLinea(a.key, 1);
    expect(lineas().map((l) => l.productoId)).toEqual(['b', 'a']);
    state().moverLinea('no-existe', 1);
    expect(lineas().map((l) => l.productoId)).toEqual(['b', 'a']);
  });

  it('cargar reemplaza el borrador y nueva lo limpia', () => {
    state().cargar({
      id: 'q1',
      numero: 3,
      tipo: 'itinerario',
      estado: 'borrador',
      fechaEmision: '2027-01-01',
      descuento: 0,
      observaciones: null,
      items: [],
    } as unknown as CotizacionDto);
    expect(state().draft).toMatchObject({ id: 'q1', numero: 3, tipo: 'itinerario' });
    state().nueva();
    expect(state().draft.id).toBeNull();
  });

  it('firmaGuardada: se fija al cargar, detecta ediciones y se limpia con nueva', () => {
    expect(state().firmaGuardada).toBeNull();
    state().cargar({
      id: 'q1',
      numero: 3,
      tipo: 'cotizacion',
      estado: 'borrador',
      cliente: { id: 'c1' },
      fechaEmision: '2027-01-01',
      descuento: 0,
      observaciones: null,
      items: [],
    } as unknown as CotizacionDto);
    expect(state().firmaGuardada).toBe(firmaDraft(state().draft));
    expect(tieneCambiosSinGuardar(state().draft, state().firmaGuardada)).toBe(false);
    state().setDescuento(1000);
    expect(tieneCambiosSinGuardar(state().draft, state().firmaGuardada)).toBe(true);
    state().nueva();
    expect(state().firmaGuardada).toBeNull();
  });
});
