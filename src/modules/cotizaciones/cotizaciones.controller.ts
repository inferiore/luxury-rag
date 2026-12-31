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
  StreamableFile,
} from '@nestjs/common';
import { SearchQueryDto } from '../../common/dto/search-query.dto';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { Usuario } from '../usuarios/entities/usuario.entity';
import { CotizacionesService, CotizacionListada } from './cotizaciones.service';
import { EnviarCotizacionDto, UpsertCotizacionDto } from './dto/cotizacion.dto';
import { Cotizacion } from './entities/cotizacion.entity';
import { ICS_CONTENT_TYPE } from './calendario/calendario-email';

@Controller('cotizaciones')
export class CotizacionesController {
  constructor(private readonly cotizacionesService: CotizacionesService) {}

  @Get()
  list(@Query() query: SearchQueryDto): Promise<CotizacionListada[]> {
    return this.cotizacionesService.findRecent(query.search);
  }

  @Get(':id')
  findOne(@Param('id', ParseUUIDPipe) id: string): Promise<Cotizacion> {
    return this.cotizacionesService.findById(id);
  }

  /** Descarga el PDF (spec 12): se guarda en disco y se reutiliza si no cambió. */
  @Get(':id/pdf')
  async pdf(@Param('id', ParseUUIDPipe) id: string): Promise<StreamableFile> {
    const { filename, content } = await this.cotizacionesService.obtenerPdf(id);
    return new StreamableFile(content, {
      type: 'application/pdf',
      disposition: `attachment; filename="${filename}"`,
      length: content.length,
    });
  }

  /** Spec 16: recordatorios del itinerario (.ics) para Google, Outlook y Apple. */
  @Get(':id/calendario.ics')
  async calendario(
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<StreamableFile> {
    const { filename, content } =
      await this.cotizacionesService.obtenerCalendario(id);
    return new StreamableFile(content, {
      type: ICS_CONTENT_TYPE,
      disposition: `attachment; filename="${filename}"`,
      length: content.length,
    });
  }

  @Post()
  create(
    @Body() dto: UpsertCotizacionDto,
    @CurrentUser() usuario?: Usuario,
  ): Promise<Cotizacion> {
    return this.cotizacionesService.create(dto, usuario);
  }

  @Put(':id')
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpsertCotizacionDto,
    @CurrentUser() usuario?: Usuario,
  ): Promise<Cotizacion> {
    return this.cotizacionesService.update(id, dto, usuario);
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
