import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { LessThan, Not, Repository } from 'typeorm';
import { Sesion } from './entities/sesion.entity';

@Injectable()
export class SesionesRepository {
  constructor(
    @InjectRepository(Sesion)
    private readonly repository: Repository<Sesion>,
  ) {}

  async create(
    usuarioId: string,
    tokenHash: string,
    expiresAt: Date,
  ): Promise<void> {
    await this.repository.save(
      this.repository.create({ usuarioId, tokenHash, expiresAt }),
    );
  }

  /** Sesión con su usuario, o null si no existe. La vigencia la valida quien llama. */
  findByTokenHash(tokenHash: string): Promise<Sesion | null> {
    return this.repository.findOne({
      where: { tokenHash },
      relations: { usuario: true },
    });
  }

  async deleteByTokenHash(tokenHash: string): Promise<void> {
    await this.repository.delete({ tokenHash });
  }

  /** Cierra todas las sesiones del usuario, opcionalmente menos una. */
  async deleteByUsuario(
    usuarioId: string,
    exceptTokenHash?: string,
  ): Promise<void> {
    await this.repository.delete(
      exceptTokenHash
        ? { usuarioId, tokenHash: Not(exceptTokenHash) }
        : { usuarioId },
    );
  }

  async deleteExpired(now: Date): Promise<void> {
    await this.repository.delete({ expiresAt: LessThan(now) });
  }
}
