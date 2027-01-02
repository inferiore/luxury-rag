import { describe, expect, it } from 'vitest';
import type { ProveedorDto } from '../api/proveedores';
import {
  claseSaldo,
  montoParaSaldar,
  movimientoFormInicial,
  movimientoPayload,
  nombreOperador,
  opcionesOperador,
  proveedorFormInicial,
  proveedorPayload,
  textoSaldo,
  validarMovimiento,
  validarProveedorForm,
} from './proveedores';

const proveedor = (over: Partial<ProveedorDto> = {}): ProveedorDto => ({
  id: 'p1',
  nombre: 'Islas Tours',
  nit: '900123',
  contactoNombre: 'Luis',
  telefono: '+57 3001234567',
  email: 'ops@islas.co',
  banco: 'Bancolombia',
  tipoCuenta: 'Ahorros',
  numeroCuenta: '123',
  titularCuenta: 'Islas SAS',
  notas: null,
  activo: true,
  createdAt: '',
  updatedAt: '',
  ...over,
});

describe('formulario de proveedor', () => {
  it('vacío para crear, con indicativo de Colombia', () => {
    const form = proveedorFormInicial();
    expect(form).toMatchObject({ nombre: '', telefono: '+57 ', activo: true });
  });

  it('carga los datos al editar', () => {
    expect(proveedorFormInicial(proveedor())).toMatchObject({
      nombre: 'Islas Tours',
      telefono: '+57 3001234567',
      notas: '',
    });
  });

  it('valida nombre y email', () => {
    expect(validarProveedorForm({ ...proveedorFormInicial(), nombre: ' ', email: 'x' })).toEqual([
      'El nombre es obligatorio.',
      'El email no es válido.',
    ]);
    expect(validarProveedorForm(proveedorFormInicial(proveedor()))).toEqual([]);
  });

  it('payload: recorta, vacíos = null y teléfono sin número = null', () => {
    const payload = proveedorPayload({
      ...proveedorFormInicial(),
      nombre: ' Islas ',
      banco: '  ',
      notas: ' paga los viernes ',
    });
    expect(payload).toMatchObject({
      nombre: 'Islas',
      telefono: null,
      banco: null,
      notas: 'paga los viernes',
      activo: true,
    });
    expect(proveedorPayload(proveedorFormInicial(proveedor())).telefono).toBe('+57 3001234567');
  });
});

describe('saldo en palabras', () => {
  it('positivo = Le debes, negativo = Te debe, 0 = Al día (sin signo)', () => {
    expect(textoSaldo(120000)).toMatch(/^Le debes \$\s?120\.000$/);
    expect(textoSaldo(-35000)).toMatch(/^Te debe \$\s?35\.000$/);
    expect(textoSaldo(0)).toBe('Al día');
    expect(textoSaldo(-0.001)).toBe('Al día');
  });

  it('clase por estado', () => {
    expect(claseSaldo('por_pagar')).toBe('saldo-por-pagar');
    expect(claseSaldo('por_cobrar')).toBe('saldo-por-cobrar');
    expect(claseSaldo('al_dia')).toBe('saldo-al-dia');
  });
});

describe('pagos con el operador', () => {
  const hoy = '2027-01-10';

  it('formulario inicial con monto sugerido', () => {
    expect(movimientoFormInicial(hoy, 50000)).toMatchObject({ monto: '50000', fecha: hoy });
    expect(movimientoFormInicial(hoy).monto).toBe('');
  });

  it('valida monto > 0 y fecha no futura', () => {
    expect(validarMovimiento({ ...movimientoFormInicial(hoy), monto: '0' }, hoy)).toEqual([
      'Escribe un monto mayor que 0.',
    ]);
    expect(
      validarMovimiento({ ...movimientoFormInicial(hoy, 1), fecha: '2027-02-01' }, hoy),
    ).toEqual(['La fecha del pago no puede ser futura.']);
    expect(validarMovimiento({ ...movimientoFormInicial(hoy, 1), fecha: '' }, hoy)).toEqual([
      'Indica la fecha del pago.',
    ]);
    expect(validarMovimiento(movimientoFormInicial(hoy, 1.5), hoy)).toEqual([]);
  });

  it('payload acepta montos con separador de miles', () => {
    expect(
      movimientoPayload('agencia_a_proveedor', {
        ...movimientoFormInicial(hoy),
        monto: '1.250.000',
        referencia: ' TRX ',
      }),
    ).toEqual({
      direccion: 'agencia_a_proveedor',
      monto: 1250000,
      metodo: 'transferencia',
      fecha: hoy,
      referencia: 'TRX',
      notas: null,
    });
  });

  it('monto para saldar según quién debe', () => {
    expect(montoParaSaldar(120000, 'agencia_a_proveedor')).toBe(120000);
    expect(montoParaSaldar(120000, 'proveedor_a_agencia')).toBe(0);
    expect(montoParaSaldar(-35000, 'proveedor_a_agencia')).toBe(35000);
    expect(montoParaSaldar(-35000, 'agencia_a_proveedor')).toBe(0);
  });
});

describe('selects de operador', () => {
  const lista = [
    proveedor({ id: 'b', nombre: 'Bahía' }),
    proveedor({ id: 'z', nombre: 'Zeta', activo: false }),
    proveedor({ id: 'a', nombre: 'Ánfora' }),
  ];

  it('solo activos ordenados, más el inactivo seleccionado', () => {
    expect(opcionesOperador(lista, null).map((p) => p.id)).toEqual(['a', 'b']);
    expect(opcionesOperador(lista, 'z').map((p) => p.id)).toEqual(['a', 'b', 'z']);
  });

  it('nombreOperador', () => {
    expect(nombreOperador(lista, null)).toBe('—');
    expect(nombreOperador(lista, 'b')).toBe('Bahía');
    expect(nombreOperador(lista, 'z')).toBe('Zeta (inactivo)');
    expect(nombreOperador(lista, 'x')).toBe('Operador desconocido');
  });
});
