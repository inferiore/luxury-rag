import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Repository } from 'typeorm';
import { PasswordResetToken } from './entities/password-reset-token.entity';

@Injectable()
export class ResetTokensRepository {
  constructor(
    @InjectRepository(PasswordResetToken)
    private readonly repository: Repository<PasswordResetToken>,
  ) {}

  async create(
    usuarioId: string,
    tokenHash: string,
    expiresAt: Date,
  ): Promise<void> {
    await this.repository.save(
      this.repository.create({ usuarioId, tokenHash, expiresAt, usedAt: null }),
    );
  }

  findByTokenHash(tokenHash: string): Promise<PasswordResetToken | null> {
    return this.repository.findOne({
      where: { tokenHash },
      relations: { usuario: true },
    });
  }

  async markUsed(id: string, at: Date): Promise<void> {
    await this.repository.update({ id }, { usedAt: at });
  }

  /** Invalida los enlaces pendientes anteriores del usuario. */
  async deletePendingByUsuario(usuarioId: string): Promise<void> {
    await this.repository.delete({ usuarioId, usedAt: IsNull() });
  }
}
