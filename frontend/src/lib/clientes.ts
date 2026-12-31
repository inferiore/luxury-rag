import type { ClienteDto, CreateClientePayload } from '../api/cotizaciones-types';
import { PAIS_POR_DEFECTO, formatTelefono, parseTelefono } from './paises';

/**
 * Estado inicial del formulario de cliente. Al editar, el teléfono se
 * normaliza a "+<indicativo> <número>" (los teléfonos viejos sin indicativo
 * quedan como Colombia para que el asesor lo confirme o lo cambie).
 */
export function clienteFormInicial(initial?: ClienteDto | null): CreateClientePayload {
  if (!initial) {
    return {
      nombresApellidos: '',
      telefono: formatTelefono(PAIS_POR_DEFECTO, ''),
      email: '',
      ciudad: '',
      tipoIdentificacion: 'CC',
      numeroIdentificacion: '',
    };
  }
  const { pais, numero } = parseTelefono(initial.telefono);
  return {
    nombresApellidos: initial.nombresApellidos,
    telefono: formatTelefono(pais, numero),
    email: initial.email ?? '',
    ciudad: initial.ciudad ?? '',
    tipoIdentificacion: initial.tipoIdentificacion,
    numeroIdentificacion: initial.numeroIdentificacion,
  };
}

/** Payload para el backend: recorta textos y manda null en opcionales vacíos. */
export function clientePayload(form: CreateClientePayload): CreateClientePayload {
  const opcional = (v: string | null | undefined) => (v?.trim() ? v.trim() : null);
  return {
    nombresApellidos: form.nombresApellidos.trim(),
    telefono: form.telefono.trim(),
    email: opcional(form.email),
    ciudad: opcional(form.ciudad),
    tipoIdentificacion: form.tipoIdentificacion,
    numeroIdentificacion: form.numeroIdentificacion.trim(),
  };
}

/** Bandera del país y teléfono tal cual, para tablas y tarjetas. */
export function telefonoParaMostrar(telefono: string): { bandera: string; pais: string; texto: string } {
  const { pais } = parseTelefono(telefono);
  const conIndicativo = /^\s*\+/.test(telefono);
  return {
    bandera: conIndicativo ? pais.bandera : '',
    pais: conIndicativo ? pais.nombre : '',
    texto: telefono,
  };
}
