import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export interface CreatePaymentLinkParams {
  description?: string | null;
  amountCop: number;
}

export interface PaymentLinkResult {
  url: string;
  paymentLink: string;
  /** Vencimiento que se le pidió a Bold (BOLD_LINK_EXPIRATION_HOURS). */
  expiresAt: Date;
}

/** Montos permitidos por enlace (BOLD_MIN_AMOUNT_COP / BOLD_MAX_AMOUNT_COP). */
export interface BoldAmountLimits {
  min: number;
  max: number;
}

/**
 * Estado de un enlace según `GET /online/link/v1/{payment_link}`. Bold
 * documenta `ACTIVE`, `PROCESSING`, `PAID` y `EXPIRED`; se deja como string
 * para no romper si agrega otros (ver `mapBoldLinkStatus` en el módulo pagos).
 */
export interface PaymentLinkStatus {
  status: string;
  transactionId: string | null;
  paymentMethod: string | null;
  total: number | null;
}

interface BoldLinkDetail {
  status?: string;
  transaction_id?: string | null;
  payment_method?: string | null;
  total?: number | null;
}

/** Ids de enlace de Bold: `LNK_...` (se valida antes de ponerlo en la URL). */
const PAYMENT_LINK_ID = /^[A-Za-z0-9_-]{1,100}$/;

interface BoldCreateLinkResponse {
  payload: { payment_link: string; url: string };
  errors: unknown[];
}

const BOLD_TIMEOUT_MS = 15_000;
const NANOSECONDS_PER_HOUR = 60 * 60 * 1_000_000_000;

/**
 * Cliente HTTP hacia la API de Links de Pago de Bold
 * (https://developers.bold.co/pagos-en-linea/api-integration). Mismo patrón
 * que `OllamaProvider`/`OpenAiCompatibleProvider`: fetch nativo,
 * AbortController para timeout, tipos locales de respuesta. Ver spec
 * `11-bold-payment-links.md`.
 *
 * `amount_type`/`currency` quedan fijos server-side (`CLOSE`/`COP`) — el
 * modelo nunca los controla, solo `description`/`amountCop`. El guardrail de
 * monto en `validateGuardrails` corre SIEMPRE antes de cualquier llamada
 * HTTP: es la barrera de seguridad real contra un monto manipulado vía
 * prompt injection, el JSON Schema que ve el modelo (ver
 * `create-payment-link.tool.ts`) es solo una sugerencia de forma.
 *
 * `description` es opcional (igual que en la API de Bold) — este endpoint no
 * es para un cliente final pidiendo pagar un tour del catálogo, es un atajo
 * interno: quien pide el link ya indica el monto directamente en su mensaje,
 * no hace falta validar ni exigir una descripción (spec 11, corrección
 * post-aprobación 2026-09-01).
 */
@Injectable()
export class BoldPaymentsService {
  private readonly logger = new Logger(BoldPaymentsService.name);

  constructor(private readonly configService: ConfigService) {
    if (!this.isEnabled()) {
      this.logger.warn(
        'BOLD_API_KEY no configurada — herramienta de pago deshabilitada',
      );
    }
  }

  isEnabled(): boolean {
    return !!this.configService.get<string>('boldPayments.apiKey');
  }

  async createPaymentLink(
    params: CreatePaymentLinkParams,
  ): Promise<PaymentLinkResult> {
    this.validateGuardrails(params);

    const apiKey = this.configService.get<string>('boldPayments.apiKey');
    const baseUrl = this.configService.get<string>('boldPayments.baseUrl');
    const expirationHours =
      this.configService.get<number>('boldPayments.linkExpirationHours') ?? 24;

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), BOLD_TIMEOUT_MS);

    let response: Response;
    try {
      response = await fetch(`${baseUrl}/online/link/v1`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `x-api-key ${apiKey}`,
        },
        body: JSON.stringify({
          amount_type: 'CLOSE',
          amount: { currency: 'COP', total_amount: params.amountCop },
          ...(params.description ? { description: params.description } : {}),
          expiration_date:
            Date.now() * 1_000_000 + expirationHours * NANOSECONDS_PER_HOUR,
        }),
        signal: controller.signal,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      throw new Error(`No se pudo conectar con Bold (${baseUrl}): ${message}`);
    } finally {
      clearTimeout(timeout);
    }

    if (!response.ok) {
      const body = await response.text();
      throw new Error(
        `Bold /online/link/v1 respondió ${response.status}: ${body}`,
      );
    }

    const data = (await response.json()) as BoldCreateLinkResponse;
    if (data.errors?.length) {
      throw new Error(`Bold devolvió errores: ${JSON.stringify(data.errors)}`);
    }

    return {
      url: data.payload.url,
      paymentLink: data.payload.payment_link,
      expiresAt: new Date(Date.now() + expirationHours * 60 * 60 * 1000),
    };
  }

  /**
   * Consulta el estado de un enlace (`GET /online/link/v1/{payment_link}`).
   * La documentación muestra la respuesta sin el envoltorio
   * `{ payload, errors }` que usa la creación; se aceptan ambas formas.
   */
  async getPaymentLinkStatus(paymentLink: string): Promise<PaymentLinkStatus> {
    if (!PAYMENT_LINK_ID.test(paymentLink)) {
      throw new Error(`Identificador de enlace Bold inválido: ${paymentLink}`);
    }
    const apiKey = this.configService.get<string>('boldPayments.apiKey');
    const baseUrl = this.configService.get<string>('boldPayments.baseUrl');

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), BOLD_TIMEOUT_MS);
    let response: Response;
    try {
      response = await fetch(`${baseUrl}/online/link/v1/${paymentLink}`, {
        method: 'GET',
        headers: { Authorization: `x-api-key ${apiKey}` },
        signal: controller.signal,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      throw new Error(`No se pudo conectar con Bold (${baseUrl}): ${message}`);
    } finally {
      clearTimeout(timeout);
    }

    if (!response.ok) {
      const body = await response.text();
      throw new Error(
        `Bold /online/link/v1/${paymentLink} respondió ${response.status}: ${body}`,
      );
    }

    const raw = (await response.json()) as
      | (BoldLinkDetail & { payload?: BoldLinkDetail; errors?: unknown[] })
      | null;
    if (raw?.errors?.length) {
      throw new Error(`Bold devolvió errores: ${JSON.stringify(raw.errors)}`);
    }
    const detail: BoldLinkDetail = raw?.payload ?? raw ?? {};
    if (typeof detail.status !== 'string' || !detail.status) {
      throw new Error('Bold no devolvió el estado del enlace');
    }
    return {
      status: detail.status.toUpperCase(),
      transactionId: detail.transaction_id ?? null,
      paymentMethod: detail.payment_method ?? null,
      total: typeof detail.total === 'number' ? detail.total : null,
    };
  }

  /** Montos mínimo y máximo por enlace. */
  amountLimits(): BoldAmountLimits {
    return {
      min: this.configService.get<number>('boldPayments.minAmountCop') ?? 1_000,
      max:
        this.configService.get<number>('boldPayments.maxAmountCop') ??
        30_000_000,
    };
  }

  private validateGuardrails(params: CreatePaymentLinkParams): void {
    const { min, max } = this.amountLimits();

    if (
      !Number.isInteger(params.amountCop) ||
      params.amountCop < min ||
      params.amountCop > max
    ) {
      throw new Error(`El monto debe ser un entero entre ${min} y ${max} COP`);
    }
  }
}
