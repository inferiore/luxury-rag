import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { TypeOrmModule } from '@nestjs/typeorm';
import { MailModule } from '../mail/mail.module';
import { UsuariosModule } from '../usuarios/usuarios.module';
import { ApiClient } from './entities/api-client.entity';
import { ApiClientsRepository } from './api-clients.repository';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { AuthGuard } from './guards/auth.guard';
import { RateLimitGuard } from './guards/rate-limit.guard';
import { RolesGuard } from './guards/roles.guard';
import { LoginThrottle } from './login-throttle';

@Module({
  imports: [TypeOrmModule.forFeature([ApiClient]), UsuariosModule, MailModule],
  controllers: [AuthController],
  providers: [
    ApiClientsRepository,
    AuthService,
    LoginThrottle,
    // Orden intencional: AuthGuard primero — RateLimitGuard y RolesGuard leen
    // request.user / request.apiClient, que solo existen si AuthGuard ya
    // corrió. Nest ejecuta los APP_GUARD en el orden de este array.
    { provide: APP_GUARD, useClass: AuthGuard },
    { provide: APP_GUARD, useClass: RateLimitGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
  ],
  exports: [ApiClientsRepository],
})
export class AuthModule {}
