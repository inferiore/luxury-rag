import { DataSource, In, QueryFailedError, Repository } from 'typeorm';
import { CotizacionPago } from './entities/cotizacion-pago.entity';
import { ReciboCaja } from './entities/recibo-caja.entity';
import {
  NuevoRecibo,
  PagosRepository,
  RECIBO_NUMERO_MAX_ATTEMPTS,
} from './pagos.repository';

describe('PagosRepository', () => {
  let pagos: Record<string, jest.Mock>;
  let recibos: Record<string, jest.Mock>;
  let txRepo: Record<string, jest.Mock>;
  let dataSource: { transaction: jest.Mock };
  let repository: PagosRepository;
  let maxNumero: number | null;

  const nuevo: NuevoRecibo = {
    pagoId: 'p1',
    cotizacionId: 'q1',
    monto: 100,
    totalCotizacion: 1000,
    saldoPendiente: 900,
    concepto: 'Abono',
    fecha: '2026-12-31',
  };
  const choque = () => new QueryFailedError('INSERT', [], new Error('unique'));

  beforeEach(() => {
    maxNumero = 4;
    pagos = {
      find: jest.fn().mockResolvedValue([]),
      findOne: jest.fn().mockResolvedValue(null),
      create: jest.fn((d: object) => d),
      save: jest.fn((d: object) => Promise.resolve({ ...d, id: 'p1' })),
      update: jest.fn().mockResolvedValue({ affected: 1 }),
    };
    recibos = {
      findOne: jest.fn().mockResolvedValue(null),
      update: jest.fn().mockResolvedValue({ affected: 1 }),
    };
    const qb = {
      select: jest.fn().mockReturnThis(),
      getRawOne: jest.fn(() => Promise.resolve({ max: maxNumero })),
    };
    txRepo = {
      createQueryBuilder: jest.fn(() => qb),
      create: jest.fn((d: object) => d),
      save: jest.fn((d: object) => Promise.resolve({ ...d, id: 'r1' })),
    };
    dataSource = {
      transaction: jest.fn((fn: (m: unknown) => Promise<unknown>) =>
        fn({ getRepository: () => txRepo }),
      ),
    };
    repository = new PagosRepository(
      pagos as unknown as Repository<CotizacionPago>,
      recibos as unknown as Repository<ReciboCaja>,
      dataSource as unknown as DataSource,
    );
  });

  it('findByCotizacion carga recibo y creador, más recientes primero', async () => {
    await repository.findByCotizacion('q1');
    expect(pagos.find).toHaveBeenCalledWith({
      where: { cotizacionId: 'q1' },
      relations: { recibo: true, creadoPor: true },
      order: { createdAt: 'DESC' },
    });
  });

  it('findPagoById y createPago', async () => {
    await repository.findPagoById('p1');
    expect(pagos.findOne).toHaveBeenCalledWith({
      where: { id: 'p1' },
      relations: { recibo: true, creadoPor: true },
    });
    const saved = await repository.createPago({ monto: 5 } as never);
    expect(saved).toEqual({ monto: 5, id: 'p1' });
  });

  it('findPagoByBoldPaymentLink busca por el id del enlace (spec 17)', async () => {
    await repository.findPagoByBoldPaymentLink('LNK_1');
    expect(pagos.findOne).toHaveBeenCalledWith({
      where: { boldPaymentLink: 'LNK_1' },
      order: { createdAt: 'DESC' },
    });
  });

  it('cambiarEstado solo actualiza desde los estados indicados', async () => {
    await expect(
      repository.cambiarEstado('p1', ['pendiente'], { estado: 'vencido' }),
    ).resolves.toBe(true);
    expect(pagos.update).toHaveBeenCalledWith(
      { id: 'p1', estado: In(['pendiente']) },
      { estado: 'vencido' },
    );
    pagos.update.mockResolvedValue({ affected: 0 });
    await expect(
      repository.cambiarEstado('p1', ['pendiente'], { estado: 'vencido' }),
    ).resolves.toBe(false);
  });

  describe('createRecibo', () => {
    it('usa MAX(numero) + 1', async () => {
      const r = await repository.createRecibo(nuevo);
      expect(r).toMatchObject({ numero: 5, pagoId: 'p1', id: 'r1' });
    });

    it('el primer recibo es el número 1', async () => {
      maxNumero = null;
      await expect(repository.createRecibo(nuevo)).resolves.toMatchObject({
        numero: 1,
      });
    });

    it('si el pago ya tiene recibo lo devuelve sin crear otro', async () => {
      recibos.findOne.mockResolvedValue({ id: 'r0', pagoId: 'p1' });
      await expect(repository.createRecibo(nuevo)).resolves.toEqual({
        id: 'r0',
        pagoId: 'p1',
      });
      expect(dataSource.transaction).not.toHaveBeenCalled();
    });

    it('si otro proceso emitió el recibo a la vez, devuelve ese', async () => {
      recibos.findOne
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce({ id: 'rX', pagoId: 'p1' });
      dataSource.transaction.mockRejectedValueOnce(choque());
      await expect(repository.createRecibo(nuevo)).resolves.toEqual({
        id: 'rX',
        pagoId: 'p1',
      });
    });

    it('reintenta si chocó el número y se rinde tras el máximo', async () => {
      dataSource.transaction.mockRejectedValueOnce(choque());
      await expect(repository.createRecibo(nuevo)).resolves.toMatchObject({
        id: 'r1',
      });
      expect(dataSource.transaction).toHaveBeenCalledTimes(2);

      dataSource.transaction.mockReset();
      dataSource.transaction.mockRejectedValue(choque());
      await expect(repository.createRecibo(nuevo)).rejects.toBeInstanceOf(
        QueryFailedError,
      );
      expect(dataSource.transaction).toHaveBeenCalledTimes(
        RECIBO_NUMERO_MAX_ATTEMPTS,
      );
    });

    it('otros errores no se reintentan', async () => {
      dataSource.transaction.mockRejectedValue(new Error('otro'));
      await expect(repository.createRecibo(nuevo)).rejects.toThrow('otro');
      expect(dataSource.transaction).toHaveBeenCalledTimes(1);
    });
  });

  it('recibos: búsqueda, referencia del PDF, envío y anulación', async () => {
    await repository.findReciboById('r1');
    expect(recibos.findOne).toHaveBeenCalledWith({
      where: { id: 'r1' },
      relations: { pago: { creadoPor: true } },
    });
    await repository.findReciboByPagoId('p1');
    expect(recibos.findOne).toHaveBeenCalledWith({ where: { pagoId: 'p1' } });

    const at = new Date();
    const ref = {
      pdfPath: 'q1/Recibo-001.pdf',
      pdfHash: 'h',
      pdfGeneratedAt: at,
    };
    await repository.saveReciboPdfRef('r1', ref);
    expect(recibos.update).toHaveBeenCalledWith({ id: 'r1' }, ref);
    await repository.markReciboSent('r1', 'a@x.com', at);
    expect(recibos.update).toHaveBeenCalledWith(
      { id: 'r1' },
      { enviadoA: 'a@x.com', enviadoAt: at },
    );
    await repository.anularRecibo('p1', at);
    expect(recibos.update).toHaveBeenCalledWith(
      { pagoId: 'p1' },
      { anuladoAt: at },
    );
  });
});
