import { Injectable } from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import {
  DataSource,
  EntityManager,
  QueryFailedError,
  Repository,
} from 'typeorm';
import { toLikePattern } from '../../common/utils/search-term';
import { CotizacionItem } from './entities/cotizacion-item.entity';
import { Cotizacion } from './entities/cotizacion.entity';
import { CotizacionPago } from '../pagos/entities/cotizacion-pago.entity';

export const COTIZACIONES_LIST_LIMIT = 50;
/** Reintentos si dos cotizaciones se crean a la vez y chocan en `numero`. */
export const NUMERO_MAX_ATTEMPTS = 3;

export type CotizacionHeader = Pick<
  Cotizacion,
  | 'clienteId'
  | 'tipo'
  | 'moneda'
  | 'fechaEmision'
  | 'subtotal'
  | 'descuento'
  | 'total'
  | 'observaciones'
>;

/** Spec 18: `elaboradoPorId` solo se escribe si viene (quién guardó). */
export type CotizacionHeaderConAutor = CotizacionHeader & {
  elaboradoPorId?: string | null;
};

export type CotizacionItemData = Pick<
  CotizacionItem,
  | 'productoId'
  | 'orden'
  | 'nombre'
  | 'descripcion'
  | 'fechaServicio'
  | 'horaInicio'
  | 'horaFin'
  | 'cantidad'
  | 'precioUnitario'
  | 'subtotal'
  | 'proveedorId'
  | 'netoUnitario'
  | 'cobroOperador'
  | 'cancelado'
>;

@Injectable()
export class CotizacionesRepository {
  constructor(
    @InjectRepository(Cotizacion)
    private readonly repository: Repository<Cotizacion>,
    @InjectDataSource()
    private readonly dataSource: DataSource,
  ) {}

  /**
   * Crea la cotización con sus items en una transacción. El número es
   * MAX(numero) + 1; la columna es UNIQUE, así que si otra petición tomó el
   * mismo número se reintenta.
   */
  async createWithItems(
    header: CotizacionHeaderConAutor,
    items: CotizacionItemData[],
  ): Promise<string> {
    for (let attempt = 1; ; attempt++) {
      try {
        return await this.dataSource.transaction(async (manager) => {
          const numero = await this.nextNumero(manager);
          const repo = manager.getRepository(Cotizacion);
          const saved = await repo.save(
            repo.create({ ...header, numero, estado: 'borrador' }),
          );
          await this.insertItems(manager, saved.id, items);
          return saved.id;
        });
      } catch (error) {
        if (
          !(error instanceof QueryFailedError) ||
          attempt >= NUMERO_MAX_ATTEMPTS
        ) {
          throw error;
        }
      }
    }
  }

  /** Reemplaza cabecera e items. Vuelve a `borrador`: la versión editada aún no se envió. */
  async replaceWithItems(
    id: string,
    header: CotizacionHeaderConAutor,
    items: CotizacionItemData[],
  ): Promise<void> {
    await this.dataSource.transaction(async (manager) => {
      await manager.update(
        Cotizacion,
        { id },
        { ...header, estado: 'borrador' },
      );
      await manager.delete(CotizacionItem, { cotizacionId: id });
      await this.insertItems(manager, id, items);
    });
  }

  async findById(id: string): Promise<Cotizacion | null> {
    return this.repository.findOne({
      where: { id },
      // Sin `elaboradoPor`: la cotización se devuelve tal cual por la API y
      // nunca debe arrastrar el usuario (passwordHash). El PDF lo busca aparte.
      relations: { cliente: true, items: { producto: true } },
      order: { items: { orden: 'ASC' } },
    });
  }

  /** Últimas cotizaciones; `search` numérico busca por número, si no por nombre del cliente. */
  async findRecent(search?: string): Promise<Cotizacion[]> {
    const qb = this.repository
      .createQueryBuilder('c')
      .leftJoinAndSelect('c.cliente', 'cliente')
      .orderBy('c.createdAt', 'DESC')
      .take(COTIZACIONES_LIST_LIMIT);

    const term = search?.trim() ?? '';
    if (/^\d+$/.test(term)) {
      qb.where('c.numero = :numero', { numero: Number(term) });
    } else {
      const pattern = toLikePattern(term);
      if (pattern) {
        qb.where('LOWER(cliente.nombresApellidos) LIKE :pattern', { pattern });
      }
    }
    return qb.getMany();
  }

  /** Spec 14: Σ pagos en estado `pagado` por cotización (las que no tienen pagos no aparecen). */
  async pagadoPorCotizacion(ids: string[]): Promise<Map<string, number>> {
    if (!ids.length) return new Map();
    const rows = await this.dataSource
      .getRepository(CotizacionPago)
      .createQueryBuilder('p')
      .select('p.cotizacionId', 'cotizacionId')
      .addSelect('SUM(p.monto)', 'pagado')
      .where('p.estado = :estado', { estado: 'pagado' })
      .andWhere('p.cotizacionId IN (:...ids)', { ids })
      .groupBy('p.cotizacionId')
      .getRawMany<{ cotizacionId: string; pagado: string | number }>();
    return new Map(rows.map((r) => [r.cotizacionId, Number(r.pagado)]));
  }

  async markSent(id: string, to: string, at: Date): Promise<void> {
    await this.repository.update(
      { id },
      { estado: 'enviada', enviadaA: to, enviadaAt: at },
    );
  }

  /**
   * Guarda la referencia al PDF generado. Conserva `updated_at` a propósito:
   * generar el PDF no modifica la cotización.
   */
  async savePdfRef(
    id: string,
    ref: { pdfPath: string; pdfHash: string; pdfGeneratedAt: Date },
    updatedAt: Date,
  ): Promise<void> {
    await this.repository.update({ id }, { ...ref, updatedAt });
  }

  private async nextNumero(manager: EntityManager): Promise<number> {
    const raw = await manager
      .getRepository(Cotizacion)
      .createQueryBuilder('c')
      .select('MAX(c.numero)', 'max')
      .getRawOne<{ max: number | string | null }>();
    return Number(raw?.max ?? 0) + 1;
  }

  private async insertItems(
    manager: EntityManager,
    cotizacionId: string,
    items: CotizacionItemData[],
  ): Promise<void> {
    if (!items.length) return;
    const repo = manager.getRepository(CotizacionItem);
    await repo.save(
      items.map((item) => repo.create({ ...item, cotizacionId })),
    );
  }
}
