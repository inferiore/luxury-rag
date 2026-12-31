import {
  Body,
  Controller,
  Get,
  Header,
  Put,
  StreamableFile,
} from '@nestjs/common';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { FirmaDto } from './dto/usuario.dto';
import type { Usuario, UsuarioPublico } from './entities/usuario.entity';
import { UsuariosService } from './usuarios.service';

/**
 * Spec 18: firma del usuario actual (cualquier rol con sesión, sin
 * `@Roles`). Se usa en "ELABORADO POR" de los PDF de cotización y recibo.
 */
@Controller('usuarios/me/firma')
export class FirmaController {
  constructor(private readonly usuariosService: UsuariosService) {}

  @Get()
  @Header('Cache-Control', 'private, no-store')
  async ver(@CurrentUser() usuario: Usuario): Promise<StreamableFile> {
    const firma = await this.usuariosService.obtenerFirma(usuario.id);
    return new StreamableFile(firma.content, {
      type: firma.mime,
      length: firma.content.length,
      disposition: 'inline',
    });
  }

  @Put()
  guardar(
    @CurrentUser() usuario: Usuario,
    @Body() dto: FirmaDto,
  ): Promise<UsuarioPublico> {
    return this.usuariosService.guardarFirma(usuario, dto.imagen);
  }
}
