import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Producto } from './entities/producto.entity';
import { ProductosController } from './productos.controller';
import { ProductosRepository } from './productos.repository';
import { ProductosService } from './productos.service';
import { ProveedoresModule } from '../proveedores/proveedores.module';
import { CatalogoService } from './catalogo/catalogo.service';
import { GithubCatalogPublisher } from './catalogo/github-catalog.publisher';

@Module({
  imports: [TypeOrmModule.forFeature([Producto]), ProveedoresModule],
  controllers: [ProductosController],
  providers: [
    ProductosService,
    ProductosRepository,
    CatalogoService,
    GithubCatalogPublisher,
  ],
  exports: [ProductosService],
})
export class ProductosModule {}
