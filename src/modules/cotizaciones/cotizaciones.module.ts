import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ClientesModule } from '../clientes/clientes.module';
import { ProductosModule } from '../productos/productos.module';
import { CotizacionesController } from './cotizaciones.controller';
import { CotizacionesRepository } from './cotizaciones.repository';
import { CotizacionesService } from './cotizaciones.service';
import { CotizacionItem } from './entities/cotizacion-item.entity';
import { Cotizacion } from './entities/cotizacion.entity';
import { MailModule } from '../mail/mail.module';
import { CotizacionPdfService } from './pdf/cotizacion-pdf.service';
import { CotizacionPdfStorage } from './pdf/cotizacion-pdf.storage';

@Module({
  imports: [
    TypeOrmModule.forFeature([Cotizacion, CotizacionItem]),
    ClientesModule,
    ProductosModule,
    MailModule,
  ],
  controllers: [CotizacionesController],
  providers: [
    CotizacionesService,
    CotizacionesRepository,
    CotizacionPdfService,
    CotizacionPdfStorage,
  ],
  // Spec 14: el módulo de pagos lee cotizaciones y guarda los recibos en la
  // misma carpeta de PDFs.
  exports: [CotizacionesService, CotizacionPdfStorage],
})
export class CotizacionesModule {}
