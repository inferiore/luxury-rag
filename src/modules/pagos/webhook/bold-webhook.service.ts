import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { QueryFailedError } from 'typeorm';
import type { Paginated } from '../../clientes/clientes.service';
import { PagosRepository } from '../pagos.repository';
import { PagosService } from '../pagos.service';
import {
  DatosEventoBold,
  extraerEventoBold,
  MAX_DETALLE_CHARS,
  MAX_PAYLOAD_CHARS,
  MAX_PAYLOAD_INVALIDO_CHARS,
  parsearCuerpo,
  recortarPayload,
  resumirConfirmacion,
} from './bold-webhook-calculos';
import type {
  BoldWebhookEvento,
  ResultadoEventoBold,
} from './bold-webhook-evento.entity';
import { BoldWebhookRepository } from './bold-webhook.repository';
import { verificarFirmaBold } from './bold-signature';

/** Lo que llega a `POST /webhooks/bold`. */
export interface NotificacionBold {
  /** Cuerpo CRUDO (`req.rawBody`): sobre él se calcula la firma. */
  rawBody: Buffer | undefined;
  /** Cabecera `x-bold-signature`. */
  firma: string | undefined;
  contentType?: string;
}

export interface RecepcionBold {
  /** `false` → 401 (firma inválida, ausente o secreto sin configurar). */
  aceptado: boolean;
  eventoId: string | null;
  duplicado: boolean;
  motivo?: string;
  /**
   * Procesamiento en segundo plano (reconsulta a Bold, recibo y email). El
   * controlador NO lo espera: Bold exige la respuesta en ≤ 2 s. Nunca
   * rechaza: los errores quedan en el evento.
   */
  procesamiento?: Promise<void>;
}

export interface EventoBoldPublico {
  id: string;
  recibidoAt: Date;
  tipo: string | null;
  eventoId: string | null;
  paymentLink: string | null;
  firmaValida: boolean;
  resultado: ResultadoEventoBold;
  detalle: string | null;
  pagoId: string | null;
  payload: unknown;
}

export function toEventoBoldPublico(e: BoldWebhookEvento): EventoBoldPublico {
  return {
    id: e.id,
    recibidoAt: e.recibidoAt,
    tipo: e.tipo,
    eventoId: e.eventoId,
    paymentLink: e.paymentLink,
    firmaValida: e.firmaValida,
    resultado: e.resultado,
    detalle: e.detalle,
    pagoId: e.pagoId,
    payload: e.payload,
  };
}

/**
 * Webhook de Bold (spec 17): verifica la firma, registra cada notificación,
 * deduplica por id de evento y, en segundo plano, reconsulta a Bold el
 * estado del enlace (nunca confía en el payload) con la misma lógica que
 * "Verificar pago". Si así se confirma el pago, envía el recibo al cliente.
 */
@Injectable()
export class BoldWebhookService {
  private readonly logger = new Logger(BoldWebhookService.name);

  constructor(
    private readonly repository: BoldWebhookRepository,
    private readonly pagosRepository: PagosRepository,
    private readonly pagos: PagosService,
    private readonly config: ConfigService,
  ) {}

  async recibir(notificacion: NotificacionBold): Promise<RecepcionBold> {
    const { rawBody, firma } = notificacion;
    const secret = this.config.get<string>('boldPayments.webhookSecret');
    const payload = parsearCuerpo(rawBody);
    const datos = extraerEventoBold(payload);

    if (!secret || !verificarFirmaBold(rawBody, firma, secret)) {
      const motivo = !secret
        ? 'BOLD_WEBHOOK_SECRET no está configurado: se rechazan todas las notificaciones'
        : !rawBody?.length
          ? `Sin cuerpo crudo (content-type: ${notificacion.contentType ?? 'ninguno'})`
          : !firma
            ? 'Falta la cabecera x-bold-signature'
            : 'Firma inválida';
      if (secret) this.logger.warn(`Webhook de Bold rechazado: ${motivo}`);
      else this.logger.error(`Webhook de Bold rechazado: ${motivo}`);
      const eventoId = await this.registrarRechazo(
        datos,
        motivo,
        payload,
        rawBody,
      );
      return { aceptado: false, eventoId, duplicado: false, motivo };
    }

    if (datos.eventoId) {
      const existente = await this.repository.findByEventoId(datos.eventoId);
      if (existente) return this.duplicado(existente, datos);
    }

    let evento: BoldWebhookEvento;
    try {
      evento = await this.repository.create({
        tipo: datos.tipo,
        eventoId: datos.eventoId,
        paymentLink: datos.paymentLink,
        firmaValida: true,
        resultado: 'pendiente',
        detalle: payload === null ? 'El cuerpo no es JSON' : null,
        pagoId: null,
        payload: recortarPayload(payload, rawBody, MAX_PAYLOAD_CHARS),
      });
    } catch (error) {
      // Dos entregas simultáneas del mismo evento: gana la primera.
      if (error instanceof QueryFailedError && datos.eventoId) {
        const existente = await this.repository.findByEventoId(datos.eventoId);
        if (existente) return this.duplicado(existente, datos);
      }
      throw error; // 500 → Bold reintenta
    }

    return {
      aceptado: true,
      eventoId: evento.id,
      duplicado: false,
      procesamiento: this.procesarSeguro(evento.id, datos),
    };
  }

  async listar(filtros: {
    page: number;
    limit: number;
    pagoId?: string;
  }): Promise<Paginated<EventoBoldPublico>> {
    const { items, total } = await this.repository.findPaginated(filtros);
    return {
      items: items.map(toEventoBoldPublico),
      total,
      page: filtros.page,
      limit: filtros.limit,
      totalPages: Math.max(1, Math.ceil(total / filtros.limit)),
    };
  }

  // ---------------------------------------------------------------- helpers

  /**
   * Repetición de un evento ya registrado: no se vuelve a procesar, salvo
   * que el intento anterior terminara en error (el procesamiento es
   * idempotente y nunca reenvía un recibo).
   */
  private duplicado(
    existente: BoldWebhookEvento,
    datos: DatosEventoBold,
  ): RecepcionBold {
    if (existente.resultado !== 'error') {
      return { aceptado: true, eventoId: existente.id, duplicado: true };
    }
    return {
      aceptado: true,
      eventoId: existente.id,
      duplicado: true,
      procesamiento: this.procesarSeguro(existente.id, datos),
    };
  }

  /** Registra una notificación rechazada; si falla el registro, solo se loguea. */
  private async registrarRechazo(
    datos: DatosEventoBold,
    motivo: string,
    payload: unknown,
    rawBody: Buffer | undefined,
  ): Promise<string | null> {
    try {
      const evento = await this.repository.create({
        tipo: datos.tipo,
        // Nunca el id que dice traer: no debe bloquear al evento real.
        eventoId: null,
        paymentLink: datos.paymentLink,
        firmaValida: false,
        resultado: 'ignorado',
        detalle: motivo.slice(0, MAX_DETALLE_CHARS),
        pagoId: null,
        payload: recortarPayload(payload, rawBody, MAX_PAYLOAD_INVALIDO_CHARS),
      });
      return evento.id;
    } catch (error) {
      this.logger.error(
        `No se pudo registrar la notificación rechazada: ${(error as Error).message}`,
      );
      return null;
    }
  }

  private procesarSeguro(id: string, datos: DatosEventoBold): Promise<void> {
    return this.procesar(id, datos).catch(async (error: Error) => {
      this.logger.error(
        `Error procesando el webhook de Bold ${id}: ${error.message}`,
      );
      await this.repository
        .actualizar(id, {
          resultado: 'error',
          detalle: error.message.slice(0, MAX_DETALLE_CHARS),
        })
        .catch((e: Error) =>
          this.logger.error(`No se pudo registrar el error: ${e.message}`),
        );
    });
  }

  private async procesar(id: string, datos: DatosEventoBold): Promise<void> {
    if (!datos.paymentLink) {
      await this.repository.actualizar(id, {
        resultado: 'ignorado',
        detalle:
          'El evento no trae data.metadata.reference (id del enlace LNK_…)',
      });
      return;
    }
    const pago = await this.pagosRepository.findPagoByBoldPaymentLink(
      datos.paymentLink,
    );
    if (!pago) {
      await this.repository.actualizar(id, {
        resultado: 'ignorado',
        detalle: `Ningún pago de la app tiene el enlace ${datos.paymentLink}`,
      });
      return;
    }
    if (datos.tipo === 'VOID_APPROVED') {
      await this.repository.actualizar(id, {
        resultado: 'ignorado',
        pagoId: pago.id,
        detalle:
          'Bold aprobó la anulación de la venta: revisa el pago y anúlalo a mano si corresponde (no se cambia automáticamente)',
      });
      return;
    }
    // Se guarda el pago antes de reconsultar: si algo falla, el evento ya
    // queda asociado.
    await this.repository.actualizar(id, {
      resultado: 'pendiente',
      detalle: null,
      pagoId: pago.id,
    });
    const confirmacion = await this.pagos.confirmarDesdeWebhook(pago.id);
    const { resultado, detalle } = resumirConfirmacion(
      datos.tipo,
      confirmacion,
    );
    await this.repository.actualizar(id, {
      resultado,
      detalle,
      pagoId: pago.id,
    });
    this.logger.log(`Webhook de Bold ${id} (${datos.tipo}): ${detalle}`);
  }
}
