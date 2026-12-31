import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  StreamableFile,
} from '@nestjs/common';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import type { Usuario } from '../usuarios/entities/usuario.entity';
import {
  CrearEnlaceDto,
  EnviarReciboDto,
  RegistrarPagoManualDto,
} from './dto/pagos.dto';
import { PagosCotizacion, PagosService } from './pagos.service';

/** Spec 14. Requiere sesión (guard global); anular es solo para admin. */
@Controller()
export class PagosController {
  constructor(private readonly pagosService: PagosService) {}

  @Get('cotizaciones/:id/pagos')
  listar(@Param('id', ParseUUIDPipe) id: string): Promise<PagosCotizacion> {
    return this.pagosService.estado(id);
  }

  @Post('cotizaciones/:id/pagos/enlace')
  crearEnlace(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CrearEnlaceDto,
    @CurrentUser() usuario?: Usuario,
  ): Promise<PagosCotizacion> {
    return this.pagosService.crearEnlace(id, dto, usuario);
  }

  @Post('cotizaciones/:id/pagos/manual')
  registrarManual(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RegistrarPagoManualDto,
    @CurrentUser() usuario?: Usuario,
  ): Promise<PagosCotizacion> {
    return this.pagosService.registrarManual(id, dto, usuario);
  }

  @Post('pagos/:id/verificar')
  @HttpCode(HttpStatus.OK)
  verificar(@Param('id', ParseUUIDPipe) id: string): Promise<PagosCotizacion> {
    return this.pagosService.verificar(id);
  }

  @Post('pagos/:id/anular')
  @HttpCode(HttpStatus.OK)
  @Roles('admin')
  anular(@Param('id', ParseUUIDPipe) id: string): Promise<PagosCotizacion> {
    return this.pagosService.anular(id);
  }

  @Get('recibos/:id/pdf')
  async pdf(@Param('id', ParseUUIDPipe) id: string): Promise<StreamableFile> {
    const { filename, content } = await this.pagosService.obtenerReciboPdf(id);
    return new StreamableFile(content, {
      type: 'application/pdf',
      disposition: `attachment; filename="${filename}"`,
      length: content.length,
    });
  }

  @Post('recibos/:id/enviar')
  @HttpCode(HttpStatus.OK)
  enviar(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: EnviarReciboDto,
  ): Promise<PagosCotizacion> {
    return this.pagosService.enviarRecibo(id, dto);
  }
}
