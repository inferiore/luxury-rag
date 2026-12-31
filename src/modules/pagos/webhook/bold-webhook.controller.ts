import {
  Controller,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Post,
  Query,
  Req,
  UnauthorizedException,
} from '@nestjs/common';
import type { RawBodyRequest } from '@nestjs/common';
import type { Request } from 'express';
import { Public } from '../../auth/decorators/public.decorator';
import { Roles } from '../../auth/decorators/roles.decorator';
import type { Paginated } from '../../clientes/clientes.service';
import { BOLD_SIGNATURE_HEADER } from './bold-signature';
import { ListEventosBoldQueryDto } from './bold-webhook.dto';
import { BoldWebhookService, EventoBoldPublico } from './bold-webhook.service';

/**
 * Spec 17. `POST /webhooks/bold` es público (lo llama Bold, sin sesión) y se
 * protege con la firma `x-bold-signature`. La lista de eventos es solo admin.
 */
@Controller('webhooks/bold')
export class BoldWebhookController {
  constructor(private readonly webhook: BoldWebhookService) {}

  @Post()
  @Public()
  @HttpCode(HttpStatus.OK)
  async recibir(
    @Req() req: RawBodyRequest<Request>,
    @Headers(BOLD_SIGNATURE_HEADER) firma?: string,
    @Headers('content-type') contentType?: string,
  ): Promise<{ ok: true; duplicado: boolean }> {
    const r = await this.webhook.recibir({
      rawBody: req.rawBody,
      firma,
      contentType,
    });
    if (!r.aceptado) throw new UnauthorizedException('Firma inválida');
    // El procesamiento sigue en segundo plano: se responde ya (Bold ≤ 2 s).
    return { ok: true, duplicado: r.duplicado };
  }

  @Get('eventos')
  @Roles('admin')
  listar(
    @Query() query: ListEventosBoldQueryDto,
  ): Promise<Paginated<EventoBoldPublico>> {
    return this.webhook.listar(query);
  }
}
