import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Usuario } from './entities/usuario.entity';
import {
  detectarMimeFirma,
  FirmaImagen,
  FirmaUsuario,
  huellaFirma,
} from './firma-imagen';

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

  /** Spec 18: guarda (o con `null` quita) la firma del usuario. */
  async guardarFirma(
    id: string,
    firma: FirmaImagen | null,
    at: Date,
  ): Promise<void> {
    await this.repository.update(
      { id },
      {
        firmaImagen: firma ? firma.content.toString('base64') : null,
        firmaMime: firma?.mime ?? null,
        firmaUpdatedAt: firma ? at : null,
      },
    );
  }

  /** Firma del usuario (la columna no se carga por defecto); `null` si no tiene. */
  async findFirma(id: string): Promise<FirmaUsuario | null> {
    const row = await this.repository
      .createQueryBuilder('u')
      .select(['u.id', 'u.firmaMime'])
      .addSelect('u.firmaImagen')
      .where('u.id = :id', { id })
      .getOne();
    if (!row?.firmaImagen) return null;
    const content = Buffer.from(row.firmaImagen, 'base64');
    const mime = detectarMimeFirma(content);
    if (!mime) return null;
    return { mime, content, huella: huellaFirma(content) };
  }
}
