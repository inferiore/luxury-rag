import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
} from '@nestjs/common';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import {
  CreateUsuarioDto,
  PasswordDto,
  UpdateUsuarioDto,
} from './dto/usuario.dto';
import { toUsuarioPublico, Usuario } from './entities/usuario.entity';
import type { UsuarioPublico } from './entities/usuario.entity';
import { UsuariosService } from './usuarios.service';

@Controller('usuarios')
@Roles('admin')
export class UsuariosController {
  constructor(private readonly usuariosService: UsuariosService) {}

  @Get()
  async list(): Promise<UsuarioPublico[]> {
    return (await this.usuariosService.findAll()).map(toUsuarioPublico);
  }

  @Post()
  async create(@Body() dto: CreateUsuarioDto): Promise<UsuarioPublico> {
    return toUsuarioPublico(await this.usuariosService.create(dto));
  }

  @Patch(':id')
  async update(
    @CurrentUser() actor: Usuario,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateUsuarioDto,
  ): Promise<UsuarioPublico> {
    return toUsuarioPublico(await this.usuariosService.update(actor, id, dto));
  }

  @Post(':id/password')
  @HttpCode(HttpStatus.NO_CONTENT)
  async setPassword(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: PasswordDto,
  ): Promise<void> {
    await this.usuariosService.setPassword(id, dto.password);
  }
}
