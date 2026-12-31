import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  BoldWebhookEvento,
  ResultadoEventoBold,
} from './bold-webhook-evento.entity';

export type NuevoEventoBold = Pick<
  BoldWebhookEvento,
  | 'tipo'
  | 'eventoId'
  | 'paymentLink'
  | 'firmaValida'
  | 'resultado'
  | 'detalle'
  | 'pagoId'
  | 'payload'
>;

export interface EventosBoldFiltros {
  page: number;
  limit: number;
  pagoId?: string;
}

@Injectable()
export class BoldWebhookRepository {
  constructor(
    @InjectRepository(BoldWebhookEvento)
    private readonly eventos: Repository<BoldWebhookEvento>,
  ) {}

  create(data: NuevoEventoBold): Promise<BoldWebhookEvento> {
    return this.eventos.save(this.eventos.create(data));
  }

  findByEventoId(eventoId: string): Promise<BoldWebhookEvento | null> {
    return this.eventos.findOne({ where: { eventoId } });
  }

  async actualizar(
    id: string,
    cambios: {
      resultado: ResultadoEventoBold;
      detalle: string | null;
      pagoId?: string | null;
    },
  ): Promise<void> {
    await this.eventos.update({ id }, cambios);
  }

  /** Más recientes primero; opcionalmente solo los de un pago. */
  async findPaginated(
    filtros: EventosBoldFiltros,
  ): Promise<{ items: BoldWebhookEvento[]; total: number }> {
    const [items, total] = await this.eventos.findAndCount({
      where: filtros.pagoId ? { pagoId: filtros.pagoId } : {},
      order: { recibidoAt: 'DESC' },
      skip: (filtros.page - 1) * filtros.limit,
      take: filtros.limit,
    });
    return { items, total };
  }
}
