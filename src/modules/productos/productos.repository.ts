import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { toLikePattern } from '../../common/utils/search-term';
import { Producto } from './entities/producto.entity';

export const PRODUCTOS_SEARCH_LIMIT = 20;

@Injectable()
export class ProductosRepository {
  constructor(
    @InjectRepository(Producto)
    private readonly repository: Repository<Producto>,
  ) {}

  /** Productos activos por nombre (y opcionalmente destino), sin distinguir mayúsculas. */
  async search(term?: string, destino?: string): Promise<Producto[]> {
    const pattern = toLikePattern(term);
    const qb = this.repository
      .createQueryBuilder('p')
      .where('p.activo = :activo', { activo: true })
      .orderBy('p.destino', 'ASC')
      .addOrderBy('p.nombre', 'ASC')
      .take(PRODUCTOS_SEARCH_LIMIT);
    if (pattern) {
      qb.andWhere('LOWER(p.nombre) LIKE :pattern', { pattern });
    }
    if (destino?.trim()) {
      qb.andWhere('LOWER(p.destino) = :destino', {
        destino: destino.trim().toLowerCase(),
      });
    }
    return qb.getMany();
  }

  async findById(id: string): Promise<Producto | null> {
    return this.repository.findOne({ where: { id } });
  }

  async findByIds(ids: string[]): Promise<Producto[]> {
    if (!ids.length) return [];
    return this.repository.find({ where: { id: In(ids) } });
  }

  async save(producto: Producto): Promise<Producto> {
    return this.repository.save(producto);
  }
}
