import type { Usuario } from '../usuarios/entities/usuario.entity';
import { RequestMethod } from '@nestjs/common';
import { METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import { Reflector } from '@nestjs/core';
import { ALLOW_API_KEY } from '../auth/decorators/allow-api-key.decorator';
import { IS_PUBLIC_KEY } from '../auth/decorators/public.decorator';
import { ROLES_KEY } from '../auth/decorators/roles.decorator';
import { CotizacionesController } from './cotizaciones.controller';
import { CotizacionesService } from './cotizaciones.service';

describe('CotizacionesController', () => {
  let controller: CotizacionesController;
  let service: jest.Mocked<
    Pick<
      CotizacionesService,
      | 'findRecent'
      | 'findById'
      | 'create'
      | 'update'
      | 'enviar'
      | 'obtenerPdf'
      | 'obtenerCalendario'
    >
  >;
  const dto = {
    clienteId: 'c1',
    items: [{ nombre: 'X', cantidad: 1, precioUnitario: 1 }],
  };

  beforeEach(() => {
    service = {
      findRecent: jest.fn().mockResolvedValue([]),
      findById: jest.fn().mockResolvedValue({ id: 'q1' }),
      create: jest.fn().mockResolvedValue({ id: 'q1' }),
      update: jest.fn().mockResolvedValue({ id: 'q1' }),
      enviar: jest.fn().mockResolvedValue({ id: 'q1' }),
      obtenerPdf: jest.fn().mockResolvedValue({
        filename: 'Itinerario-007.pdf',
        content: Buffer.from('%PDF-1.3'),
      }),
      obtenerCalendario: jest.fn().mockResolvedValue({
        filename: 'itinerario-007.ics',
        content: Buffer.from('BEGIN:VCALENDAR\r\n'),
        eventos: [],
      }),
    };
    controller = new CotizacionesController(
      service as unknown as CotizacionesService,
    );
  });

  it('cualquier usuario con sesión puede usarlo (sin rol requerido)', () => {
    expect(
      new Reflector().get(ROLES_KEY, CotizacionesController),
    ).toBeUndefined();
  });

  it('list pasa la búsqueda', async () => {
    await controller.list({ search: '12' });
    expect(service.findRecent).toHaveBeenCalledWith('12');
  });

  it('findOne, create, update y enviar delegan', async () => {
    await controller.findOne('q1');
    expect(service.findById).toHaveBeenCalledWith('q1');
    // Spec 18: el usuario actual queda como "elaborado por".
    const usuario = { id: 'u1', nombre: 'Eder' } as Usuario;
    await controller.create(dto, usuario);
    expect(service.create).toHaveBeenCalledWith(dto, usuario);
    await controller.update('q1', dto, usuario);
    expect(service.update).toHaveBeenCalledWith('q1', dto, usuario);
    await controller.enviar('q1', { to: 'a@x.com' });
    expect(service.enviar).toHaveBeenCalledWith('q1', { to: 'a@x.com' });
  });

  it('pdf devuelve el archivo como descarga application/pdf', async () => {
    const file = await controller.pdf('q1');
    expect(service.obtenerPdf).toHaveBeenCalledWith('q1');
    expect(file.getHeaders()).toEqual({
      type: 'application/pdf',
      disposition: 'attachment; filename="Itinerario-007.pdf"',
      length: 8,
    });
    const chunks: Buffer[] = [];
    for await (const chunk of file.getStream()) chunks.push(chunk as Buffer);
    expect(Buffer.concat(chunks).toString()).toBe('%PDF-1.3');
  });

  it('calendario devuelve el .ics como descarga text/calendar (spec 16)', async () => {
    const file = await controller.calendario('q1');
    expect(service.obtenerCalendario).toHaveBeenCalledWith('q1');
    expect(file.getHeaders()).toEqual({
      type: 'text/calendar; charset=utf-8; method=PUBLISH',
      disposition: 'attachment; filename="itinerario-007.ics"',
      length: 17,
    });
    const chunks: Buffer[] = [];
    for await (const chunk of file.getStream()) chunks.push(chunk as Buffer);
    expect(Buffer.concat(chunks).toString()).toBe('BEGIN:VCALENDAR\r\n');
  });

  it('calendario no es público ni acepta API key (requiere sesión)', () => {
    const reflector = new Reflector();
    const handler = Object.getOwnPropertyDescriptor(
      CotizacionesController.prototype,
      'calendario',
    )!.value as () => unknown;
    expect(reflector.get(IS_PUBLIC_KEY, handler)).toBeUndefined();
    expect(reflector.get(ALLOW_API_KEY, handler)).toBeUndefined();
  });

  it('la ruta del calendario es GET :id/calendario.ics', () => {
    const handler = Object.getOwnPropertyDescriptor(
      CotizacionesController.prototype,
      'calendario',
    )!.value as () => unknown;
    expect(Reflect.getMetadata(PATH_METADATA, handler)).toBe(
      ':id/calendario.ics',
    );
    expect(Reflect.getMetadata(METHOD_METADATA, handler)).toBe(
      RequestMethod.GET,
    );
  });
});
