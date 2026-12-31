import { Injectable } from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, QueryFailedError, Repository } from 'typeorm';
import { CotizacionPago, EstadoPago } from './entities/cotizacion-pago.entity';
import { ReciboCaja } from './entities/recibo-caja.entity';

/** Reintentos si dos recibos se emiten a la vez y chocan en `numero`. */
export const RECIBO_NUMERO_MAX_ATTEMPTS = 3;

export type NuevoPago = Pick<
  CotizacionPago,
  | 'cotizacionId'
  | 'metodo'
  | 'estado'
  | 'monto'
  | 'descripcion'
  | 'boldPaymentLink'
  | 'boldUrl'
  | 'expiresAt'
  | 'pagadoAt'
  | 'referencia'
  | 'creadoPorId'
>;

export type NuevoRecibo = Pick<
  ReciboCaja,
  | 'pagoId'
  | 'cotizacionId'
  | 'monto'
  | 'totalCotizacion'
  | 'saldoPendiente'
  | 'concepto'
  | 'fecha'
>;

@Injectable()
export class PagosRepository {
  constructor(
    @InjectRepository(CotizacionPago)
    private readonly pagos: Repository<CotizacionPago>,
    @InjectRepository(ReciboCaja)
    private readonly recibos: Repository<ReciboCaja>,
    @InjectDataSource()
    private readonly dataSource: DataSource,
  ) {}

  /** Pagos de la cotización (más recientes primero) con su recibo y quién los creó. */
  findByCotizacion(cotizacionId: string): Promise<CotizacionPago[]> {
    return this.pagos.find({
      where: { cotizacionId },
      relations: { recibo: true, creadoPor: true },
      order: { createdAt: 'DESC' },
    });
  }

  findPagoById(id: string): Promise<CotizacionPago | null> {
    return this.pagos.findOne({
      where: { id },
      relations: { recibo: true, creadoPor: true },
    });
  }

  /** Pago de un enlace de Bold (`LNK_…`), para el webhook (spec 17). */
  findPagoByBoldPaymentLink(
    boldPaymentLink: string,
  ): Promise<CotizacionPago | null> {
    return this.pagos.findOne({
      where: { boldPaymentLink },
      order: { createdAt: 'DESC' },
    });
  }

  createPago(data: NuevoPago): Promise<CotizacionPago> {
    return this.pagos.save(this.pagos.create(data));
  }

  /**
   * Cambia el estado solo si el pago sigue en uno de `desde` (evita pisar un
   * cambio concurrente). Devuelve si se actualizó.
   */
  async cambiarEstado(
    id: string,
    desde: EstadoPago[],
    cambios: Partial<
      Pick<CotizacionPago, 'estado' | 'pagadoAt' | 'referencia'>
    >,
  ): Promise<boolean> {
    const result = await this.pagos.update({ id, estado: In(desde) }, cambios);
    return (result.affected ?? 0) > 0;
  }

  findReciboByPagoId(pagoId: string): Promise<ReciboCaja | null> {
    return this.recibos.findOne({ where: { pagoId } });
  }

  /** Recibo con su pago y el usuario que lo registró (para el PDF). */
  findReciboById(id: string): Promise<ReciboCaja | null> {
    return this.recibos.findOne({
      where: { id },
      relations: { pago: { creadoPor: true } },
    });
  }

  /**
   * Emite el recibo de un pago con numero = MAX(numero) + 1. `numero` y
   * `pago_id` son UNIQUE: si otro proceso ya emitió el recibo de este pago
   * se devuelve ese; si solo chocó el número, se reintenta.
   */
  async createRecibo(data: NuevoRecibo): Promise<ReciboCaja> {
    for (let attempt = 1; ; attempt++) {
      const existente = await this.findReciboByPagoId(data.pagoId);
      if (existente) return existente;
      try {
        return await this.dataSource.transaction(async (manager) => {
          const repo = manager.getRepository(ReciboCaja);
          const raw = await repo
            .createQueryBuilder('r')
            .select('MAX(r.numero)', 'max')
            .getRawOne<{ max: number | string | null }>();
          const numero = Number(raw?.max ?? 0) + 1;
          return repo.save(repo.create({ ...data, numero }));
        });
      } catch (error) {
        if (!(error instanceof QueryFailedError)) throw error;
        const ganador = await this.findReciboByPagoId(data.pagoId);
        if (ganador) return ganador;
        if (attempt >= RECIBO_NUMERO_MAX_ATTEMPTS) throw error;
      }
    }
  }

  async saveReciboPdfRef(
    id: string,
    ref: { pdfPath: string; pdfHash: string; pdfGeneratedAt: Date },
  ): Promise<void> {
    await this.recibos.update({ id }, ref);
  }

  async markReciboSent(id: string, to: string, at: Date): Promise<void> {
    await this.recibos.update({ id }, { enviadoA: to, enviadoAt: at });
  }

  async anularRecibo(pagoId: string, at: Date): Promise<void> {
    await this.recibos.update({ pagoId }, { anuladoAt: at });
  }
}
