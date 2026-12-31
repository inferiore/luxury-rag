import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BoldPaymentsModule } from '../bold-payments/bold-payments.module';
import { CotizacionesModule } from '../cotizaciones/cotizaciones.module';
import { MailModule } from '../mail/mail.module';
import { UsuariosModule } from '../usuarios/usuarios.module';
import { CotizacionPago } from './entities/cotizacion-pago.entity';
import { ReciboCaja } from './entities/recibo-caja.entity';
import { PagosController } from './pagos.controller';
import { PagosRepository } from './pagos.repository';
import { PagosService } from './pagos.service';
import { ReciboPdfService } from './recibo/recibo-pdf.service';
import { BoldWebhookEvento } from './webhook/bold-webhook-evento.entity';
import { BoldWebhookController } from './webhook/bold-webhook.controller';
import { BoldWebhookRepository } from './webhook/bold-webhook.repository';
import { BoldWebhookService } from './webhook/bold-webhook.service';

/** Spec 14: enlaces de pago Bold, pagos manuales y recibos de caja; spec 17: webhook de Bold. */
@Module({
  imports: [
    TypeOrmModule.forFeature([CotizacionPago, ReciboCaja, BoldWebhookEvento]),
    CotizacionesModule,
    BoldPaymentsModule,
    MailModule,
    // Spec 18: firma de quien registró el pago, para el recibo.
    UsuariosModule,
  ],
  controllers: [PagosController, BoldWebhookController],
  providers: [
    PagosService,
    PagosRepository,
    ReciboPdfService,
    BoldWebhookService,
    BoldWebhookRepository,
  ],
})
export class PagosModule {}
