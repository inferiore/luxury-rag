import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Producto } from './entities/producto.entity';
import { ProductosController } from './productos.controller';
import { ProductosRepository } from './productos.repository';
import { ProductosService } from './productos.service';
import { ProveedoresModule } from '../proveedores/proveedores.module';
import { CatalogoService } from './catalogo/catalogo.service';
import { CatalogoArchivoPublisher } from './catalogo/catalogo-archivo.publisher';
import { CatalogoPublicacion } from './catalogo/catalogo-publicacion.entity';
import { CatalogoPublicacionesRepository } from './catalogo/catalogo-publicaciones.repository';

@Module({
  imports: [
    TypeOrmModule.forFeature([Producto, CatalogoPublicacion]),
    ProveedoresModule,
  ],
  controllers: [ProductosController],
  providers: [
    ProductosService,
    ProductosRepository,
    CatalogoService,
    CatalogoArchivoPublisher,
    CatalogoPublicacionesRepository,
  ],
  exports: [ProductosService],
})
export class ProductosModule {}
