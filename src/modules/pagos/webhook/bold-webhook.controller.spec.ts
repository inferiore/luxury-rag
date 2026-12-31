import { UnauthorizedException } from '@nestjs/common';
import type { RawBodyRequest } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { IS_PUBLIC_KEY } from '../../auth/decorators/public.decorator';
import { ROLES_KEY } from '../../auth/decorators/roles.decorator';
import { BoldWebhookController } from './bold-webhook.controller';
import type { BoldWebhookService } from './bold-webhook.service';

describe('BoldWebhookController', () => {
  let service: jest.Mocked<Pick<BoldWebhookService, 'recibir' | 'listar'>>;
  let controller: BoldWebhookController;
  const RAW = Buffer.from('{"id":"e1"}');
  const req = { rawBody: RAW } as RawBodyRequest<Request>;

  beforeEach(() => {
    service = {
      recibir: jest.fn(),
      listar: jest.fn().mockResolvedValue({ items: [], total: 0 }),
    };
    controller = new BoldWebhookController(
      service as unknown as BoldWebhookService,
    );
  });

  it('pasa el cuerpo CRUDO, la firma y el content-type al servicio y responde sin esperar el procesamiento', async () => {
    service.recibir.mockResolvedValue({
      aceptado: true,
      eventoId: 'ev1',
      duplicado: false,
      // Nunca se resuelve: si el controlador la esperara, la prueba no terminaría.
      procesamiento: new Promise<void>(() => undefined),
    });
    await expect(
      controller.recibir(req, 'firma', 'application/json'),
    ).resolves.toEqual({ ok: true, duplicado: false });
    expect(service.recibir).toHaveBeenCalledWith({
      rawBody: RAW,
      firma: 'firma',
      contentType: 'application/json',
    });
  });

  it('responde 401 si el servicio no acepta la notificación', async () => {
    service.recibir.mockResolvedValue({
      aceptado: false,
      eventoId: 'ev2',
      duplicado: false,
      motivo: 'Firma inválida',
    });
    await expect(controller.recibir(req, 'mala')).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('informa los duplicados con 200', async () => {
    service.recibir.mockResolvedValue({
      aceptado: true,
      eventoId: 'ev1',
      duplicado: true,
    });
    await expect(controller.recibir(req, 'f')).resolves.toEqual({
      ok: true,
      duplicado: true,
    });
  });

  it('listar delega con los filtros', async () => {
    await controller.listar({ page: 2, limit: 20, pagoId: 'p1' });
    expect(service.listar).toHaveBeenCalledWith({
      page: 2,
      limit: 20,
      pagoId: 'p1',
    });
  });

  it('solo el POST es público; la lista de eventos es solo admin', () => {
    const r = new Reflector();
    const proto = BoldWebhookController.prototype;
    expect(r.get<boolean>(IS_PUBLIC_KEY, proto.recibir)).toBe(true);
    expect(r.get<string[]>(ROLES_KEY, proto.recibir)).toBeUndefined();
    expect(r.get<boolean>(IS_PUBLIC_KEY, proto.listar)).toBeUndefined();
    expect(r.get<string[]>(ROLES_KEY, proto.listar)).toEqual(['admin']);
  });
});
