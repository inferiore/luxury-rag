import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import type { Usuario } from '../usuarios/entities/usuario.entity';
import type { Paginated } from '../clientes/clientes.service';
import {
  CreateProductoDto,
  ListProductosQueryDto,
  SearchProductosQueryDto,
  UpdateProductoDto,
} from './dto/producto.dto';
import { Producto } from './entities/producto.entity';
import { ProductosService } from './productos.service';
import type { Catalog } from '../../database/seeds/catalogo.types';
import type {
  CatalogoEstado,
  CatalogoPublicado,
} from './catalogo/catalogo.service';
import { CatalogoService } from './catalogo/catalogo.service';

/**
 * Tours/productos (spec 12 y 15). Leer: cualquier usuario con sesión.
 * Crear y editar: solo admin. No hay borrado: "eliminar" es desactivar
 * (`activo=false`), porque las líneas de cotización los referencian.
 */
@Controller('productos')
export class ProductosController {
  constructor(
    private readonly productosService: ProductosService,
    private readonly catalogoService: CatalogoService,
  ) {}

  /** Buscador de Cotizaciones: solo activos, máx. 20. */
  @Get()
  search(@Query() query: SearchProductosQueryDto): Promise<Producto[]> {
    return this.productosService.search(query.search, query.destino);
  }

  // Las rutas fijas van antes de ':id' para no tomarse como un id.
  @Get('admin/listado')
  list(@Query() query: ListProductosQueryDto): Promise<Paginated<Producto>> {
    return this.productosService.list(query);
  }

  @Get('destinos')
  destinos(): Promise<string[]> {
    return this.productosService.destinos();
  }

  /** Spec 20: vista previa / descarga del catálogo público (solo tours activos). */
  @Get('catalogo.json')
  @Roles('admin')
  catalogo(): Promise<Catalog> {
    return this.catalogoService.generar();
  }

  /** Spec 20: ¿se puede publicar (carpeta compartida)? y última publicación. */
  @Get('catalogo/estado')
  @Roles('admin')
  catalogoEstado(): Promise<CatalogoEstado> {
    return this.catalogoService.estado();
  }

  /** Spec 20: escribe catalogo.json en la carpeta compartida con el sitio si cambió. */
  @Post('catalogo/publicar')
  @Roles('admin')
  @HttpCode(200)
  publicarCatalogo(
    @CurrentUser() usuario: Usuario,
  ): Promise<CatalogoPublicado> {
    return this.catalogoService.publicar(usuario);
  }

  @Get(':id')
  findOne(@Param('id', ParseUUIDPipe) id: string): Promise<Producto> {
    return this.productosService.findById(id);
  }

  @Post()
  @Roles('admin')
  create(@Body() dto: CreateProductoDto): Promise<Producto> {
    return this.productosService.create(dto);
  }

  @Patch(':id')
  @Roles('admin')
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateProductoDto,
  ): Promise<Producto> {
    return this.productosService.update(id, dto);
  }
}
