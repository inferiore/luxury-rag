import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Query,
} from '@nestjs/common';
import { RequireScope } from '../auth/decorators/require-scope.decorator';
import { SearchProductosQueryDto, UpdateProductoDto } from './dto/producto.dto';
import { Producto } from './entities/producto.entity';
import { ProductosService } from './productos.service';

@Controller('productos')
@RequireScope('quotes')
export class ProductosController {
  constructor(private readonly productosService: ProductosService) {}

  @Get()
  search(@Query() query: SearchProductosQueryDto): Promise<Producto[]> {
    return this.productosService.search(query.search, query.destino);
  }

  @Get(':id')
  findOne(@Param('id', ParseUUIDPipe) id: string): Promise<Producto> {
    return this.productosService.findById(id);
  }

  @Patch(':id')
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateProductoDto,
  ): Promise<Producto> {
    return this.productosService.update(id, dto);
  }
}
