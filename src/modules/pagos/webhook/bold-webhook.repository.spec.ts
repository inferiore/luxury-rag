import type { Repository } from 'typeorm';
import type { BoldWebhookEvento } from './bold-webhook-evento.entity';
import { BoldWebhookRepository } from './bold-webhook.repository';

describe('BoldWebhookRepository', () => {
  let eventos: Record<
    'create' | 'save' | 'findOne' | 'update' | 'findAndCount',
    jest.Mock
  >;
  let repository: BoldWebhookRepository;

  beforeEach(() => {
    eventos = {
      create: jest.fn((d: Partial<BoldWebhookEvento>) => d),
      save: jest.fn((d: Partial<BoldWebhookEvento>) =>
        Promise.resolve({ ...d, id: 'ev1' }),
      ),
      findOne: jest.fn().mockResolvedValue(null),
      update: jest.fn().mockResolvedValue({ affected: 1 }),
      findAndCount: jest.fn().mockResolvedValue([[{ id: 'ev1' }], 41]),
    };
    repository = new BoldWebhookRepository(
      eventos as unknown as Repository<BoldWebhookEvento>,
    );
  });

  it('create guarda el evento', async () => {
    const r = await repository.create({ tipo: 'SALE_APPROVED' } as never);
    expect(r).toEqual({ tipo: 'SALE_APPROVED', id: 'ev1' });
  });

  it('findByEventoId busca por el id de Bold', async () => {
    await repository.findByEventoId('bold-1');
    expect(eventos.findOne).toHaveBeenCalledWith({
      where: { eventoId: 'bold-1' },
    });
  });

  it('actualizar cambia resultado, detalle y pago', async () => {
    await repository.actualizar('ev1', {
      resultado: 'procesado',
      detalle: 'ok',
      pagoId: 'p1',
    });
    expect(eventos.update).toHaveBeenCalledWith(
      { id: 'ev1' },
      { resultado: 'procesado', detalle: 'ok', pagoId: 'p1' },
    );
  });

  it('findPaginated ordena por fecha y filtra por pago', async () => {
    const r = await repository.findPaginated({
      page: 3,
      limit: 20,
      pagoId: 'p1',
    });
    expect(eventos.findAndCount).toHaveBeenCalledWith({
      where: { pagoId: 'p1' },
      order: { recibidoAt: 'DESC' },
      skip: 40,
      take: 20,
    });
    expect(r).toEqual({ items: [{ id: 'ev1' }], total: 41 });
    await repository.findPaginated({ page: 1, limit: 20 });
    expect(eventos.findAndCount).toHaveBeenLastCalledWith(
      expect.objectContaining({ where: {}, skip: 0 }),
    );
  });
});
