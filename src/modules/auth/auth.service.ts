import {
  BadRequestException,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ResendMailer } from '../mail/resend.mailer';
import {
  generateToken,
  hashPassword,
  hashToken,
  verifyPassword,
} from '../usuarios/crypto.util';
import { Usuario } from '../usuarios/entities/usuario.entity';
import { ResetTokensRepository } from '../usuarios/reset-tokens.repository';
import { SesionesRepository } from '../usuarios/sesiones.repository';
import { UsuariosRepository } from '../usuarios/usuarios.repository';
import { LoginThrottle } from './login-throttle';
import { buildResetEmail } from './reset-email.template';
import { SESSION_TTL_MS } from './session-cookie';

export const RESET_TOKEN_TTL_MINUTES = 60;
const INVALID_CREDENTIALS = 'Email o contraseña incorrectos';
const INVALID_RESET =
  'El enlace para restablecer la contraseña no es válido o ya venció';

// Hash de relleno para que un email inexistente tarde lo mismo que uno real
// (no revela qué emails tienen cuenta por tiempo de respuesta).
const DUMMY_HASH_PROMISE = hashPassword('contraseña-de-relleno');

export interface SessionResult {
  usuario: Usuario;
  token: string;
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly usuarios: UsuariosRepository,
    private readonly sesiones: SesionesRepository,
    private readonly resetTokens: ResetTokensRepository,
    private readonly mailer: ResendMailer,
    private readonly throttle: LoginThrottle,
    private readonly config: ConfigService,
  ) {}

  async login(
    email: string,
    password: string,
    ip: string,
  ): Promise<SessionResult> {
    this.throttle.assertAllowed(email, ip);
    const usuario = await this.usuarios.findByEmail(email);
    const ok = await verifyPassword(
      password,
      usuario?.passwordHash ?? (await DUMMY_HASH_PROMISE),
    );
    if (!usuario || !ok || !usuario.activo) {
      this.throttle.registerFailure(email, ip);
      throw new UnauthorizedException(INVALID_CREDENTIALS);
    }
    this.throttle.reset(email, ip);
    const now = new Date();
    await this.usuarios.touchLogin(usuario.id, now);
    // Limpieza oportunista: evita que la tabla crezca con sesiones vencidas.
    await this.sesiones.deleteExpired(now);
    return { usuario, token: await this.startSession(usuario.id) };
  }

  async logout(token: string | null): Promise<void> {
    if (token) await this.sesiones.deleteByTokenHash(hashToken(token));
  }

  /** Cambia la contraseña y cierra las demás sesiones (no la actual). */
  async changePassword(
    usuario: Usuario,
    currentToken: string | null,
    currentPassword: string,
    newPassword: string,
  ): Promise<void> {
    if (!(await verifyPassword(currentPassword, usuario.passwordHash))) {
      throw new BadRequestException('La contraseña actual no es correcta');
    }
    usuario.passwordHash = await hashPassword(newPassword);
    await this.usuarios.save(usuario);
    await this.sesiones.deleteByUsuario(
      usuario.id,
      currentToken ? hashToken(currentToken) : undefined,
    );
  }

  /**
   * Siempre termina sin error (el controlador responde 204): no revela si
   * el email tiene cuenta. Si el envío falla se registra en el log.
   */
  async forgotPassword(email: string): Promise<void> {
    const usuario = await this.usuarios.findByEmail(email);
    if (!usuario?.activo) return;

    const token = generateToken();
    await this.resetTokens.deletePendingByUsuario(usuario.id);
    await this.resetTokens.create(
      usuario.id,
      hashToken(token),
      new Date(Date.now() + RESET_TOKEN_TTL_MINUTES * 60_000),
    );

    const appUrl = (this.config.get<string>('app.url') ?? '').replace(
      /\/+$/,
      '',
    );
    const link = `${appUrl}/#reset?token=${encodeURIComponent(token)}`;
    try {
      await this.mailer.send({
        to: usuario.email,
        ...buildResetEmail(usuario.nombre, link, RESET_TOKEN_TTL_MINUTES),
      });
    } catch (error) {
      this.logger.error(
        `No se pudo enviar el email de recuperación a ${usuario.email}: ${(error as Error).message}`,
      );
    }
  }

  /** Restablece con un token vigente y de un solo uso; cierra todas las sesiones. */
  async resetPassword(token: string, password: string): Promise<void> {
    const reset = await this.resetTokens.findByTokenHash(hashToken(token));
    if (
      !reset ||
      reset.usedAt ||
      reset.expiresAt.getTime() <= Date.now() ||
      !reset.usuario?.activo
    ) {
      throw new BadRequestException(INVALID_RESET);
    }
    const usuario = reset.usuario;
    usuario.passwordHash = await hashPassword(password);
    await this.usuarios.save(usuario);
    await this.resetTokens.markUsed(reset.id, new Date());
    await this.sesiones.deleteByUsuario(usuario.id);
  }

  private async startSession(usuarioId: string): Promise<string> {
    const token = generateToken();
    await this.sesiones.create(
      usuarioId,
      hashToken(token),
      new Date(Date.now() + SESSION_TTL_MS),
    );
    return token;
  }
}
