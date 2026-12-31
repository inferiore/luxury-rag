import {
  BadGatewayException,
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { BoldPaymentsService } from '../bold-payments/bold-payments.service';
import { hoyEnColombia } from '../cotizaciones/cotizacion-calculos';
import { formatMoney } from '../cotizaciones/cotizacion-email.template';
import { CotizacionesService } from '../cotizaciones/cotizaciones.service';
import type { Cotizacion } from '../cotizaciones/entities/cotizacion.entity';
import { ResendMailer } from '../mail/resend.mailer';
import type { Usuario } from '../usuarios/entities/usuario.entity';
import {
  CrearEnlaceDto,
  EnviarReciboDto,
  RegistrarPagoManualDto,
} from './dto/pagos.dto';
import type {
  CotizacionPago,
  EstadoPago,
  MetodoPago,
} from './entities/cotizacion-pago.entity';
import type { ReciboCaja } from './entities/recibo-caja.entity';
import {
  calcularResumen,
  conceptoRecibo,
  descripcionEnlaceBold,
  fechaPagoAt,
  mapBoldLinkStatus,
  recortarDescripcionBold,
  ResumenPagos,
  validarMontoPago,
} from './pagos-calculos';
import { PagosRepository } from './pagos.repository';
import { buildReciboEmail } from './recibo/recibo-email.template';
import { calendarioParaEmail } from '../cotizaciones/calendario/calendario-email';
import { ReciboPdf, ReciboPdfService } from './recibo/recibo-pdf.service';

export interface ReciboPublico {
  id: string;
  numero: number;
  monto: number;
  totalCotizacion: number;
  saldoPendiente: number;
  concepto: string;
  fecha: string;
  enviadoAt: Date | null;
  enviadoA: string | null;
  anuladoAt: Date | null;
  createdAt: Date;
}

export interface PagoPublico {
  id: string;
  cotizacionId: string;
  metodo: MetodoPago;
  estado: EstadoPago;
  monto: number;
  descripcion: string | null;
  boldPaymentLink: string | null;
  boldUrl: string | null;
  expiresAt: Date | null;
  pagadoAt: Date | null;
  referencia: string | null;
  /** Solo id y nombre: nunca se expone el resto del usuario. */
  creadoPor: { id: string; nombre: string } | null;
  createdAt: Date;
  recibo: ReciboPublico | null;
}

export interface PagosCotizacion {
  cotizacionId: string;
  resumen: ResumenPagos;
  pagos: PagoPublico[];
  /** Solo tras verificar: estado que reportó Bold (ACTIVE, PAID…). */
  estadoBold?: string;
  /**
   * Solo cuando ESTA verificación confirmó el pago: si el recibo quedó
   * enviado al cliente y el motivo legible ("enviado a x@y.com", "el
   * cliente no tiene email", "no se pudo enviar: …").
   */
  reciboEnviado?: boolean;
  envioRecibo?: string;
}

/** Resultado de reconsultar a Bold (verificar y webhook). */
interface SincronizacionBold {
  /** Estado que reportó Bold; null si no se consultó (ya estaba pagado). */
  estadoBold: string | null;
  estadoPago: EstadoPago;
  /** Esta llamada fue la que pasó el pago a `pagado`. */
  confirmado: boolean;
  recibo: ReciboCaja | null;
}

/** Envío automático del recibo tras el webhook (spec 17). */
export interface EnvioAutomatico {
  estado: 'enviado' | 'sin-email' | 'ya-enviado' | 'anulado' | 'error';
  /** Destinatario (enviado / ya-enviado) o mensaje del error. */
  detalle: string | null;
}

export interface ConfirmacionWebhook {
  estadoBold: string | null;
  estadoPago: EstadoPago;
  confirmado: boolean;
  reciboNumero: number | null;
  /** El recibo ya tenía `enviado_at` antes de esta notificación. */
  reciboEnviado: boolean;
  envio: EnvioAutomatico | null;
}

/** Traduce el resultado del envío automático a `reciboEnviado` + motivo legible. */
export function describirEnvioAutomatico(envio: EnvioAutomatico): {
  reciboEnviado: boolean;
  envioRecibo: string;
} {
  switch (envio.estado) {
    case 'enviado':
      return { reciboEnviado: true, envioRecibo: `enviado a ${envio.detalle}` };
    case 'ya-enviado':
      return {
        reciboEnviado: true,
        envioRecibo: `ya se había enviado a ${envio.detalle ?? 'el cliente'}`,
      };
    case 'sin-email':
      return {
        reciboEnviado: false,
        envioRecibo: 'el cliente no tiene email',
      };
    case 'anulado':
      return { reciboEnviado: false, envioRecibo: 'el recibo está anulado' };
    case 'error':
      return {
        reciboEnviado: false,
        envioRecibo: `no se pudo enviar: ${envio.detalle ?? 'error desconocido'}`,
      };
  }
}

export function toReciboPublico(r: ReciboCaja): ReciboPublico {
  return {
    id: r.id,
    numero: r.numero,
    monto: r.monto,
    totalCotizacion: r.totalCotizacion,
    saldoPendiente: r.saldoPendiente,
    concepto: r.concepto,
    fecha: r.fecha,
    enviadoAt: r.enviadoAt,
    enviadoA: r.enviadoA,
    anuladoAt: r.anuladoAt,
    createdAt: r.createdAt,
  };
}

export function toPagoPublico(p: CotizacionPago): PagoPublico {
  return {
    id: p.id,
    cotizacionId: p.cotizacionId,
    metodo: p.metodo,
    estado: p.estado,
    monto: p.monto,
    descripcion: p.descripcion,
    boldPaymentLink: p.boldPaymentLink,
    boldUrl: p.boldUrl,
    expiresAt: p.expiresAt,
    pagadoAt: p.pagadoAt,
    referencia: p.referencia,
    creadoPor: p.creadoPor
      ? { id: p.creadoPor.id, nombre: p.creadoPor.nombre }
      : null,
    createdAt: p.createdAt,
    recibo: p.recibo ? toReciboPublico(p.recibo) : null,
  };
}

/**
 * Pagos de cotizaciones y recibos de caja (spec 14): enlaces de Bold
 * (verificados a demanda o por el webhook, spec 17), pagos manuales, anulación y recibos
 * en PDF guardados en disco y enviados por email.
 */
@Injectable()
export class PagosService {
  private readonly logger = new Logger(PagosService.name);

  constructor(
    private readonly repository: PagosRepository,
    private readonly cotizaciones: CotizacionesService,
    private readonly bold: BoldPaymentsService,
    private readonly reciboPdf: ReciboPdfService,
    private readonly mailer: ResendMailer,
  ) {}

  async estado(cotizacionId: string): Promise<PagosCotizacion> {
    const cotizacion = await this.cotizaciones.findById(cotizacionId);
    return this.estadoDe(cotizacion);
  }

  async crearEnlace(
    cotizacionId: string,
    dto: CrearEnlaceDto,
    usuario?: Usuario,
  ): Promise<PagosCotizacion> {
    if (!this.bold.isEnabled()) {
      throw new ServiceUnavailableException(
        'Los enlaces de pago no están configurados: define BOLD_API_KEY',
      );
    }
    const cotizacion = await this.cotizaciones.findById(cotizacionId);
    const { resumen } = await this.estadoDe(cotizacion);
    this.validarMonto(dto.monto, resumen.saldo);
    const { min, max } = this.bold.amountLimits();
    if (!Number.isInteger(dto.monto) || dto.monto < min || dto.monto > max) {
      throw new BadRequestException(
        `Bold acepta montos enteros entre ${formatMoney(min)} y ${formatMoney(max)} por enlace`,
      );
    }
    const descripcion = dto.descripcion
      ? recortarDescripcionBold(dto.descripcion)
      : descripcionEnlaceBold(cotizacion);

    let link: Awaited<ReturnType<BoldPaymentsService['createPaymentLink']>>;
    try {
      link = await this.bold.createPaymentLink({
        amountCop: dto.monto,
        description: descripcion,
      });
    } catch (error) {
      throw new BadGatewayException(
        `No se pudo crear el enlace en Bold: ${(error as Error).message}`,
      );
    }
    await this.repository.createPago({
      cotizacionId,
      metodo: 'bold',
      estado: 'pendiente',
      monto: dto.monto,
      descripcion,
      boldPaymentLink: link.paymentLink,
      boldUrl: link.url,
      expiresAt: link.expiresAt,
      pagadoAt: null,
      referencia: null,
      creadoPorId: usuario?.id ?? null,
    });
    return this.estadoDe(cotizacion);
  }

  async registrarManual(
    cotizacionId: string,
    dto: RegistrarPagoManualDto,
    usuario?: Usuario,
  ): Promise<PagosCotizacion> {
    const cotizacion = await this.cotizaciones.findById(cotizacionId);
    const { resumen } = await this.estadoDe(cotizacion);
    this.validarMonto(dto.monto, resumen.saldo);
    const hoy = hoyEnColombia();
    if (dto.fecha && dto.fecha > hoy) {
      throw new BadRequestException('La fecha del pago no puede ser futura');
    }
    const pago = await this.repository.createPago({
      cotizacionId,
      metodo: dto.metodo,
      estado: 'pagado',
      monto: dto.monto,
      descripcion: dto.descripcion?.trim() || null,
      boldPaymentLink: null,
      boldUrl: null,
      expiresAt: null,
      pagadoAt: dto.fecha ? fechaPagoAt(dto.fecha) : new Date(),
      referencia: dto.referencia?.trim() || null,
      creadoPorId: usuario?.id ?? null,
    });
    await this.emitirRecibo(pago, cotizacion);
    return this.estadoDe(cotizacion);
  }

  /**
   * Consulta a Bold el estado del enlace. PAID → `pagado` + recibo;
   * EXPIRED → `vencido`. Idempotente: un pago ya `pagado` no vuelve a
   * consultar a Bold ni crea otro recibo (solo lo emite si faltara).
   * Si ESTA llamada es la que pasa el pago a `pagado`, envía el recibo al
   * cliente igual que el webhook (spec 17), de forma síncrona, y la
   * respuesta trae `reciboEnviado` + `envioRecibo`. Una verificación
   * repetida no envía nada.
   */
  async verificar(pagoId: string): Promise<PagosCotizacion> {
    const pago = await this.findPago(pagoId);
    const cotizacion = await this.cotizaciones.findById(pago.cotizacionId);
    const r = await this.sincronizarConBold(pago, cotizacion);
    const envio =
      r.confirmado && r.recibo
        ? describirEnvioAutomatico(
            await this.enviarReciboAutomatico(r.recibo.id),
          )
        : null;
    // El estado se lee después del envío para reflejar `enviado_at`.
    const estado = await this.estadoDe(cotizacion);
    return {
      ...estado,
      ...(r.estadoBold ? { estadoBold: r.estadoBold } : {}),
      ...(envio ?? {}),
    };
  }

  /**
   * Webhook de Bold (spec 17): la notificación solo dispara la misma
   * reconsulta que `verificar` (nunca se confía en su contenido). Si ESTA
   * llamada es la que pasa el pago a `pagado`, envía el recibo al cliente
   * automáticamente (PDF + .ics si hay fechas); así un reintento o una
   * notificación duplicada nunca reenvía nada. No lanza por fallos del
   * envío: quedan en `envio`.
   */
  async confirmarDesdeWebhook(pagoId: string): Promise<ConfirmacionWebhook> {
    const pago = await this.findPago(pagoId);
    if (pago.estado === 'anulado') {
      return {
        estadoBold: null,
        estadoPago: 'anulado',
        confirmado: false,
        reciboNumero: pago.recibo?.numero ?? null,
        reciboEnviado: !!pago.recibo?.enviadoAt,
        envio: null,
      };
    }
    const cotizacion = await this.cotizaciones.findById(pago.cotizacionId);
    const r = await this.sincronizarConBold(pago, cotizacion);
    const envio =
      r.confirmado && r.recibo
        ? await this.enviarReciboAutomatico(r.recibo.id)
        : null;
    return {
      estadoBold: r.estadoBold,
      estadoPago: r.estadoPago,
      confirmado: r.confirmado,
      reciboNumero: r.recibo?.numero ?? null,
      reciboEnviado: !!r.recibo?.enviadoAt,
      envio,
    };
  }

  /**
   * Anula un pago (solo admin, lo controla la ruta). No se borra; si tenía
   * recibo, queda marcado como anulado (el PDF se regenera con el sello
   * ANULADO y ya no se puede enviar). Un enlace de Bold anulado sigue
   * activo en Bold hasta que vence: Bold no expone cómo cancelarlo.
   */
  async anular(pagoId: string): Promise<PagosCotizacion> {
    const pago = await this.findPago(pagoId);
    if (pago.estado !== 'anulado') {
      await this.repository.cambiarEstado(
        pago.id,
        ['pendiente', 'pagado', 'vencido'],
        { estado: 'anulado' },
      );
      if (pago.recibo) {
        await this.repository.anularRecibo(pago.id, new Date());
      }
    }
    return this.estado(pago.cotizacionId);
  }

  async obtenerReciboPdf(reciboId: string): Promise<ReciboPdf> {
    const recibo = await this.findRecibo(reciboId);
    const cotizacion = await this.cotizaciones.findById(recibo.cotizacionId);
    return this.reciboPdf.obtener(recibo, recibo.pago!, cotizacion);
  }

  async enviarRecibo(
    reciboId: string,
    dto: EnviarReciboDto,
  ): Promise<PagosCotizacion> {
    const recibo = await this.findRecibo(reciboId);
    if (recibo.anuladoAt) {
      throw new BadRequestException('El recibo está anulado: no se envía');
    }
    const cotizacion = await this.cotizaciones.findById(recibo.cotizacionId);
    const to = dto.to ?? cotizacion.cliente?.email ?? null;
    if (!to) {
      throw new BadRequestException(
        'El cliente no tiene email registrado: indica un destinatario',
      );
    }
    await this.enviar(recibo, cotizacion, to, dto.cc, !!dto.incluirCalendario);
    return this.estadoDe(cotizacion);
  }

  /**
   * Envío automático tras confirmar un pago por webhook (spec 17) o por
   * "Verificar pago" (spec 14): al email
   * del cliente, con el PDF y el .ics (si hay líneas con fecha). Nunca
   * reenvía un recibo que ya tiene `enviado_at` y nunca lanza: el resultado
   * queda en el registro del evento.
   */
  async enviarReciboAutomatico(reciboId: string): Promise<EnvioAutomatico> {
    try {
      const recibo = await this.findRecibo(reciboId);
      if (recibo.enviadoAt) {
        return { estado: 'ya-enviado', detalle: recibo.enviadoA };
      }
      if (recibo.anuladoAt) return { estado: 'anulado', detalle: null };
      const cotizacion = await this.cotizaciones.findById(recibo.cotizacionId);
      const to = cotizacion.cliente?.email?.trim();
      if (!to) return { estado: 'sin-email', detalle: null };
      await this.enviar(recibo, cotizacion, to, undefined, true);
      return { estado: 'enviado', detalle: to };
    } catch (error) {
      const message = (error as Error).message;
      this.logger.error(
        `No se pudo enviar automáticamente el recibo ${reciboId}: ${message}`,
      );
      return { estado: 'error', detalle: message };
    }
  }

  // ---------------------------------------------------------------- helpers

  /**
   * Núcleo de `verificar` y del webhook: reconsulta a Bold y refleja el
   * estado. El cambio de estado es condicional, así que con llamadas
   * concurrentes solo una obtiene `confirmado: true`.
   */
  private async sincronizarConBold(
    pago: CotizacionPago,
    cotizacion: Cotizacion,
  ): Promise<SincronizacionBold> {
    if (pago.estado === 'pagado') {
      const recibo = await this.emitirRecibo(pago, cotizacion);
      return {
        estadoBold: null,
        estadoPago: 'pagado',
        confirmado: false,
        recibo,
      };
    }
    if (pago.metodo !== 'bold' || !pago.boldPaymentLink) {
      throw new BadRequestException('Solo se verifican enlaces de Bold');
    }
    if (pago.estado === 'anulado') {
      throw new BadRequestException('El pago está anulado');
    }
    if (!this.bold.isEnabled()) {
      throw new ServiceUnavailableException(
        'Los enlaces de pago no están configurados: define BOLD_API_KEY',
      );
    }

    let status: Awaited<
      ReturnType<BoldPaymentsService['getPaymentLinkStatus']>
    >;
    try {
      status = await this.bold.getPaymentLinkStatus(pago.boldPaymentLink);
    } catch (error) {
      throw new BadGatewayException(
        `No se pudo consultar el enlace en Bold: ${(error as Error).message}`,
      );
    }
    const nuevo = mapBoldLinkStatus(status.status);
    if (nuevo === 'pagado') {
      const referencia =
        [status.paymentMethod, status.transactionId]
          .filter(Boolean)
          .join(' · ') || pago.boldPaymentLink;
      const confirmado = await this.repository.cambiarEstado(
        pago.id,
        ['pendiente', 'vencido'],
        {
          estado: 'pagado',
          pagadoAt: new Date(),
          referencia: referencia.slice(0, 200),
        },
      );
      const actualizado = await this.findPago(pago.id);
      if (actualizado.estado !== 'pagado') {
        // Otro proceso lo anuló entre la consulta y el cambio de estado.
        return {
          estadoBold: status.status,
          estadoPago: actualizado.estado,
          confirmado: false,
          recibo: null,
        };
      }
      const recibo = await this.emitirRecibo(actualizado, cotizacion);
      return {
        estadoBold: status.status,
        estadoPago: 'pagado',
        confirmado,
        recibo,
      };
    }
    if (nuevo === 'vencido' && pago.estado === 'pendiente') {
      await this.repository.cambiarEstado(pago.id, ['pendiente'], {
        estado: 'vencido',
      });
      return {
        estadoBold: status.status,
        estadoPago: 'vencido',
        confirmado: false,
        recibo: null,
      };
    }
    return {
      estadoBold: status.status,
      estadoPago: pago.estado,
      confirmado: false,
      recibo: null,
    };
  }

  /** Arma el email del recibo (PDF + .ics opcional), lo envía y lo marca enviado. */
  private async enviar(
    recibo: ReciboCaja,
    cotizacion: Cotizacion,
    to: string,
    cc: string[] | undefined,
    incluirCalendario: boolean,
  ): Promise<void> {
    // Si el PDF no se puede generar no se envía nada ni se marca enviado.
    const pdf = await this.reciboPdf.obtener(recibo, recibo.pago!, cotizacion);
    // Spec 16: recordatorios opcionales del itinerario (sin fechas, no hay .ics).
    const calendario = incluirCalendario
      ? calendarioParaEmail(cotizacion)
      : null;
    await this.mailer.send({
      to,
      cc,
      ...buildReciboEmail(recibo, cotizacion, calendario?.seccion),
      attachments: [
        { filename: pdf.filename, content: pdf.content },
        ...(calendario ? [calendario.adjunto] : []),
      ],
    });
    const destinatarios = [to, ...(cc ?? [])].join(', ').slice(0, 500);
    await this.repository.markReciboSent(recibo.id, destinatarios, new Date());
  }

  private async estadoDe(cotizacion: Cotizacion): Promise<PagosCotizacion> {
    const pagos = await this.repository.findByCotizacion(cotizacion.id);
    return {
      cotizacionId: cotizacion.id,
      resumen: calcularResumen(cotizacion.total, pagos),
      pagos: pagos.map(toPagoPublico),
    };
  }

  private validarMonto(monto: number, saldo: number): void {
    const error = validarMontoPago(monto, saldo);
    if (error) throw new BadRequestException(error);
  }

  private async findPago(id: string): Promise<CotizacionPago> {
    const pago = await this.repository.findPagoById(id);
    if (!pago) throw new NotFoundException(`Pago ${id} no existe`);
    return pago;
  }

  private async findRecibo(id: string): Promise<ReciboCaja> {
    const recibo = await this.repository.findReciboById(id);
    if (!recibo?.pago) throw new NotFoundException(`Recibo ${id} no existe`);
    return recibo;
  }

  /** Emite (una sola vez) el recibo de un pago confirmado. */
  private async emitirRecibo(
    pago: CotizacionPago,
    cotizacion: Cotizacion,
  ): Promise<ReciboCaja> {
    if (pago.recibo) return pago.recibo;
    const pagos = await this.repository.findByCotizacion(cotizacion.id);
    const resumen = calcularResumen(cotizacion.total, pagos);
    const recibo = await this.repository.createRecibo({
      pagoId: pago.id,
      cotizacionId: cotizacion.id,
      monto: pago.monto,
      totalCotizacion: resumen.total,
      saldoPendiente: Math.max(0, resumen.saldo),
      concepto: conceptoRecibo(pago, cotizacion, resumen.saldo),
      fecha: hoyEnColombia(pago.pagadoAt ?? new Date()),
    });
    this.logger.log(
      `Recibo N.º ${recibo.numero} emitido para el pago ${pago.id}`,
    );
    return recibo;
  }
}
