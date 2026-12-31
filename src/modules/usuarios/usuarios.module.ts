import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PasswordResetToken } from './entities/password-reset-token.entity';
import { Sesion } from './entities/sesion.entity';
import { Usuario } from './entities/usuario.entity';
import { ResetTokensRepository } from './reset-tokens.repository';
import { SesionesRepository } from './sesiones.repository';
import { FirmaController } from './firma.controller';
import { UsuariosController } from './usuarios.controller';
import { UsuariosRepository } from './usuarios.repository';
import { UsuariosService } from './usuarios.service';

/**
 * Usuarios, sesiones y tokens de recuperación (spec 13). Exporta los
 * repositorios que usa AuthModule (guard, login, recuperación).
 */
@Module({
  imports: [TypeOrmModule.forFeature([Usuario, Sesion, PasswordResetToken])],
  // FirmaController antes: `usuarios/me/firma` no debe caer en rutas `:id`.
  controllers: [FirmaController, UsuariosController],
  providers: [
    UsuariosService,
    UsuariosRepository,
    SesionesRepository,
    ResetTokensRepository,
  ],
  exports: [UsuariosRepository, SesionesRepository, ResetTokensRepository],
})
export class UsuariosModule {}
