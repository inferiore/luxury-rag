import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { Roles } from '../auth/decorators/roles.decorator';
import type { Paginated } from '../clientes/clientes.service';
import {
  CreateProductoDto,
  ListProductosQueryDto,
  SearchProductosQueryDto,
  UpdateProductoDto,
} from './dto/producto.dto';
import { Producto } from './entities/producto.entity';
import { ProductosService } from './productos.service';

/**
 * Tours/productos (spec 12 y 15). Leer: cualquier usuario con sesión.
 * Crear y editar: solo admin. No hay borrado: "eliminar" es desactivar
 * (`activo=false`), porque las líneas de cotización los referencian.
 */
@Controller('productos')
export class ProductosController {
  constructor(private readonly productosService: ProductosService) {}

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
