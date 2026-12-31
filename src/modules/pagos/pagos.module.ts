import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BoldPaymentsModule } from '../bold-payments/bold-payments.module';
import { CotizacionesModule } from '../cotizaciones/cotizaciones.module';
import { MailModule } from '../mail/mail.module';
import { CotizacionPago } from './entities/cotizacion-pago.entity';
import { ReciboCaja } from './entities/recibo-caja.entity';
import { PagosController } from './pagos.controller';
import { PagosRepository } from './pagos.repository';
import { PagosService } from './pagos.service';
import { ReciboPdfService } from './recibo/recibo-pdf.service';

/** Spec 14: enlaces de pago Bold, pagos manuales y recibos de caja. */
@Module({
  imports: [
    TypeOrmModule.forFeature([CotizacionPago, ReciboCaja]),
    CotizacionesModule,
    BoldPaymentsModule,
    MailModule,
  ],
  controllers: [PagosController],
  providers: [PagosService, PagosRepository, ReciboPdfService],
})
export class PagosModule {}
