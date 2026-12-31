import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { toLikePattern } from '../../common/utils/search-term';
import { Cliente, type TipoIdentificacion } from './entities/cliente.entity';

export const CLIENTES_SEARCH_LIMIT = 20;

@Injectable()
export class ClientesRepository {
  constructor(
    @InjectRepository(Cliente)
    private readonly repository: Repository<Cliente>,
  ) {}

  /**
   * Busca por nombre o número de identificación (sin distinguir mayúsculas).
   * LOWER + LIKE en lugar de ILIKE para que sea portable entre motores.
   */
  async search(term?: string): Promise<Cliente[]> {
    const pattern = toLikePattern(term);
    const qb = this.repository
      .createQueryBuilder('c')
      .orderBy('c.nombresApellidos', 'ASC')
      .take(CLIENTES_SEARCH_LIMIT);
    if (pattern) {
      qb.where(
        '(LOWER(c.nombresApellidos) LIKE :pattern OR LOWER(c.numeroIdentificacion) LIKE :pattern)',
        { pattern },
      );
    }
    return qb.getMany();
  }

  async findById(id: string): Promise<Cliente | null> {
    return this.repository.findOne({ where: { id } });
  }

  async findByIdentificacion(
    tipoIdentificacion: TipoIdentificacion,
    numeroIdentificacion: string,
  ): Promise<Cliente | null> {
    return this.repository.findOne({
      where: { tipoIdentificacion, numeroIdentificacion },
    });
  }

  async create(data: Partial<Cliente>): Promise<Cliente> {
    return this.repository.save(this.repository.create(data));
  }

  async save(cliente: Cliente): Promise<Cliente> {
    return this.repository.save(cliente);
  }
}
