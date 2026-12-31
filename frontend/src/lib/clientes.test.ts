import { describe, expect, it } from 'vitest';
import type { ClienteDto } from '../api/cotizaciones-types';
import { clienteFormInicial, clientePayload, telefonoParaMostrar } from './clientes';

const cliente: ClienteDto = {
  id: 'c1',
  nombresApellidos: 'Ana Pérez',
  telefono: '+1 4165550123',
  email: null,
  ciudad: 'Toronto',
  tipoIdentificacion: 'PASAPORTE',
  numeroIdentificacion: 'X123',
  createdAt: '',
  updatedAt: '',
};

describe('clienteFormInicial', () => {
  it('cliente nuevo: Colombia por defecto y campos vacíos', () => {
    expect(clienteFormInicial()).toEqual({
      nombresApellidos: '',
      telefono: '+57 ',
      email: '',
      ciudad: '',
      tipoIdentificacion: 'CC',
      numeroIdentificacion: '',
    });
  });

  it('editar: copia el cliente y convierte null en ""', () => {
    expect(clienteFormInicial(cliente)).toEqual({
      nombresApellidos: 'Ana Pérez',
      telefono: '+1 4165550123',
      email: '',
      ciudad: 'Toronto',
      tipoIdentificacion: 'PASAPORTE',
      numeroIdentificacion: 'X123',
    });
  });

  it('editar: normaliza teléfonos viejos sin indicativo a Colombia', () => {
    expect(clienteFormInicial({ ...cliente, telefono: '300 123 4567' }).telefono).toBe(
      '+57 3001234567',
    );
  });
});

describe('clientePayload', () => {
  it('recorta y manda null en opcionales vacíos', () => {
    expect(
      clientePayload({
        nombresApellidos: '  Ana ',
        telefono: '+57 300 ',
        email: '  ',
        ciudad: ' Cali ',
        tipoIdentificacion: 'CC',
        numeroIdentificacion: ' 1 ',
      }),
    ).toEqual({
      nombresApellidos: 'Ana',
      telefono: '+57 300',
      email: null,
      ciudad: 'Cali',
      tipoIdentificacion: 'CC',
      numeroIdentificacion: '1',
    });
  });
});

describe('telefonoParaMostrar', () => {
  it('con indicativo agrega bandera y país', () => {
    expect(telefonoParaMostrar('+57 3001234567')).toEqual({
      bandera: '🇨🇴',
      pais: 'Colombia',
      texto: '+57 3001234567',
    });
  });

  it('sin indicativo no inventa la bandera', () => {
    expect(telefonoParaMostrar('3001234567')).toEqual({
      bandera: '',
      pais: '',
      texto: '3001234567',
    });
  });
});
