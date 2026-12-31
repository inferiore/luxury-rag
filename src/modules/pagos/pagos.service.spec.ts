import {
  BadGatewayException,
  BadRequestException,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import type { BoldPaymentsService } from '../bold-payments/bold-payments.service';
import type { CotizacionesService } from '../cotizaciones/cotizaciones.service';
import type { Cotizacion } from '../cotizaciones/entities/cotizacion.entity';
import type { ResendMailer } from '../mail/resend.mailer';
import type { Usuario } from '../usuarios/entities/usuario.entity';
import type { CotizacionPago } from './entities/cotizacion-pago.entity';
import type { ReciboCaja } from './entities/recibo-caja.entity';
import type { PagosRepository } from './pagos.repository';
import {
  describirEnvioAutomatico,
  PagosService,
  toPagoPublico,
} from './pagos.service';
import type { ReciboPdfService } from './recibo/recibo-pdf.service';

const COT_ID = 'q1';

const cotizacion = (over: Partial<Cotizacion> = {}) =>
  ({
    id: COT_ID,
    numero: 7,
    tipo: 'cotizacion',
    moneda: 'COP',
    total: 1_000_000,
    cliente: { nombresApellidos: 'Ana Pérez', email: 'ana@example.com' },
    ...over,
  }) as Cotizacion;

const pago = (over: Partial<CotizacionPago> = {}) =>
  ({
    id: 'p1',
    cotizacionId: COT_ID,
    metodo: 'bold',
    estado: 'pendiente',
    monto: 400_000,
    descripcion: 'Cotización N.º 007 — Ana Pérez',
    boldPaymentLink: 'LNK_1',
    boldUrl: 'https://checkout.bold.co/LNK_1',
    expiresAt: null,
    pagadoAt: null,
    referencia: null,
    creadoPorId: 'u1',
    creadoPor: null,
    recibo: null,
    createdAt: new Date('2026-12-30T10:00:00Z'),
    ...over,
  }) as CotizacionPago;

const recibo = (over: Partial<ReciboCaja> = {}) =>
  ({
    id: 'r1',
    numero: 3,
    pagoId: 'p1',
    cotizacionId: COT_ID,
    monto: 400_000,
    totalCotizacion: 1_000_000,
    saldoPendiente: 600_000,
    concepto: 'Abono',
    fecha: '2026-12-30',
    anuladoAt: null,
    pago: pago({ estado: 'pagado' }),
    ...over,
  }) as ReciboCaja;

describe('PagosService', () => {
  let service: PagosService;
  let repo: jest.Mocked<
    Pick<
      PagosRepository,
      | 'findByCotizacion'
      | 'findPagoById'
      | 'createPago'
      | 'cambiarEstado'
      | 'findReciboById'
      | 'createRecibo'
      | 'markReciboSent'
      | 'anularRecibo'
    >
  >;
  let cotizaciones: jest.Mocked<Pick<CotizacionesService, 'findById'>>;
  let bold: jest.Mocked<
    Pick<
      BoldPaymentsService,
      | 'isEnabled'
      | 'amountLimits'
      | 'createPaymentLink'
      | 'getPaymentLinkStatus'
    >
  >;
  let pdf: jest.Mocked<Pick<ReciboPdfService, 'obtener'>>;
  let mailer: jest.Mocked<Pick<ResendMailer, 'send'>>;
  const usuario = { id: 'u1', nombre: 'Eder' } as Usuario;
  const PDF = { filename: 'Recibo-003.pdf', content: Buffer.from('%PDF') };

  beforeEach(() => {
    repo = {
      findByCotizacion: jest.fn().mockResolvedValue([]),
      findPagoById: jest.fn().mockResolvedValue(pago()),
      createPago: jest.fn((d) =>
        Promise.resolve({ ...d, id: 'p9', recibo: null } as CotizacionPago),
      ),
      cambiarEstado: jest.fn().mockResolvedValue(true),
      findReciboById: jest.fn().mockResolvedValue(recibo()),
      createRecibo: jest.fn((d) =>
        Promise.resolve({ ...d, id: 'r9', numero: 4 } as ReciboCaja),
      ),
      markReciboSent: jest.fn().mockResolvedValue(undefined),
      anularRecibo: jest.fn().mockResolvedValue(undefined),
    };
    cotizaciones = { findById: jest.fn().mockResolvedValue(cotizacion()) };
    bold = {
      isEnabled: jest.fn().mockReturnValue(true),
      amountLimits: jest.fn().mockReturnValue({ min: 1_000, max: 30_000_000 }),
      createPaymentLink: jest.fn().mockResolvedValue({
        url: 'https://checkout.bold.co/LNK_9',
        paymentLink: 'LNK_9',
        expiresAt: new Date('2027-01-01T00:00:00Z'),
      }),
      getPaymentLinkStatus: jest.fn().mockResolvedValue({
        status: 'ACTIVE',
        transactionId: null,
        paymentMethod: null,
        total: null,
      }),
    };
    pdf = { obtener: jest.fn().mockResolvedValue(PDF) };
    mailer = { send: jest.fn().mockResolvedValue({ id: 'm1' }) };
    service = new PagosService(
      repo as unknown as PagosRepository,
      cotizaciones as unknown as CotizacionesService,
      bold as unknown as BoldPaymentsService,
      pdf as unknown as ReciboPdfService,
      mailer as unknown as ResendMailer,
    );
  });

  describe('estado', () => {
    it('devuelve resumen y pagos públicos', async () => {
      repo.findByCotizacion.mockResolvedValue([
        pago({ estado: 'pagado', monto: 300_000 }),
        pago({ id: 'p2', estado: 'pendiente' }),
      ]);
      const estado = await service.estado(COT_ID);
      expect(estado.resumen).toEqual({
        total: 1_000_000,
        pagado: 300_000,
        saldo: 700_000,
      });
      expect(estado.pagos).toHaveLength(2);
    });

    it('404 si la cotización no existe', async () => {
      cotizaciones.findById.mockRejectedValue(new NotFoundException());
      await expect(service.estado('x')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });

  it('toPagoPublico expone solo id y nombre de quien creó el pago', () => {
    const publico = toPagoPublico(
      pago({
        creadoPor: { id: 'u1', nombre: 'Eder', passwordHash: 'x' } as Usuario,
        recibo: recibo(),
      }),
    );
    expect(publico.creadoPor).toEqual({ id: 'u1', nombre: 'Eder' });
    expect(JSON.stringify(publico)).not.toContain('passwordHash');
    expect(publico.recibo).toMatchObject({ id: 'r1', numero: 3 });
    expect(publico.recibo).not.toHaveProperty('pdfPath');
  });

  describe('crearEnlace', () => {
    it('crea el enlace en Bold con la descripción por defecto y lo guarda pendiente', async () => {
      await service.crearEnlace(COT_ID, { monto: 400_000 }, usuario);
      expect(bold.createPaymentLink).toHaveBeenCalledWith({
        amountCop: 400_000,
        description: 'Cotización N.º 007 — Ana Pérez',
      });
      expect(repo.createPago).toHaveBeenCalledWith(
        expect.objectContaining({
          cotizacionId: COT_ID,
          metodo: 'bold',
          estado: 'pendiente',
          monto: 400_000,
          boldPaymentLink: 'LNK_9',
          boldUrl: 'https://checkout.bold.co/LNK_9',
          expiresAt: new Date('2027-01-01T00:00:00Z'),
          creadoPorId: 'u1',
        }),
      );
    });

    it('usa la descripción indicada (recortada)', async () => {
      await service.crearEnlace(COT_ID, {
        monto: 5_000,
        descripcion: '  Anticipo   tour  ',
      });
      expect(bold.createPaymentLink).toHaveBeenCalledWith({
        amountCop: 5_000,
        description: 'Anticipo tour',
      });
    });

    it('rechaza montos por encima del saldo sin llamar a Bold', async () => {
      repo.findByCotizacion.mockResolvedValue([
        pago({ estado: 'pagado', monto: 900_000 }),
      ]);
      await expect(
        service.crearEnlace(COT_ID, { monto: 200_000 }),
      ).rejects.toThrow(/no puede superar el saldo/);
      expect(bold.createPaymentLink).not.toHaveBeenCalled();
    });

    it('rechaza montos fuera de los límites de Bold', async () => {
      cotizaciones.findById.mockResolvedValue(
        cotizacion({ total: 50_000_000 }),
      );
      await expect(
        service.crearEnlace(COT_ID, { monto: 31_000_000 }),
      ).rejects.toThrow(/Bold acepta montos enteros entre/);
      await expect(service.crearEnlace(COT_ID, { monto: 500 })).rejects.toThrow(
        BadRequestException,
      );
      expect(bold.createPaymentLink).not.toHaveBeenCalled();
    });

    it('503 si Bold no está configurado', async () => {
      bold.isEnabled.mockReturnValue(false);
      await expect(
        service.crearEnlace(COT_ID, { monto: 1_000 }),
      ).rejects.toBeInstanceOf(ServiceUnavailableException);
    });

    it('502 si Bold falla y no guarda nada', async () => {
      bold.createPaymentLink.mockRejectedValue(new Error('500'));
      await expect(
        service.crearEnlace(COT_ID, { monto: 1_000 }),
      ).rejects.toBeInstanceOf(BadGatewayException);
      expect(repo.createPago).not.toHaveBeenCalled();
    });
  });

  describe('registrarManual', () => {
    it('crea el pago pagado y emite su recibo con el saldo resultante', async () => {
      repo.findByCotizacion
        .mockResolvedValueOnce([]) // validación de saldo
        .mockResolvedValueOnce([pago({ estado: 'pagado', monto: 250_000 })]); // al emitir el recibo
      await service.registrarManual(
        COT_ID,
        {
          monto: 250_000,
          metodo: 'efectivo',
          referencia: ' caja 1 ',
          fecha: '2026-12-30',
        },
        usuario,
      );
      expect(repo.createPago).toHaveBeenCalledWith(
        expect.objectContaining({
          metodo: 'efectivo',
          estado: 'pagado',
          monto: 250_000,
          referencia: 'caja 1',
          pagadoAt: new Date('2026-12-30T17:00:00.000Z'),
          creadoPorId: 'u1',
        }),
      );
      expect(repo.createRecibo).toHaveBeenCalledWith({
        pagoId: 'p9',
        cotizacionId: COT_ID,
        monto: 250_000,
        totalCotizacion: 1_000_000,
        saldoPendiente: 750_000,
        concepto: 'Abono a la cotización N.º 007',
        fecha: '2026-12-30',
      });
    });

    it('rechaza fechas futuras y montos inválidos', async () => {
      await expect(
        service.registrarManual(COT_ID, {
          monto: 1,
          metodo: 'otro',
          fecha: '2999-01-01',
        }),
      ).rejects.toThrow(/no puede ser futura/);
      await expect(
        service.registrarManual(COT_ID, { monto: 2_000_000, metodo: 'otro' }),
      ).rejects.toThrow(/no puede superar el saldo/);
      expect(repo.createPago).not.toHaveBeenCalled();
    });
  });

  describe('verificar', () => {
    it('PAID → marca pagado con referencia y emite el recibo', async () => {
      bold.getPaymentLinkStatus.mockResolvedValue({
        status: 'PAID',
        transactionId: 'TX_9',
        paymentMethod: 'PSE',
        total: 400_000,
      });
      repo.findPagoById.mockResolvedValueOnce(pago()).mockResolvedValueOnce(
        pago({
          estado: 'pagado',
          pagadoAt: new Date('2026-12-31T15:00:00Z'),
        }),
      );
      repo.findByCotizacion.mockResolvedValue([pago({ estado: 'pagado' })]);

      const estado = await service.verificar('p1');

      expect(bold.getPaymentLinkStatus).toHaveBeenCalledWith('LNK_1');
      expect(repo.cambiarEstado).toHaveBeenCalledWith(
        'p1',
        ['pendiente', 'vencido'],
        expect.objectContaining({ estado: 'pagado', referencia: 'PSE · TX_9' }),
      );
      expect(repo.createRecibo).toHaveBeenCalledWith(
        expect.objectContaining({
          pagoId: 'p1',
          monto: 400_000,
          saldoPendiente: 600_000,
          fecha: '2026-12-31',
          concepto: 'Cotización N.º 007 — Ana Pérez',
        }),
      );
      expect(estado.estadoBold).toBe('PAID');
    });

    it('ACTIVE/PROCESSING → sigue pendiente, sin recibo', async () => {
      const estado = await service.verificar('p1');
      expect(repo.cambiarEstado).not.toHaveBeenCalled();
      expect(repo.createRecibo).not.toHaveBeenCalled();
      expect(estado.estadoBold).toBe('ACTIVE');
    });

    it('EXPIRED → vencido', async () => {
      bold.getPaymentLinkStatus.mockResolvedValue({
        status: 'EXPIRED',
        transactionId: null,
        paymentMethod: null,
        total: null,
      });
      await service.verificar('p1');
      expect(repo.cambiarEstado).toHaveBeenCalledWith('p1', ['pendiente'], {
        estado: 'vencido',
      });
      expect(repo.createRecibo).not.toHaveBeenCalled();
    });

    it('es idempotente: un pago ya pagado con recibo no consulta a Bold ni crea otro recibo', async () => {
      repo.findPagoById.mockResolvedValue(
        pago({ estado: 'pagado', recibo: recibo() }),
      );
      await service.verificar('p1');
      await service.verificar('p1');
      expect(bold.getPaymentLinkStatus).not.toHaveBeenCalled();
      expect(repo.createRecibo).not.toHaveBeenCalled();
    });

    it('un pago pagado sin recibo lo emite', async () => {
      repo.findPagoById.mockResolvedValue(
        pago({ estado: 'pagado', pagadoAt: new Date('2026-12-31T15:00:00Z') }),
      );
      await service.verificar('p1');
      expect(repo.createRecibo).toHaveBeenCalledTimes(1);
      expect(bold.getPaymentLinkStatus).not.toHaveBeenCalled();
    });

    it('rechaza pagos manuales, anulados y 404', async () => {
      repo.findPagoById.mockResolvedValueOnce(
        pago({ metodo: 'efectivo', boldPaymentLink: null, estado: 'vencido' }),
      );
      await expect(service.verificar('p1')).rejects.toThrow(
        /Solo se verifican/,
      );
      repo.findPagoById.mockResolvedValueOnce(pago({ estado: 'anulado' }));
      await expect(service.verificar('p1')).rejects.toThrow(/anulado/);
      repo.findPagoById.mockResolvedValueOnce(null);
      await expect(service.verificar('p1')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });

    it('502 si Bold no responde', async () => {
      bold.getPaymentLinkStatus.mockRejectedValue(new Error('timeout'));
      await expect(service.verificar('p1')).rejects.toBeInstanceOf(
        BadGatewayException,
      );
    });

    it('503 si Bold no está configurado', async () => {
      bold.isEnabled.mockReturnValue(false);
      await expect(service.verificar('p1')).rejects.toBeInstanceOf(
        ServiceUnavailableException,
      );
    });
  });

  describe('verificar — concurrencia', () => {
    it('si el pago se anuló entre la consulta y el cambio, no emite recibo', async () => {
      bold.getPaymentLinkStatus.mockResolvedValue({
        status: 'PAID',
        transactionId: null,
        paymentMethod: null,
        total: null,
      });
      repo.cambiarEstado.mockResolvedValue(false);
      repo.findPagoById
        .mockResolvedValueOnce(pago())
        .mockResolvedValueOnce(pago({ estado: 'anulado' }));
      const estado = await service.verificar('p1');
      expect(repo.createRecibo).not.toHaveBeenCalled();
      expect(estado.estadoBold).toBe('PAID');
    });
  });

  describe('verificar — envío automático del recibo', () => {
    const PAID = {
      status: 'PAID',
      transactionId: 'TX_1',
      paymentMethod: 'PSE',
      total: 400_000,
    };

    beforeEach(() => {
      bold.getPaymentLinkStatus.mockResolvedValue(PAID);
      repo.findPagoById.mockResolvedValueOnce(pago()).mockResolvedValueOnce(
        pago({
          estado: 'pagado',
          pagadoAt: new Date('2026-12-31T15:00:00Z'),
        }),
      );
      repo.findReciboById.mockResolvedValue(
        recibo({ id: 'r9', numero: 4, enviadoAt: null }),
      );
    });

    it('PAID confirmado → envía el recibo al cliente con PDF y .ics', async () => {
      cotizaciones.findById.mockResolvedValue(
        cotizacion({
          items: [
            { orden: 0, nombre: 'City Tour', fechaServicio: '2027-01-10' },
          ] as Cotizacion['items'],
        }),
      );
      const estado = await service.verificar('p1');
      const msg = mailer.send.mock.calls[0][0];
      expect(msg.to).toBe('ana@example.com');
      expect(msg.attachments).toHaveLength(2);
      expect(repo.markReciboSent).toHaveBeenCalledWith(
        'r9',
        'ana@example.com',
        expect.any(Date),
      );
      expect(estado).toMatchObject({
        estadoBold: 'PAID',
        reciboEnviado: true,
        envioRecibo: 'enviado a ana@example.com',
      });
    });

    it('el estado se lee después del envío (refleja enviado_at)', async () => {
      await service.verificar('p1');
      const ordenEnvio = repo.markReciboSent.mock.invocationCallOrder[0];
      const lecturas = repo.findByCotizacion.mock.invocationCallOrder;
      expect(lecturas[lecturas.length - 1]).toBeGreaterThan(ordenEnvio);
    });

    it('cliente sin email → no envía, recibo sin enviar y lo indica', async () => {
      cotizaciones.findById.mockResolvedValue(
        cotizacion({
          cliente: { nombresApellidos: 'Ana', email: null } as never,
        }),
      );
      const estado = await service.verificar('p1');
      expect(mailer.send).not.toHaveBeenCalled();
      expect(repo.markReciboSent).not.toHaveBeenCalled();
      expect(estado).toMatchObject({
        reciboEnviado: false,
        envioRecibo: 'el cliente no tiene email',
      });
    });

    it('fallo de Resend → el pago sigue pagado, recibo sin enviar, sin lanzar', async () => {
      mailer.send.mockRejectedValue(new BadGatewayException('Resend 500'));
      const estado = await service.verificar('p1');
      expect(repo.createRecibo).toHaveBeenCalledTimes(1);
      expect(repo.markReciboSent).not.toHaveBeenCalled();
      expect(estado).toMatchObject({
        reciboEnviado: false,
        envioRecibo: 'no se pudo enviar: Resend 500',
      });
    });

    it('nunca reenvía un recibo que ya tiene enviado_at', async () => {
      repo.findReciboById.mockResolvedValue(
        recibo({
          id: 'r9',
          enviadoAt: new Date(),
          enviadoA: 'ana@example.com',
        }),
      );
      const estado = await service.verificar('p1');
      expect(mailer.send).not.toHaveBeenCalled();
      expect(estado).toMatchObject({
        reciboEnviado: true,
        envioRecibo: 'ya se había enviado a ana@example.com',
      });
    });

    it('si otro proceso ya lo confirmó (cambio condicional sin efecto) no envía', async () => {
      repo.cambiarEstado.mockResolvedValue(false);
      const estado = await service.verificar('p1');
      expect(mailer.send).not.toHaveBeenCalled();
      expect(estado.reciboEnviado).toBeUndefined();
      expect(estado.envioRecibo).toBeUndefined();
    });

    it('verificación repetida de un pago ya pagado no envía nada', async () => {
      repo.findPagoById.mockReset();
      repo.findPagoById.mockResolvedValue(
        pago({ estado: 'pagado', recibo: recibo({ enviadoAt: null }) }),
      );
      const estado = await service.verificar('p1');
      expect(mailer.send).not.toHaveBeenCalled();
      expect(estado.reciboEnviado).toBeUndefined();
    });

    it.each(['ACTIVE', 'PROCESSING', 'EXPIRED'])(
      'Bold %s → no envía nada',
      async (status) => {
        bold.getPaymentLinkStatus.mockResolvedValue({ ...PAID, status });
        const estado = await service.verificar('p1');
        expect(mailer.send).not.toHaveBeenCalled();
        expect(estado.reciboEnviado).toBeUndefined();
        expect(estado.estadoBold).toBe(status);
      },
    );
  });

  describe('confirmarDesdeWebhook (spec 17)', () => {
    const PAID = {
      status: 'PAID',
      transactionId: 'TX_1',
      paymentMethod: 'PSE',
      total: 400_000,
    };

    beforeEach(() => {
      bold.getPaymentLinkStatus.mockResolvedValue(PAID);
      repo.findPagoById.mockResolvedValueOnce(pago()).mockResolvedValueOnce(
        pago({
          estado: 'pagado',
          pagadoAt: new Date('2026-12-31T15:00:00Z'),
        }),
      );
      repo.findReciboById.mockResolvedValue(
        recibo({ id: 'r9', numero: 4, enviadoAt: null }),
      );
    });

    it('PAID confirmado → pagado, recibo y envío automático con PDF (+ .ics si hay fechas)', async () => {
      cotizaciones.findById.mockResolvedValue(
        cotizacion({
          items: [
            { orden: 0, nombre: 'City Tour', fechaServicio: '2027-01-10' },
          ] as Cotizacion['items'],
        }),
      );
      const r = await service.confirmarDesdeWebhook('p1');
      expect(repo.cambiarEstado).toHaveBeenCalledWith(
        'p1',
        ['pendiente', 'vencido'],
        expect.objectContaining({ estado: 'pagado' }),
      );
      expect(repo.createRecibo).toHaveBeenCalledTimes(1);
      const msg = mailer.send.mock.calls[0][0];
      expect(msg.to).toBe('ana@example.com');
      expect(msg.attachments).toHaveLength(2);
      expect(repo.markReciboSent).toHaveBeenCalledWith(
        'r9',
        'ana@example.com',
        expect.any(Date),
      );
      expect(r).toEqual({
        estadoBold: 'PAID',
        estadoPago: 'pagado',
        confirmado: true,
        reciboNumero: 4,
        reciboEnviado: false,
        envio: { estado: 'enviado', detalle: 'ana@example.com' },
      });
    });

    it('sin fechas en la cotización envía solo el PDF', async () => {
      await service.confirmarDesdeWebhook('p1');
      expect(mailer.send.mock.calls[0][0].attachments).toHaveLength(1);
    });

    it('cliente sin email → no envía y lo indica', async () => {
      cotizaciones.findById.mockResolvedValue(
        cotizacion({
          cliente: { nombresApellidos: 'Ana', email: null } as never,
        }),
      );
      const r = await service.confirmarDesdeWebhook('p1');
      expect(mailer.send).not.toHaveBeenCalled();
      expect(repo.markReciboSent).not.toHaveBeenCalled();
      expect(r.envio).toEqual({ estado: 'sin-email', detalle: null });
      expect(r.confirmado).toBe(true);
    });

    it('fallo de Resend → el pago sigue confirmado, recibo sin marcar enviado', async () => {
      mailer.send.mockRejectedValue(new BadGatewayException('Resend 500'));
      const r = await service.confirmarDesdeWebhook('p1');
      expect(r.confirmado).toBe(true);
      expect(r.envio).toEqual({ estado: 'error', detalle: 'Resend 500' });
      expect(repo.markReciboSent).not.toHaveBeenCalled();
    });

    it('si otro proceso ya lo confirmó (cambio condicional sin efecto) no envía', async () => {
      repo.cambiarEstado.mockResolvedValue(false);
      const r = await service.confirmarDesdeWebhook('p1');
      expect(r.confirmado).toBe(false);
      expect(mailer.send).not.toHaveBeenCalled();
    });

    it('un pago ya pagado no reconsulta a Bold ni reenvía', async () => {
      repo.findPagoById.mockReset();
      repo.findPagoById.mockResolvedValue(
        pago({ estado: 'pagado', recibo: recibo({ numero: 3 }) }),
      );
      const r = await service.confirmarDesdeWebhook('p1');
      expect(bold.getPaymentLinkStatus).not.toHaveBeenCalled();
      expect(mailer.send).not.toHaveBeenCalled();
      expect(r).toMatchObject({
        estadoBold: null,
        confirmado: false,
        reciboNumero: 3,
        reciboEnviado: false,
        envio: null,
      });
    });

    it('un pago anulado no se toca', async () => {
      repo.findPagoById.mockReset();
      repo.findPagoById.mockResolvedValue(pago({ estado: 'anulado' }));
      const r = await service.confirmarDesdeWebhook('p1');
      expect(bold.getPaymentLinkStatus).not.toHaveBeenCalled();
      expect(r.estadoPago).toBe('anulado');
    });

    it('Bold sin PAID → no confirma ni envía', async () => {
      bold.getPaymentLinkStatus.mockResolvedValue({
        ...PAID,
        status: 'ACTIVE',
      });
      const r = await service.confirmarDesdeWebhook('p1');
      expect(r).toMatchObject({ estadoBold: 'ACTIVE', confirmado: false });
      expect(repo.cambiarEstado).not.toHaveBeenCalled();
      expect(mailer.send).not.toHaveBeenCalled();
    });

    it('propaga el fallo de Bold (queda como error del evento)', async () => {
      bold.getPaymentLinkStatus.mockRejectedValue(new Error('timeout'));
      await expect(service.confirmarDesdeWebhook('p1')).rejects.toBeInstanceOf(
        BadGatewayException,
      );
    });
  });

  describe('describirEnvioAutomatico', () => {
    it.each([
      [{ estado: 'enviado', detalle: 'a@b.co' }, true, 'enviado a a@b.co'],
      [
        { estado: 'ya-enviado', detalle: 'a@b.co' },
        true,
        'ya se había enviado a a@b.co',
      ],
      [
        { estado: 'ya-enviado', detalle: null },
        true,
        'ya se había enviado a el cliente',
      ],
      [
        { estado: 'sin-email', detalle: null },
        false,
        'el cliente no tiene email',
      ],
      [{ estado: 'anulado', detalle: null }, false, 'el recibo está anulado'],
      [
        { estado: 'error', detalle: 'Resend 500' },
        false,
        'no se pudo enviar: Resend 500',
      ],
      [
        { estado: 'error', detalle: null },
        false,
        'no se pudo enviar: error desconocido',
      ],
    ] as const)('%o', (envio, reciboEnviado, envioRecibo) => {
      expect(describirEnvioAutomatico(envio)).toEqual({
        reciboEnviado,
        envioRecibo,
      });
    });
  });

  describe('enviarReciboAutomatico (spec 17)', () => {
    it('nunca reenvía un recibo que ya tiene enviado_at', async () => {
      repo.findReciboById.mockResolvedValue(
        recibo({ enviadoAt: new Date(), enviadoA: 'ana@example.com' }),
      );
      await expect(service.enviarReciboAutomatico('r1')).resolves.toEqual({
        estado: 'ya-enviado',
        detalle: 'ana@example.com',
      });
      expect(mailer.send).not.toHaveBeenCalled();
    });

    it('no envía recibos anulados', async () => {
      repo.findReciboById.mockResolvedValue(
        recibo({ enviadoAt: null, anuladoAt: new Date() }),
      );
      await expect(service.enviarReciboAutomatico('r1')).resolves.toEqual({
        estado: 'anulado',
        detalle: null,
      });
    });

    it('no lanza si el recibo no existe', async () => {
      repo.findReciboById.mockResolvedValue(null);
      const r = await service.enviarReciboAutomatico('r1');
      expect(r.estado).toBe('error');
    });
  });

  describe('anular', () => {
    it('anula el pago y su recibo', async () => {
      repo.findPagoById.mockResolvedValue(
        pago({ estado: 'pagado', recibo: recibo() }),
      );
      await service.anular('p1');
      expect(repo.cambiarEstado).toHaveBeenCalledWith(
        'p1',
        ['pendiente', 'pagado', 'vencido'],
        { estado: 'anulado' },
      );
      expect(repo.anularRecibo).toHaveBeenCalledWith('p1', expect.any(Date));
    });

    it('un enlace sin recibo solo cambia de estado; anular dos veces no hace nada', async () => {
      await service.anular('p1');
      expect(repo.anularRecibo).not.toHaveBeenCalled();
      repo.cambiarEstado.mockClear();
      repo.findPagoById.mockResolvedValue(pago({ estado: 'anulado' }));
      await service.anular('p1');
      expect(repo.cambiarEstado).not.toHaveBeenCalled();
    });
  });

  describe('recibos', () => {
    it('obtenerReciboPdf usa el recibo, su pago y la cotización', async () => {
      await expect(service.obtenerReciboPdf('r1')).resolves.toBe(PDF);
      expect(pdf.obtener).toHaveBeenCalledWith(
        expect.objectContaining({ id: 'r1' }),
        expect.objectContaining({ id: 'p1' }),
        expect.objectContaining({ id: COT_ID }),
      );
    });

    it('404 si el recibo no existe', async () => {
      repo.findReciboById.mockResolvedValue(null);
      await expect(service.obtenerReciboPdf('x')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });

    it('enviarRecibo manda el PDF adjunto al email del cliente y registra el envío', async () => {
      await service.enviarRecibo('r1', { cc: ['jefe@example.com'] });
      expect(mailer.send).toHaveBeenCalledWith(
        expect.objectContaining({
          to: 'ana@example.com',
          cc: ['jefe@example.com'],
          subject: 'Recibo de caja N.º 003 — Luxury Horizon',
          attachments: [{ filename: PDF.filename, content: PDF.content }],
        }),
      );
      expect(repo.markReciboSent).toHaveBeenCalledWith(
        'r1',
        'ana@example.com, jefe@example.com',
        expect.any(Date),
      );
    });

    it('enviarRecibo con incluirCalendario adjunta el .ics y los botones de Google (spec 16)', async () => {
      cotizaciones.findById.mockResolvedValue(
        cotizacion({
          items: [
            {
              orden: 0,
              nombre: 'City Tour',
              fechaServicio: '2027-01-10',
              horaInicio: '08:00',
              horaFin: '12:00',
            },
          ] as Cotizacion['items'],
        }),
      );
      await service.enviarRecibo('r1', { incluirCalendario: true });
      const msg = mailer.send.mock.calls[0][0];
      expect(msg.attachments).toHaveLength(2);
      expect(msg.attachments![1]).toMatchObject({
        filename: 'itinerario-007.ics',
        contentType: 'text/calendar; charset=utf-8; method=PUBLISH',
      });
      expect(msg.attachments![1].content.toString('utf8')).toContain(
        'DTSTART:20270110T130000Z',
      );
      expect(msg.html).toContain('+ Google Calendar');
    });

    it('enviarRecibo sin incluirCalendario o sin fechas envía solo el PDF', async () => {
      await service.enviarRecibo('r1', { incluirCalendario: true });
      expect(mailer.send.mock.calls[0][0].attachments).toHaveLength(1);
      await service.enviarRecibo('r1', {});
      expect(mailer.send.mock.calls[1][0].attachments).toHaveLength(1);
      expect(mailer.send.mock.calls[1][0].html).not.toContain(
        'Google Calendar',
      );
    });

    it('enviarRecibo usa el destinatario indicado', async () => {
      await service.enviarRecibo('r1', { to: 'otro@example.com' });
      expect(mailer.send).toHaveBeenCalledWith(
        expect.objectContaining({ to: 'otro@example.com' }),
      );
    });

    it('no envía recibos anulados ni sin destinatario', async () => {
      repo.findReciboById.mockResolvedValueOnce(
        recibo({ anuladoAt: new Date() }),
      );
      await expect(service.enviarRecibo('r1', {})).rejects.toThrow(/anulado/);
      cotizaciones.findById.mockResolvedValueOnce(
        cotizacion({ cliente: undefined }),
      );
      await expect(service.enviarRecibo('r1', {})).rejects.toThrow(
        /no tiene email/,
      );
      expect(mailer.send).not.toHaveBeenCalled();
    });

    it('si falla el email no lo marca como enviado', async () => {
      mailer.send.mockRejectedValue(new BadGatewayException('Resend'));
      await expect(service.enviarRecibo('r1', {})).rejects.toBeInstanceOf(
        BadGatewayException,
      );
      expect(repo.markReciboSent).not.toHaveBeenCalled();
    });
  });
});
