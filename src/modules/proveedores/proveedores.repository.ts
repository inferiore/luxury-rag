import { Injectable } from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, IsNull, Repository } from 'typeorm';
import { toLikePattern } from '../../common/utils/search-term';
import { CotizacionItem } from '../cotizaciones/entities/cotizacion-item.entity';
import { CotizacionPago } from '../pagos/entities/cotizacion-pago.entity';
import { ProveedorMovimiento } from './entities/proveedor-movimiento.entity';
import { Proveedor } from './entities/proveedor.entity';

export interface ProveedoresListFilters {
  search?: string;
  /** undefined = activos e inactivos. */
  activo?: boolean;
  page: number;
  limit: number;
}

@Injectable()
export class ProveedoresRepository {
  constructor(
    @InjectRepository(Proveedor)
    private readonly repository: Repository<Proveedor>,
    @InjectRepository(ProveedorMovimiento)
    private readonly movimientos: Repository<ProveedorMovimiento>,
    @InjectDataSource()
    private readonly dataSource: DataSource,
  ) {}

  /** Listado paginado: busca en nombre, NIT y contacto; filtra por estado. */
  async findPaginated(
    filters: ProveedoresListFilters,
  ): Promise<{ items: Proveedor[]; total: number }> {
    const qb = this.repository
      .createQueryBuilder('p')
      .orderBy('p.nombre', 'ASC')
      .skip((filters.page - 1) * filters.limit)
      .take(filters.limit);
    const pattern = toLikePattern(filters.search);
    if (pattern) {
      qb.andWhere(
        '(LOWER(p.nombre) LIKE :pattern OR LOWER(p.nit) LIKE :pattern OR LOWER(p.contactoNombre) LIKE :pattern)',
        { pattern },
      );
    }
    if (filters.activo !== undefined) {
      qb.andWhere('p.activo = :activo', { activo: filters.activo });
    }
    const [items, total] = await qb.getManyAndCount();
    return { items, total };
  }

  /** Todos (activos e inactivos), por nombre: base del resumen. */
  findAll(): Promise<Proveedor[]> {
    return this.repository.find({ order: { nombre: 'ASC' } });
  }

  findById(id: string): Promise<Proveedor | null> {
    return this.repository.findOne({ where: { id } });
  }

  async findByIds(ids: string[]): Promise<Proveedor[]> {
    if (!ids.length) return [];
    return this.repository.find({ where: { id: In(ids) } });
  }

  create(data: Partial<Proveedor>): Promise<Proveedor> {
    return this.repository.save(this.repository.create(data));
  }

  save(proveedor: Proveedor): Promise<Proveedor> {
    return this.repository.save(proveedor);
  }

  /**
   * Líneas que cuentan en el estado de cuenta (spec 19): con operador (el
   * indicado o cualquiera), no canceladas y de cotizaciones con al menos un
   * pago confirmado. Los pagos siempre son > 0 (manual ≥ 0,01; Bold ≥ 1), así
   * que "tiene un pago `pagado`" equivale a "pagado > 0".
   */
  findLineasQueCuentan(proveedorId?: string): Promise<CotizacionItem[]> {
    const qb = this.dataSource
      .getRepository(CotizacionItem)
      .createQueryBuilder('i')
      .innerJoinAndSelect('i.cotizacion', 'c')
      .leftJoinAndSelect('c.cliente', 'cl')
      .where(
        proveedorId
          ? 'i.proveedorId = :proveedorId'
          : 'i.proveedorId IS NOT NULL',
        { proveedorId },
      )
      .andWhere('i.cancelado = :cancelado', { cancelado: false })
      .andWhere((sub) => {
        const pagadas = sub
          .subQuery()
          .select('p.cotizacionId')
          .from(CotizacionPago, 'p')
          .where('p.estado = :pagado')
          .getQuery();
        return `i.cotizacionId IN ${pagadas}`;
      })
      .setParameter('pagado', 'pagado')
      .orderBy('c.numero', 'ASC')
      .addOrderBy('i.orden', 'ASC');
    return qb.getMany();
  }

  /** Movimientos de un operador (incluidos los anulados), con quién los registró. */
  findMovimientos(proveedorId: string): Promise<ProveedorMovimiento[]> {
    return this.movimientos.find({
      where: { proveedorId },
      relations: { creadoPor: true },
      order: { fecha: 'ASC', createdAt: 'ASC' },
    });
  }

  /** Movimientos vigentes de todos los operadores (para el resumen). */
  findMovimientosVigentes(): Promise<ProveedorMovimiento[]> {
    return this.movimientos.find({ where: { anuladoAt: IsNull() } });
  }

  findMovimientoById(id: string): Promise<ProveedorMovimiento | null> {
    return this.movimientos.findOne({ where: { id } });
  }

  createMovimiento(
    data: Partial<ProveedorMovimiento>,
  ): Promise<ProveedorMovimiento> {
    return this.movimientos.save(this.movimientos.create(data));
  }

  async anularMovimiento(id: string, at: Date): Promise<void> {
    await this.movimientos.update({ id }, { anuladoAt: at });
  }
}
