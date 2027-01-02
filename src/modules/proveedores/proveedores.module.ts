import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ProveedorMovimiento } from './entities/proveedor-movimiento.entity';
import { Proveedor } from './entities/proveedor.entity';
import { ProveedoresController } from './proveedores.controller';
import { ProveedoresRepository } from './proveedores.repository';
import { ProveedoresService } from './proveedores.service';

/**
 * Spec 19. Lee líneas de cotización y pagos con el DataSource (sin importar
 * esos módulos), así tours y cotizaciones pueden importar este módulo para
 * validar el operador sin dependencias circulares.
 */
@Module({
  imports: [TypeOrmModule.forFeature([Proveedor, ProveedorMovimiento])],
  controllers: [ProveedoresController],
  providers: [ProveedoresService, ProveedoresRepository],
  exports: [ProveedoresService],
})
export class ProveedoresModule {}
