import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  Res,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Request, Response } from 'express';
import { toUsuarioPublico, Usuario } from '../usuarios/entities/usuario.entity';
import type { UsuarioPublico } from '../usuarios/entities/usuario.entity';
import { AuthService } from './auth.service';
import { CurrentUser } from './decorators/current-user.decorator';
import { Public } from './decorators/public.decorator';
import {
  ChangePasswordDto,
  ForgotPasswordDto,
  LoginDto,
  ResetPasswordDto,
} from './dto/auth.dto';
import {
  clearSessionCookieOptions,
  clientIp,
  readCookie,
  SESSION_COOKIE,
  sessionCookieOptions,
} from './session-cookie';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly config: ConfigService,
  ) {}

  private get secureCookie(): boolean {
    return (this.config.get<string>('app.url') ?? '').startsWith('https://');
  }

  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(
    @Body() dto: LoginDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<UsuarioPublico> {
    const { usuario, token } = await this.authService.login(
      dto.email,
      dto.password,
      clientIp(req),
    );
    res.cookie(SESSION_COOKIE, token, sessionCookieOptions(this.secureCookie));
    return toUsuarioPublico(usuario);
  }

  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  async logout(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<void> {
    await this.authService.logout(readCookie(req, SESSION_COOKIE));
    res.clearCookie(
      SESSION_COOKIE,
      clearSessionCookieOptions(this.secureCookie),
    );
  }

  @Get('me')
  me(@CurrentUser() usuario: Usuario): UsuarioPublico {
    return toUsuarioPublico(usuario);
  }

  @Post('password/change')
  @HttpCode(HttpStatus.NO_CONTENT)
  async changePassword(
    @CurrentUser() usuario: Usuario,
    @Req() req: Request,
    @Body() dto: ChangePasswordDto,
  ): Promise<void> {
    await this.authService.changePassword(
      usuario,
      readCookie(req, SESSION_COOKIE),
      dto.currentPassword,
      dto.newPassword,
    );
  }

  @Public()
  @Post('password/forgot')
  @HttpCode(HttpStatus.NO_CONTENT)
  async forgot(@Body() dto: ForgotPasswordDto): Promise<void> {
    await this.authService.forgotPassword(dto.email);
  }

  @Public()
  @Post('password/reset')
  @HttpCode(HttpStatus.NO_CONTENT)
  async reset(@Body() dto: ResetPasswordDto): Promise<void> {
    await this.authService.resetPassword(dto.token, dto.password);
  }
}
