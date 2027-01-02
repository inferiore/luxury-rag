import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { toLikePattern } from '../../common/utils/search-term';
import { Producto } from './entities/producto.entity';

export const PRODUCTOS_SEARCH_LIMIT = 20;

export interface ProductosListFilters {
  search?: string;
  destino?: string;
  /** undefined = activos e inactivos. */
  activo?: boolean;
  page: number;
  limit: number;
}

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

  /**
   * Listado del administrador de tours: incluye inactivos; busca en nombre y
   * slug, filtra por destino (exacto, sin distinguir mayúsculas) y estado.
   */
  async findPaginated(
    filters: ProductosListFilters,
  ): Promise<{ items: Producto[]; total: number }> {
    const qb = this.repository
      .createQueryBuilder('p')
      .orderBy('p.destino', 'ASC')
      .addOrderBy('p.nombre', 'ASC')
      .skip((filters.page - 1) * filters.limit)
      .take(filters.limit);

    const pattern = toLikePattern(filters.search);
    if (pattern) {
      qb.andWhere(
        '(LOWER(p.nombre) LIKE :pattern OR LOWER(p.slug) LIKE :pattern)',
        { pattern },
      );
    }
    if (filters.destino?.trim()) {
      qb.andWhere('LOWER(p.destino) = :destino', {
        destino: filters.destino.trim().toLowerCase(),
      });
    }
    if (filters.activo !== undefined) {
      qb.andWhere('p.activo = :activo', { activo: filters.activo });
    }
    const [items, total] = await qb.getManyAndCount();
    return { items, total };
  }

  /** Destinos distintos (activos e inactivos), en orden alfabético. */
  async findDestinos(): Promise<string[]> {
    const rows = await this.repository
      .createQueryBuilder('p')
      .select('p.destino', 'destino')
      .distinct(true)
      .orderBy('p.destino', 'ASC')
      .getRawMany<{ destino: string }>();
    return rows.map((r) => r.destino);
  }

  /** Slugs que empiezan por `base` (para elegir un sufijo libre). */
  async findSlugsStartingWith(base: string): Promise<string[]> {
    const rows = await this.repository
      .createQueryBuilder('p')
      .select('p.slug', 'slug')
      .where('p.slug LIKE :prefix', {
        prefix: `${base.replace(/[%_\\]/g, '')}%`,
      })
      .getRawMany<{ slug: string }>();
    return rows.map((r) => r.slug);
  }

  /** Spec 20: tours activos para el catálogo público del sitio. */
  async findActivos(): Promise<Producto[]> {
    return this.repository.find({ where: { activo: true } });
  }

  async findById(id: string): Promise<Producto | null> {
    return this.repository.findOne({ where: { id } });
  }

  async findByIds(ids: string[]): Promise<Producto[]> {
    if (!ids.length) return [];
    return this.repository.find({ where: { id: In(ids) } });
  }

  async create(data: Partial<Producto>): Promise<Producto> {
    return this.repository.save(this.repository.create(data));
  }

  async save(producto: Producto): Promise<Producto> {
    return this.repository.save(producto);
  }
}
