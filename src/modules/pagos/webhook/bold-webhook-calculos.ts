import type { ConfirmacionWebhook } from '../pagos.service';
import type { ResultadoEventoBold } from './bold-webhook-evento.entity';

/** Tamaño máximo (caracteres del JSON) del payload guardado. */
export const MAX_PAYLOAD_CHARS = 20_000;
/** Las notificaciones con firma inválida guardan mucho menos (no son de Bold). */
export const MAX_PAYLOAD_INVALIDO_CHARS = 2_000;
export const MAX_DETALLE_CHARS = 500;

export interface DatosEventoBold {
  tipo: string | null;
  eventoId: string | null;
  /** `data.metadata.reference`: el `LNK_…` del enlace de pago. */
  paymentLink: string | null;
}

function texto(value: unknown, max: number): string | null {
  if (typeof value !== 'string' && typeof value !== 'number') return null;
  const s = String(value).trim();
  return s ? s.slice(0, max) : null;
}

function objeto(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

/** Parsea el cuerpo crudo como JSON; `null` si no hay cuerpo o no es JSON. */
export function parsearCuerpo(rawBody: Buffer | undefined): unknown {
  if (!rawBody?.length) return null;
  try {
    return JSON.parse(rawBody.toString('utf8')) as unknown;
  } catch {
    return null;
  }
}

/**
 * Campos que importan de una notificación de Bold
 * (https://developers.bold.co/webhook): `id` y `type` del evento y
 * `data.metadata.reference`, que en los links de pago creados por API es el
 * `payment_link` (`LNK_…`) guardado en `cotizacion_pagos.bold_payment_link`.
 */
export function extraerEventoBold(payload: unknown): DatosEventoBold {
  const raiz = objeto(payload);
  const data = objeto(raiz?.data);
  const metadata = objeto(data?.metadata);
  return {
    tipo: texto(raiz?.type, 50)?.toUpperCase() ?? null,
    eventoId: texto(raiz?.id, 100),
    paymentLink: texto(metadata?.reference, 100),
  };
}

/**
 * Lo que se guarda del payload: el JSON tal cual si es pequeño; si no (o
 * si no era JSON), un objeto `{ truncado: true, inicio }` con el comienzo.
 */
export function recortarPayload(
  payload: unknown,
  rawBody: Buffer | undefined,
  max: number,
): unknown {
  if (payload !== null && payload !== undefined) {
    const json = JSON.stringify(payload);
    if (json.length <= max) return payload;
    return { truncado: true, inicio: json.slice(0, max) };
  }
  if (!rawBody?.length) return null;
  return { noJson: true, inicio: rawBody.toString('utf8').slice(0, max) };
}

const n3 = (n: number) => String(n).padStart(3, '0');

/** Resultado y detalle legible del evento a partir de la reconsulta a Bold. */
export function resumirConfirmacion(
  tipo: string | null,
  r: ConfirmacionWebhook,
): { resultado: ResultadoEventoBold; detalle: string } {
  if (r.estadoPago === 'anulado' && !r.estadoBold) {
    return {
      resultado: 'ignorado',
      detalle: 'El pago está anulado en la app: no se modifica',
    };
  }
  const partes: string[] = [];
  let resultado: ResultadoEventoBold = 'procesado';
  partes.push(
    r.estadoBold
      ? `Bold reporta ${r.estadoBold}`
      : 'Ya estaba pagado (no se reconsultó a Bold)',
  );
  const recibo = r.reciboNumero ? `recibo N.º ${n3(r.reciboNumero)}` : null;
  if (r.confirmado) {
    partes.push(`pago confirmado${recibo ? ` y ${recibo} emitido` : ''}`);
    switch (r.envio?.estado) {
      case 'enviado':
        partes.push(`recibo enviado a ${r.envio.detalle}`);
        break;
      case 'sin-email':
        partes.push('recibo NO enviado: el cliente no tiene email');
        break;
      case 'ya-enviado':
        partes.push('el recibo ya se había enviado');
        break;
      case 'anulado':
        partes.push('recibo anulado: no se envía');
        break;
      case 'error':
        resultado = 'error';
        partes.push(`el envío del recibo falló: ${r.envio.detalle}`);
        break;
    }
  } else if (r.estadoPago === 'pagado') {
    partes.push(`el pago ya estaba pagado${recibo ? ` (${recibo})` : ''}`);
    if (recibo && !r.reciboEnviado) {
      partes.push('recibo sin enviar: envíalo desde el panel de pagos');
    }
  } else if (r.estadoPago === 'vencido') {
    partes.push('enlace vencido');
  } else {
    partes.push(`el pago sigue ${r.estadoPago}`);
    if (tipo === 'SALE_APPROVED') {
      partes.push(
        'Bold aún no lo da por pagado: usa "Verificar pago" más tarde',
      );
    }
  }
  return {
    resultado,
    detalle: partes.join(' · ').slice(0, MAX_DETALLE_CHARS),
  };
}
