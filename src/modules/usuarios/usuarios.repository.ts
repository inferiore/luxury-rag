import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Usuario } from './entities/usuario.entity';

@Injectable()
export class UsuariosRepository {
  constructor(
    @InjectRepository(Usuario)
    private readonly repository: Repository<Usuario>,
  ) {}

  findAll(): Promise<Usuario[]> {
    return this.repository.find({ order: { nombre: 'ASC' } });
  }

  findById(id: string): Promise<Usuario | null> {
    return this.repository.findOne({ where: { id } });
  }

  /** El email se guarda siempre en minúsculas. */
  findByEmail(email: string): Promise<Usuario | null> {
    return this.repository.findOne({
      where: { email: email.trim().toLowerCase() },
    });
  }

  create(data: Partial<Usuario>): Promise<Usuario> {
    return this.repository.save(this.repository.create(data));
  }

  save(usuario: Usuario): Promise<Usuario> {
    return this.repository.save(usuario);
  }

  async touchLogin(id: string, at: Date): Promise<void> {
    await this.repository.update({ id }, { ultimoLoginAt: at });
  }
}
