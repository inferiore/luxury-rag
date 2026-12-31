import {
  BadGatewayException,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export const RESEND_API_URL = 'https://api.resend.com/emails';
const RESEND_TIMEOUT_MS = 15_000;

export interface MailAttachment {
  filename: string;
  content: Buffer;
  /** MIME explícito (p. ej. `text/calendar` para el .ics); si falta, Resend lo deduce del nombre. */
  contentType?: string;
}

export interface MailMessage {
  to: string;
  cc?: string[];
  subject: string;
  html: string;
  text: string;
  attachments?: MailAttachment[];
}

/**
 * "a@x.com, b@y.com" → ["a@x.com", "b@y.com"]: separa por coma, recorta
 * espacios y descarta vacíos (QUOTES_EMAIL_REPLY_TO / QUOTES_EMAIL_BCC).
 */
export function parseEmailList(value: string | null | undefined): string[] {
  return (value ?? '')
    .split(',')
    .map((email) => email.trim())
    .filter(Boolean);
}

/** Cliente mínimo de la API HTTP de Resend (spec 12), sin SDK. */
@Injectable()
export class ResendMailer {
  constructor(private readonly config: ConfigService) {}

  isConfigured(): boolean {
    return Boolean(
      this.config.get<string>('resend.apiKey') &&
      this.config.get<string>('resend.from'),
    );
  }

  async send(message: MailMessage): Promise<{ id: string }> {
    const apiKey = this.config.get<string>('resend.apiKey');
    const from = this.config.get<string>('resend.from');
    if (!apiKey || !from) {
      throw new ServiceUnavailableException(
        'El envío de emails no está configurado: define RESEND_API_KEY y QUOTES_EMAIL_FROM',
      );
    }
    const replyTo = parseEmailList(this.config.get<string>('resend.replyTo'));
    const bcc = parseEmailList(this.config.get<string>('resend.bcc'));

    const payload: Record<string, unknown> = {
      from,
      to: [message.to],
      subject: message.subject,
      html: message.html,
      text: message.text,
    };
    if (message.cc?.length) payload.cc = message.cc;
    if (bcc.length) payload.bcc = bcc;
    if (replyTo.length) payload.reply_to = replyTo;
    if (message.attachments?.length) {
      // Resend recibe el contenido de cada adjunto en base64.
      payload.attachments = message.attachments.map((a) => ({
        filename: a.filename,
        content: a.content.toString('base64'),
        ...(a.contentType ? { content_type: a.contentType } : {}),
      }));
    }

    let response: Response;
    try {
      response = await fetch(RESEND_API_URL, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(RESEND_TIMEOUT_MS),
      });
    } catch (error) {
      throw new BadGatewayException(
        `No se pudo conectar con Resend: ${(error as Error).message}`,
      );
    }

    if (!response.ok) {
      let detail = '';
      try {
        const body = (await response.json()) as { message?: string };
        detail = body?.message ?? '';
      } catch {
        // respuesta sin JSON: se reporta solo el status
      }
      throw new BadGatewayException(
        `Resend rechazó el envío (${response.status})${detail ? `: ${detail}` : ''}`,
      );
    }

    return (await response.json()) as { id: string };
  }
}
