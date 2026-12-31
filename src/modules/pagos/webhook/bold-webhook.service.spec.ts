import type { ConfigService } from '@nestjs/config';
import { QueryFailedError } from 'typeorm';
import type { PagosRepository } from '../pagos.repository';
import type { ConfirmacionWebhook, PagosService } from '../pagos.service';
import { calcularFirmaBold } from './bold-signature';
import type { BoldWebhookEvento } from './bold-webhook-evento.entity';
import type { BoldWebhookRepository } from './bold-webhook.repository';
import {
  BoldWebhookService,
  toEventoBoldPublico,
} from './bold-webhook.service';

const SECRET = 'llave-secreta';

const eventoBold = (over: Record<string, unknown> = {}) => ({
  id: 'evt-1',
  type: 'SALE_APPROVED',
  subject: 'PAY_1',
  data: { payment_id: 'PAY_1', metadata: { reference: 'LNK_1' } },
  ...over,
});

function firmado(payload: unknown, secret = SECRET) {
  const rawBody = Buffer.from(JSON.stringify(payload));
  return { rawBody, firma: calcularFirmaBold(rawBody, secret) };
}

const confirmacion = (
  over: Partial<ConfirmacionWebhook> = {},
): ConfirmacionWebhook => ({
  estadoBold: 'PAID',
  estadoPago: 'pagado',
  confirmado: true,
  reciboNumero: 4,
  reciboEnviado: false,
  envio: { estado: 'enviado', detalle: 'ana@example.com' },
  ...over,
});

describe('BoldWebhookService', () => {
  let repo: jest.Mocked<
    Pick<
      BoldWebhookRepository,
      'create' | 'findByEventoId' | 'actualizar' | 'findPaginated'
    >
  >;
  let pagosRepo: jest.Mocked<
    Pick<PagosRepository, 'findPagoByBoldPaymentLink'>
  >;
  let pagos: jest.Mocked<Pick<PagosService, 'confirmarDesdeWebhook'>>;
  let secret: string | undefined;
  let service: BoldWebhookService;

  beforeEach(() => {
    secret = SECRET;
    repo = {
      create: jest.fn((d) =>
        Promise.resolve({ ...d, id: 'ev1' } as BoldWebhookEvento),
      ),
      findByEventoId: jest.fn().mockResolvedValue(null),
      actualizar: jest.fn().mockResolvedValue(undefined),
      findPaginated: jest.fn().mockResolvedValue({ items: [], total: 0 }),
    };
    pagosRepo = {
      findPagoByBoldPaymentLink: jest.fn().mockResolvedValue({ id: 'p1' }),
    };
    pagos = {
      confirmarDesdeWebhook: jest.fn().mockResolvedValue(confirmacion()),
    };
    const config = {
      get: jest.fn((key: string) =>
        key === 'boldPayments.webhookSecret' ? secret : undefined,
      ),
    };
    service = new BoldWebhookService(
      repo as unknown as BoldWebhookRepository,
      pagosRepo as unknown as PagosRepository,
      pagos as unknown as PagosService,
      config as unknown as ConfigService,
    );
  });

  describe('firma', () => {
    it('acepta una firma válida, registra el evento y procesa en segundo plano', async () => {
      const r = await service.recibir(firmado(eventoBold()));
      expect(r).toMatchObject({
        aceptado: true,
        eventoId: 'ev1',
        duplicado: false,
      });
      expect(repo.create).toHaveBeenCalledWith(
        expect.objectContaining({
          tipo: 'SALE_APPROVED',
          eventoId: 'evt-1',
          paymentLink: 'LNK_1',
          firmaValida: true,
          resultado: 'pendiente',
          payload: eventoBold(),
        }),
      );
      await r.procesamiento;
      expect(pagos.confirmarDesdeWebhook).toHaveBeenCalledWith('p1');
    });

    it('firma inválida → rechaza, registra sin evento_id y no procesa', async () => {
      const { rawBody } = firmado(eventoBold());
      const r = await service.recibir({ rawBody, firma: 'f'.repeat(64) });
      expect(r).toMatchObject({ aceptado: false, motivo: 'Firma inválida' });
      expect(r.procesamiento).toBeUndefined();
      expect(repo.create).toHaveBeenCalledWith(
        expect.objectContaining({
          eventoId: null,
          paymentLink: 'LNK_1',
          firmaValida: false,
          resultado: 'ignorado',
          detalle: 'Firma inválida',
        }),
      );
      expect(repo.findByEventoId).not.toHaveBeenCalled();
      expect(pagos.confirmarDesdeWebhook).not.toHaveBeenCalled();
    });

    it('firma ausente → rechaza', async () => {
      const { rawBody } = firmado(eventoBold());
      const r = await service.recibir({ rawBody, firma: undefined });
      expect(r.aceptado).toBe(false);
      expect(r.motivo).toMatch(/x-bold-signature/);
    });

    it('sin BOLD_WEBHOOK_SECRET rechaza todo, aunque venga firmado', async () => {
      secret = '';
      const r = await service.recibir(firmado(eventoBold()));
      expect(r.aceptado).toBe(false);
      expect(r.motivo).toMatch(/BOLD_WEBHOOK_SECRET/);
      expect(repo.create).toHaveBeenCalledWith(
        expect.objectContaining({ firmaValida: false }),
      );
    });

    it('sin cuerpo crudo → rechaza indicando el content-type', async () => {
      const r = await service.recibir({
        rawBody: undefined,
        firma: 'x',
        contentType: 'text/plain',
      });
      expect(r.aceptado).toBe(false);
      expect(r.motivo).toContain('text/plain');
    });

    it('la firma se valida sobre el cuerpo crudo, no sobre el JSON re-serializado', async () => {
      const crudo = Buffer.from('{ "id": "evt-1",  "type": "SALE_APPROVED" }');
      const firmaCrudo = calcularFirmaBold(crudo, SECRET);
      await expect(
        service.recibir({ rawBody: crudo, firma: firmaCrudo }),
      ).resolves.toMatchObject({ aceptado: true });
      const reserializado = Buffer.from(
        JSON.stringify(JSON.parse(crudo.toString())),
      );
      await expect(
        service.recibir({ rawBody: reserializado, firma: firmaCrudo }),
      ).resolves.toMatchObject({ aceptado: false });
    });

    it('si falla el registro del rechazo igual responde rechazo', async () => {
      repo.create.mockRejectedValueOnce(new Error('db caída'));
      const r = await service.recibir({
        rawBody: Buffer.from('{}'),
        firma: 'x',
      });
      expect(r).toMatchObject({ aceptado: false, eventoId: null });
    });

    it('guarda poco payload de las notificaciones rechazadas', async () => {
      const grande = eventoBold({ extra: 'x'.repeat(5_000) });
      const { rawBody } = firmado(grande);
      await service.recibir({ rawBody, firma: 'mala' });
      const payload = repo.create.mock.calls[0][0].payload as {
        truncado: boolean;
        inicio: string;
      };
      expect(payload.truncado).toBe(true);
      expect(payload.inicio).toHaveLength(2_000);
    });
  });

  describe('deduplicación', () => {
    it('un evento ya procesado no se vuelve a procesar', async () => {
      repo.findByEventoId.mockResolvedValue({
        id: 'ev0',
        resultado: 'procesado',
      } as BoldWebhookEvento);
      const r = await service.recibir(firmado(eventoBold()));
      expect(r).toEqual({ aceptado: true, eventoId: 'ev0', duplicado: true });
      expect(repo.create).not.toHaveBeenCalled();
      expect(pagos.confirmarDesdeWebhook).not.toHaveBeenCalled();
    });

    it('un evento que terminó en error se reprocesa sobre el mismo registro', async () => {
      repo.findByEventoId.mockResolvedValue({
        id: 'ev0',
        resultado: 'error',
      } as BoldWebhookEvento);
      const r = await service.recibir(firmado(eventoBold()));
      expect(r).toMatchObject({ eventoId: 'ev0', duplicado: true });
      await r.procesamiento;
      expect(repo.create).not.toHaveBeenCalled();
      expect(pagos.confirmarDesdeWebhook).toHaveBeenCalledTimes(1);
      expect(repo.actualizar).toHaveBeenLastCalledWith(
        'ev0',
        expect.objectContaining({ resultado: 'procesado' }),
      );
    });

    it('entrega simultánea: la violación de unicidad se trata como duplicado', async () => {
      repo.findByEventoId.mockResolvedValueOnce(null).mockResolvedValueOnce({
        id: 'ev0',
        resultado: 'pendiente',
      } as BoldWebhookEvento);
      repo.create.mockRejectedValueOnce(
        new QueryFailedError('INSERT', [], new Error('duplicate key')),
      );
      const r = await service.recibir(firmado(eventoBold()));
      expect(r).toEqual({ aceptado: true, eventoId: 'ev0', duplicado: true });
    });

    it('otros errores al registrar se propagan (500 → Bold reintenta)', async () => {
      repo.create.mockRejectedValueOnce(new Error('db caída'));
      await expect(service.recibir(firmado(eventoBold()))).rejects.toThrow(
        'db caída',
      );
    });

    it('sin id de evento no se deduplica pero se registra', async () => {
      const r = await service.recibir(firmado(eventoBold({ id: undefined })));
      expect(repo.findByEventoId).not.toHaveBeenCalled();
      expect(r.aceptado).toBe(true);
    });
  });

  describe('procesamiento', () => {
    async function procesar(payload: unknown) {
      const r = await service.recibir(firmado(payload));
      await r.procesamiento;
      return repo.actualizar.mock.calls.at(-1)!;
    }

    it('correlaciona por data.metadata.reference y registra el resultado de la reconsulta', async () => {
      const [id, cambios] = await procesar(eventoBold());
      expect(pagosRepo.findPagoByBoldPaymentLink).toHaveBeenCalledWith('LNK_1');
      expect(id).toBe('ev1');
      expect(cambios).toEqual({
        resultado: 'procesado',
        pagoId: 'p1',
        detalle:
          'Bold reporta PAID · pago confirmado y recibo N.º 004 emitido · recibo enviado a ana@example.com',
      });
    });

    it('nunca usa el contenido del payload para marcar pagado: solo la reconsulta', async () => {
      pagos.confirmarDesdeWebhook.mockResolvedValue(
        confirmacion({
          estadoBold: 'ACTIVE',
          estadoPago: 'pendiente',
          confirmado: false,
          reciboNumero: null,
          reciboEnviado: false,
          envio: null,
        }),
      );
      const [, cambios] = await procesar(eventoBold());
      expect(cambios.detalle).toContain('el pago sigue pendiente');
    });

    it('SALE_REJECTED también reconsulta (refleja vencido si Bold lo confirma)', async () => {
      pagos.confirmarDesdeWebhook.mockResolvedValue(
        confirmacion({
          estadoBold: 'EXPIRED',
          estadoPago: 'vencido',
          confirmado: false,
          reciboNumero: null,
          reciboEnviado: false,
          envio: null,
        }),
      );
      const [, cambios] = await procesar(eventoBold({ type: 'SALE_REJECTED' }));
      expect(pagos.confirmarDesdeWebhook).toHaveBeenCalledWith('p1');
      expect(cambios.detalle).toContain('enlace vencido');
    });

    it('VOID_APPROVED no cambia el pago: queda para revisión manual', async () => {
      const [, cambios] = await procesar(eventoBold({ type: 'VOID_APPROVED' }));
      expect(pagos.confirmarDesdeWebhook).not.toHaveBeenCalled();
      expect(cambios).toMatchObject({ resultado: 'ignorado', pagoId: 'p1' });
    });

    it('sin referencia o sin pago asociado → ignorado', async () => {
      const [, sinRef] = await procesar(eventoBold({ data: {} }));
      expect(sinRef.resultado).toBe('ignorado');
      expect(sinRef.detalle).toMatch(/metadata\.reference/);
      pagosRepo.findPagoByBoldPaymentLink.mockResolvedValue(null);
      const [, sinPago] = await procesar(eventoBold({ id: 'evt-2' }));
      expect(sinPago).toEqual({
        resultado: 'ignorado',
        detalle: 'Ningún pago de la app tiene el enlace LNK_1',
      });
      expect(pagos.confirmarDesdeWebhook).not.toHaveBeenCalled();
    });

    it('un fallo de la reconsulta queda como error en el evento (nunca rechaza la promesa)', async () => {
      pagos.confirmarDesdeWebhook.mockRejectedValue(
        new Error('No se pudo consultar el enlace en Bold: timeout'),
      );
      const [, cambios] = await procesar(eventoBold());
      expect(cambios).toEqual({
        resultado: 'error',
        detalle: 'No se pudo consultar el enlace en Bold: timeout',
      });
    });

    it('si hasta registrar el error falla, la promesa igual se resuelve', async () => {
      pagos.confirmarDesdeWebhook.mockRejectedValue(new Error('x'));
      repo.actualizar
        .mockResolvedValueOnce(undefined)
        .mockRejectedValueOnce(new Error('db'));
      const r = await service.recibir(firmado(eventoBold()));
      await expect(r.procesamiento).resolves.toBeUndefined();
    });

    it('el fallo del envío del recibo deja el evento en error con el pago confirmado', async () => {
      pagos.confirmarDesdeWebhook.mockResolvedValue(
        confirmacion({ envio: { estado: 'error', detalle: 'Resend 500' } }),
      );
      const [, cambios] = await procesar(eventoBold());
      expect(cambios.resultado).toBe('error');
      expect(cambios.detalle).toContain('pago confirmado');
    });
  });

  it('listar pagina y expone los eventos', async () => {
    const ev = {
      id: 'ev1',
      recibidoAt: new Date('2026-12-31T12:00:00Z'),
      tipo: 'SALE_APPROVED',
      eventoId: 'evt-1',
      paymentLink: 'LNK_1',
      firmaValida: true,
      resultado: 'procesado',
      detalle: 'ok',
      pagoId: 'p1',
      payload: { a: 1 },
    } as BoldWebhookEvento;
    repo.findPaginated.mockResolvedValue({ items: [ev], total: 21 });
    const r = await service.listar({ page: 1, limit: 20, pagoId: 'p1' });
    expect(repo.findPaginated).toHaveBeenCalledWith({
      page: 1,
      limit: 20,
      pagoId: 'p1',
    });
    expect(r).toEqual({
      items: [toEventoBoldPublico(ev)],
      total: 21,
      page: 1,
      limit: 20,
      totalPages: 2,
    });
  });
});
