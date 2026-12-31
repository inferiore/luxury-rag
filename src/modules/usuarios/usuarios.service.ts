import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { hashPassword } from './crypto.util';
import { CreateUsuarioDto, UpdateUsuarioDto } from './dto/usuario.dto';
import { Usuario } from './entities/usuario.entity';
import { SesionesRepository } from './sesiones.repository';
import { UsuariosRepository } from './usuarios.repository';

/** Administración de usuarios (solo admin, spec 13). */
@Injectable()
export class UsuariosService {
  constructor(
    private readonly repository: UsuariosRepository,
    private readonly sesiones: SesionesRepository,
  ) {}

  findAll(): Promise<Usuario[]> {
    return this.repository.findAll();
  }

  async findById(id: string): Promise<Usuario> {
    const usuario = await this.repository.findById(id);
    if (!usuario) throw new NotFoundException(`Usuario ${id} no existe`);
    return usuario;
  }

  async create(dto: CreateUsuarioDto): Promise<Usuario> {
    const email = dto.email.trim().toLowerCase();
    if (await this.repository.findByEmail(email)) {
      throw new ConflictException(`Ya existe un usuario con el email ${email}`);
    }
    return this.repository.create({
      email,
      nombre: dto.nombre,
      rol: dto.rol,
      activo: true,
      passwordHash: await hashPassword(dto.password),
    });
  }

  /**
   * Un admin no puede desactivarse ni quitarse el rol a sí mismo: evita
   * quedarse sin ningún admin por accidente. Desactivar cierra sus sesiones.
   */
  async update(
    actor: Usuario,
    id: string,
    dto: UpdateUsuarioDto,
  ): Promise<Usuario> {
    const usuario = await this.findById(id);
    if (actor.id === id) {
      if (dto.activo === false) {
        throw new BadRequestException('No puedes desactivar tu propio usuario');
      }
      if (dto.rol && dto.rol !== 'admin') {
        throw new BadRequestException('No puedes quitarte el rol de admin');
      }
    }
    Object.assign(usuario, dto);
    const saved = await this.repository.save(usuario);
    if (dto.activo === false) await this.sesiones.deleteByUsuario(id);
    return saved;
  }

  /** Restablecimiento por un admin: cierra todas las sesiones del usuario. */
  async setPassword(id: string, password: string): Promise<void> {
    const usuario = await this.findById(id);
    usuario.passwordHash = await hashPassword(password);
    await this.repository.save(usuario);
    await this.sesiones.deleteByUsuario(id);
  }
}
