import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { toLikePattern } from '../../common/utils/search-term';
import { Cliente, type TipoIdentificacion } from './entities/cliente.entity';

export const CLIENTES_SEARCH_LIMIT = 20;

export interface ClientesListFilters {
  search?: string;
  ciudad?: string;
  tipoIdentificacion?: TipoIdentificacion;
  page: number;
  limit: number;
}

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

  /**
   * Listado paginado del módulo Clientes: busca en nombre, identificación,
   * email y teléfono; filtra por ciudad y tipo de identificación.
   */
  async findPaginated(
    filters: ClientesListFilters,
  ): Promise<{ items: Cliente[]; total: number }> {
    const qb = this.repository
      .createQueryBuilder('c')
      .orderBy('c.nombresApellidos', 'ASC')
      .skip((filters.page - 1) * filters.limit)
      .take(filters.limit);

    const pattern = toLikePattern(filters.search);
    if (pattern) {
      qb.andWhere(
        '(LOWER(c.nombresApellidos) LIKE :pattern OR LOWER(c.numeroIdentificacion) LIKE :pattern OR LOWER(c.email) LIKE :pattern OR c.telefono LIKE :pattern)',
        { pattern },
      );
    }
    const ciudad = toLikePattern(filters.ciudad);
    if (ciudad) {
      qb.andWhere('LOWER(c.ciudad) LIKE :ciudad', { ciudad });
    }
    if (filters.tipoIdentificacion) {
      qb.andWhere('c.tipoIdentificacion = :tipo', {
        tipo: filters.tipoIdentificacion,
      });
    }
    const [items, total] = await qb.getManyAndCount();
    return { items, total };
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
