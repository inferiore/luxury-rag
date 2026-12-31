import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ClientesModule } from '../clientes/clientes.module';
import { ProductosModule } from '../productos/productos.module';
import { CotizacionesController } from './cotizaciones.controller';
import { CotizacionesRepository } from './cotizaciones.repository';
import { CotizacionesService } from './cotizaciones.service';
import { CotizacionItem } from './entities/cotizacion-item.entity';
import { Cotizacion } from './entities/cotizacion.entity';
import { ResendMailer } from './resend.mailer';

@Module({
  imports: [
    TypeOrmModule.forFeature([Cotizacion, CotizacionItem]),
    ClientesModule,
    ProductosModule,
  ],
  controllers: [CotizacionesController],
  providers: [CotizacionesService, CotizacionesRepository, ResendMailer],
})
export class CotizacionesModule {}
