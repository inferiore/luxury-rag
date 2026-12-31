import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { SearchQueryDto } from '../../common/dto/search-query.dto';
import { RequireScope } from '../auth/decorators/require-scope.decorator';
import { CotizacionesService } from './cotizaciones.service';
import { EnviarCotizacionDto, UpsertCotizacionDto } from './dto/cotizacion.dto';
import { Cotizacion } from './entities/cotizacion.entity';

@Controller('cotizaciones')
@RequireScope('quotes')
export class CotizacionesController {
  constructor(private readonly cotizacionesService: CotizacionesService) {}

  @Get()
  list(@Query() query: SearchQueryDto): Promise<Cotizacion[]> {
    return this.cotizacionesService.findRecent(query.search);
  }

  @Get(':id')
  findOne(@Param('id', ParseUUIDPipe) id: string): Promise<Cotizacion> {
    return this.cotizacionesService.findById(id);
  }

  @Post()
  create(@Body() dto: UpsertCotizacionDto): Promise<Cotizacion> {
    return this.cotizacionesService.create(dto);
  }

  @Put(':id')
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpsertCotizacionDto,
  ): Promise<Cotizacion> {
    return this.cotizacionesService.update(id, dto);
  }

  @Post(':id/enviar')
  @HttpCode(HttpStatus.OK)
  enviar(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: EnviarCotizacionDto,
  ): Promise<Cotizacion> {
    return this.cotizacionesService.enviar(id, dto);
  }
}
