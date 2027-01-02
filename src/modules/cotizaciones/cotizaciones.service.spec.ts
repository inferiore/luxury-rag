import { BadRequestException, NotFoundException } from '@nestjs/common';
import { ClientesService } from '../clientes/clientes.service';
import { Producto } from '../productos/entities/producto.entity';
import { ProductosService } from '../productos/productos.service';
import { CotizacionesRepository } from './cotizaciones.repository';
import { conAutor, CotizacionesService } from './cotizaciones.service';
import { UpsertCotizacionDto } from './dto/cotizacion.dto';
import { Cotizacion } from './entities/cotizacion.entity';
import { ResendMailer } from '../mail/resend.mailer';
import { CotizacionPdfService } from './pdf/cotizacion-pdf.service';
import { ProveedoresService } from '../proveedores/proveedores.service';

describe('CotizacionesService', () => {
  let service: CotizacionesService;
  let repository: jest.Mocked<
    Pick<
      CotizacionesRepository,
      | 'createWithItems'
      | 'replaceWithItems'
      | 'findById'
      | 'findRecent'
      | 'markSent'
      | 'pagadoPorCotizacion'
    >
  >;
  let clientes: jest.Mocked<Pick<ClientesService, 'findById'>>;
  let productos: jest.Mocked<Pick<ProductosService, 'findManyByIds'>>;
  let mailer: jest.Mocked<Pick<ResendMailer, 'send'>>;
  let pdfService: jest.Mocked<Pick<CotizacionPdfService, 'obtener'>>;
  let proveedores: jest.Mocked<Pick<ProveedoresService, 'assertExisten'>>;
  const PDF = { filename: 'Cotizacion-001.pdf', content: Buffer.from('%PDF') };

  const PRODUCTO_ID = '11111111-1111-4111-8111-111111111111';
  const cotizacion = (over: Partial<Cotizacion> = {}) =>
    ({
      id: 'q1',
      numero: 1,
      tipo: 'cotizacion',
      moneda: 'COP',
      fechaEmision: '2027-01-01',
      subtotal: 0,
      descuento: 0,
      total: 0,
      observaciones: null,
      cliente: { nombresApellidos: 'Ana', email: 'ana@x.com' },
      items: [],
      ...over,
    }) as Cotizacion;

  const dto = (
    over: Partial<UpsertCotizacionDto> = {},
  ): UpsertCotizacionDto => ({
    clienteId: 'c1',
    items: [{ productoId: PRODUCTO_ID, cantidad: 2, precioUnitario: 390000 }],
    ...over,
  });

  beforeEach(() => {
    repository = {
      createWithItems: jest.fn().mockResolvedValue('q1'),
      replaceWithItems: jest.fn().mockResolvedValue(undefined),
      findById: jest.fn().mockResolvedValue(cotizacion()),
      findRecent: jest.fn().mockResolvedValue([]),
      markSent: jest.fn().mockResolvedValue(undefined),
      pagadoPorCotizacion: jest.fn().mockResolvedValue(new Map()),
    };
    clientes = { findById: jest.fn().mockResolvedValue({ id: 'c1' }) };
    productos = {
      findManyByIds: jest
        .fn()
        .mockResolvedValue(
          new Map([
            [PRODUCTO_ID, { id: PRODUCTO_ID, nombre: 'Pao Pao' } as Producto],
          ]),
        ),
    };
    mailer = { send: jest.fn().mockResolvedValue({ id: 'em_1' }) };
    pdfService = { obtener: jest.fn().mockResolvedValue(PDF) };
    proveedores = { assertExisten: jest.fn().mockResolvedValue(undefined) };
    service = new CotizacionesService(
      repository as unknown as CotizacionesRepository,
      clientes as unknown as ClientesService,
      productos as unknown as ProductosService,
      mailer as unknown as ResendMailer,
      pdfService as unknown as CotizacionPdfService,
      proveedores as unknown as ProveedoresService,
    );
  });

  it('findRecent delega la búsqueda', async () => {
    await service.findRecent('ana');
    expect(repository.findRecent).toHaveBeenCalledWith('ana');
  });

  it('findRecent agrega lo pagado y el saldo de cada cotización', async () => {
    repository.findRecent.mockResolvedValue([
      { id: 'q1', total: 1000 } as Cotizacion,
      { id: 'q2', total: 500 } as Cotizacion,
    ]);
    repository.pagadoPorCotizacion.mockResolvedValue(new Map([['q1', 400]]));
    const lista = await service.findRecent();
    expect(repository.pagadoPorCotizacion).toHaveBeenCalledWith(['q1', 'q2']);
    expect(lista.map((c) => [c.id, c.pagado, c.saldo])).toEqual([
      ['q1', 400, 600],
      ['q2', 0, 500],
    ]);
  });

  it('findById lanza 404 si no existe', async () => {
    repository.findById.mockResolvedValue(null);
    await expect(service.findById('x')).rejects.toThrow(NotFoundException);
  });

  describe('create', () => {
    it('copia el nombre del producto, calcula totales y devuelve la cotización guardada', async () => {
      const result = await service.create(dto({ descuento: 80000 }));
      const [header, items] = repository.createWithItems.mock.calls[0];
      expect(header).toMatchObject({
        clienteId: 'c1',
        tipo: 'cotizacion',
        moneda: 'COP',
        subtotal: 780000,
        descuento: 80000,
        total: 700000,
        observaciones: null,
      });
      expect(header.fechaEmision).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(items).toEqual([
        {
          productoId: PRODUCTO_ID,
          orden: 0,
          nombre: 'Pao Pao',
          descripcion: null,
          fechaServicio: null,
          horaInicio: null,
          horaFin: null,
          cantidad: 2,
          precioUnitario: 390000,
          subtotal: 780000,
          proveedorId: null,
          netoUnitario: null,
          cobroOperador: null,
          cancelado: false,
        },
      ]);
      expect(result.id).toBe('q1');
    });

    it('respeta nombre, fecha y tipo enviados', async () => {
      await service.create(
        dto({
          tipo: 'itinerario',
          fechaEmision: '2027-02-01',
          items: [
            {
              productoId: PRODUCTO_ID,
              nombre: 'Pao Pao (VIP)',
              fechaServicio: '2027-02-10',
              cantidad: 1,
              precioUnitario: 1,
            },
          ],
        }),
      );
      const [header, items] = repository.createWithItems.mock.calls[0];
      expect(header.tipo).toBe('itinerario');
      expect(header.fechaEmision).toBe('2027-02-01');
      expect(items[0]).toMatchObject({
        nombre: 'Pao Pao (VIP)',
        fechaServicio: '2027-02-10',
      });
    });

    it('copia el horario del producto si la línea no lo trae (spec 16)', async () => {
      productos.findManyByIds.mockResolvedValue(
        new Map([
          [
            PRODUCTO_ID,
            {
              id: PRODUCTO_ID,
              nombre: 'City Tour',
              horaInicio: '13:00',
              horaFin: '17:00',
            } as Producto,
          ],
        ]),
      );
      await service.create(dto());
      const [, items] = repository.createWithItems.mock.calls[0];
      expect(items[0]).toMatchObject({ horaInicio: '13:00', horaFin: '17:00' });
    });

    it('respeta el horario editado en la línea, y null = sin hora', async () => {
      productos.findManyByIds.mockResolvedValue(
        new Map([
          [
            PRODUCTO_ID,
            {
              id: PRODUCTO_ID,
              nombre: 'City Tour',
              horaInicio: '08:00',
              horaFin: '12:00',
            } as Producto,
          ],
        ]),
      );
      await service.create(
        dto({
          items: [
            {
              productoId: PRODUCTO_ID,
              horaInicio: '09:30',
              horaFin: null,
              cantidad: 1,
              precioUnitario: 1,
            },
          ],
        }),
      );
      const [, items] = repository.createWithItems.mock.calls[0];
      expect(items[0]).toMatchObject({ horaInicio: '09:30', horaFin: null });
    });

    it('rechaza una línea cuyo fin no es posterior al inicio', async () => {
      await expect(
        service.create(
          dto({
            items: [
              {
                productoId: PRODUCTO_ID,
                horaInicio: '12:00',
                horaFin: '08:00',
                cantidad: 1,
                precioUnitario: 1,
              },
            ],
          }),
        ),
      ).rejects.toThrow('La línea 1: la hora de fin debe ser posterior');
      expect(repository.createWithItems).not.toHaveBeenCalled();
    });

    it('acepta líneas libres sin producto si traen nombre', async () => {
      productos.findManyByIds.mockResolvedValue(new Map());
      await service.create(
        dto({
          items: [{ nombre: 'Traslado', cantidad: 1, precioUnitario: 50000 }],
        }),
      );
      expect(productos.findManyByIds).toHaveBeenCalledWith([]);
      expect(repository.createWithItems.mock.calls[0][1][0]).toMatchObject({
        productoId: null,
        nombre: 'Traslado',
      });
    });

    it('rechaza líneas sin producto ni nombre', async () => {
      productos.findManyByIds.mockResolvedValue(new Map());
      await expect(
        service.create(dto({ items: [{ cantidad: 1, precioUnitario: 1 }] })),
      ).rejects.toThrow(BadRequestException);
    });

    it('propaga 404 si el cliente no existe', async () => {
      clientes.findById.mockRejectedValue(new NotFoundException());
      await expect(service.create(dto())).rejects.toThrow(NotFoundException);
      expect(repository.createWithItems).not.toHaveBeenCalled();
    });
  });

  describe('create — elaborado por (spec 18)', () => {
    it('guarda al usuario que la crea', async () => {
      await service.create(dto(), { id: 'u7' });
      const [header] = repository.createWithItems.mock.calls[0];
      expect(header).toMatchObject({ elaboradoPorId: 'u7' });
    });

    it('sin usuario no toca elaborado_por', async () => {
      await service.create(dto());
      const [header] = repository.createWithItems.mock.calls[0];
      expect(header).not.toHaveProperty('elaboradoPorId');
    });
  });

  describe('conAutor', () => {
    it('agrega elaboradoPorId solo si hay usuario', () => {
      const h = { clienteId: 'c1' } as Parameters<typeof conAutor>[0];
      expect(conAutor(h, { id: 'u1' })).toEqual({
        clienteId: 'c1',
        elaboradoPorId: 'u1',
      });
      expect(conAutor(h)).toBe(h);
    });
  });

  describe('update', () => {
    it('conserva la fecha de emisión original si no se envía', async () => {
      repository.findById.mockResolvedValue(
        cotizacion({ fechaEmision: '2026-12-01' }),
      );
      await service.update('q1', dto());
      const [id, header] = repository.replaceWithItems.mock.calls[0];
      expect(id).toBe('q1');
      expect(header.fechaEmision).toBe('2026-12-01');
    });

    it('guarda quién la editó como "elaborado por" (spec 18)', async () => {
      await service.update('q1', dto(), { id: 'u7' });
      const [, header] = repository.replaceWithItems.mock.calls[0];
      expect(header).toMatchObject({ elaboradoPorId: 'u7' });
    });

    it('lanza 404 si la cotización no existe', async () => {
      repository.findById.mockResolvedValue(null);
      await expect(service.update('x', dto())).rejects.toThrow(
        NotFoundException,
      );
      expect(repository.replaceWithItems).not.toHaveBeenCalled();
    });
  });

  describe('obtenerPdf', () => {
    it('carga la cotización y delega en el servicio de PDF', async () => {
      await expect(service.obtenerPdf('q1')).resolves.toBe(PDF);
      expect(repository.findById).toHaveBeenCalledWith('q1');
      expect(pdfService.obtener).toHaveBeenCalledWith(
        expect.objectContaining({ id: 'q1' }),
      );
    });

    it('404 si la cotización no existe', async () => {
      repository.findById.mockResolvedValue(null);
      await expect(service.obtenerPdf('q9')).rejects.toThrow(NotFoundException);
      expect(pdfService.obtener).not.toHaveBeenCalled();
    });
  });

  describe('obtenerCalendario', () => {
    it('genera el .ics con un evento por línea con fecha', async () => {
      repository.findById.mockResolvedValue(
        cotizacion({
          numero: 7,
          items: [
            {
              orden: 0,
              nombre: 'City Tour',
              fechaServicio: '2027-01-10',
              horaInicio: '08:00',
              horaFin: '12:00',
            },
            { orden: 1, nombre: 'Sin fecha', fechaServicio: null },
          ] as Cotizacion['items'],
        }),
      );
      const cal = await service.obtenerCalendario('q1');
      expect(cal.filename).toBe('itinerario-007.ics');
      expect(cal.eventos).toHaveLength(1);
      expect(cal.content.toString('utf8')).toContain(
        'DTSTART:20270110T130000Z',
      );
    });

    it('400 si ninguna línea tiene fecha', async () => {
      await expect(service.obtenerCalendario('q1')).rejects.toThrow(
        BadRequestException,
      );
    });

    it('404 si la cotización no existe', async () => {
      repository.findById.mockResolvedValue(null);
      await expect(service.obtenerCalendario('x')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('enviar', () => {
    const conFecha = () =>
      cotizacion({
        items: [
          {
            orden: 0,
            nombre: 'City Tour',
            fechaServicio: '2027-01-10',
            horaInicio: '13:00',
            horaFin: '17:00',
          },
        ] as Cotizacion['items'],
      });

    it('con incluirCalendario adjunta el .ics y agrega los botones de Google', async () => {
      repository.findById.mockResolvedValue(conFecha());
      await service.enviar('q1', { incluirCalendario: true });
      const msg = mailer.send.mock.calls[0][0];
      expect(msg.attachments).toHaveLength(2);
      expect(msg.attachments![1]).toMatchObject({
        filename: 'itinerario-001.ics',
        contentType: 'text/calendar; charset=utf-8; method=PUBLISH',
      });
      expect(msg.attachments![1].content.toString('utf8')).toContain(
        'BEGIN:VCALENDAR',
      );
      expect(msg.html).toContain('+ Google Calendar');
      expect(msg.html).toContain('calendar.google.com/calendar/render');
      expect(msg.text).toContain('Recordatorios de calendario');
    });

    it('sin incluirCalendario no adjunta el .ics (por defecto)', async () => {
      repository.findById.mockResolvedValue(conFecha());
      await service.enviar('q1', {});
      const msg = mailer.send.mock.calls[0][0];
      expect(msg.attachments).toHaveLength(1);
      expect(msg.html).not.toContain('Google Calendar');
    });

    it('con incluirCalendario pero sin líneas con fecha envía solo el PDF', async () => {
      await service.enviar('q1', { incluirCalendario: true });
      const msg = mailer.send.mock.calls[0][0];
      expect(msg.attachments).toHaveLength(1);
      expect(repository.markSent).toHaveBeenCalled();
    });

    it('envía al email del cliente y marca como enviada', async () => {
      await service.enviar('q1', {});
      const msg = mailer.send.mock.calls[0][0];
      expect(msg.to).toBe('ana@x.com');
      expect(msg.subject).toContain('N.º 001');
      expect(repository.markSent).toHaveBeenCalledWith(
        'q1',
        'ana@x.com',
        expect.any(Date),
      );
    });

    it('usa el destinatario y cc indicados', async () => {
      await service.enviar('q1', { to: 'otro@x.com', cc: ['c@x.com'] });
      expect(mailer.send.mock.calls[0][0]).toMatchObject({
        to: 'otro@x.com',
        cc: ['c@x.com'],
      });
    });

    it('rechaza si no hay destinatario', async () => {
      repository.findById.mockResolvedValue(
        cotizacion({ cliente: { email: null } as Cotizacion['cliente'] }),
      );
      await expect(service.enviar('q1', {})).rejects.toThrow(
        BadRequestException,
      );
      expect(mailer.send).not.toHaveBeenCalled();
    });

    it('adjunta el PDF de la cotización', async () => {
      await service.enviar('q1', {});
      expect(pdfService.obtener).toHaveBeenCalledWith(
        expect.objectContaining({ id: 'q1' }),
      );
      expect(mailer.send.mock.calls[0][0].attachments).toEqual([
        { filename: 'Cotizacion-001.pdf', content: PDF.content },
      ]);
    });

    it('si el PDF no se puede generar no envía ni marca como enviada', async () => {
      pdfService.obtener.mockRejectedValue(new Error('pdf roto'));
      await expect(service.enviar('q1', {})).rejects.toThrow('pdf roto');
      expect(mailer.send).not.toHaveBeenCalled();
      expect(repository.markSent).not.toHaveBeenCalled();
    });

    it('no marca como enviada si el envío falla', async () => {
      mailer.send.mockRejectedValue(new Error('resend down'));
      await expect(service.enviar('q1', {})).rejects.toThrow('resend down');
      expect(repository.markSent).not.toHaveBeenCalled();
    });
  });
  describe('operador, neto y cobro del operador (spec 19)', () => {
    const OPERADOR = '22222222-2222-4222-8222-222222222222';
    const OTRO = '33333333-3333-4333-8333-333333333333';
    beforeEach(() => {
      productos.findManyByIds.mockResolvedValue(
        new Map([
          [
            PRODUCTO_ID,
            {
              id: PRODUCTO_ID,
              nombre: 'Tour',
              neto: 50000,
              proveedorId: OPERADOR,
            } as Producto,
          ],
        ]),
      );
    });

    it('copia operador y neto del tour si la línea no los trae; cobro NULL (caso A)', async () => {
      await service.create(dto());
      const [, items] = repository.createWithItems.mock.calls[0];
      expect(items[0]).toMatchObject({
        proveedorId: OPERADOR,
        netoUnitario: 50000,
        cobroOperador: null,
        cancelado: false,
      });
      expect(proveedores.assertExisten).toHaveBeenCalledWith([OPERADOR]);
    });

    it('respeta los valores editados en la línea y null = sin operador / sin neto', async () => {
      await service.update(
        'q1',
        dto({
          items: [
            {
              productoId: PRODUCTO_ID,
              cantidad: 2,
              precioUnitario: 85000,
              proveedorId: OTRO,
              netoUnitario: 45000,
              cobroOperador: 0,
              cancelado: true,
            },
            {
              productoId: PRODUCTO_ID,
              cantidad: 1,
              precioUnitario: 85000,
              proveedorId: null,
              netoUnitario: null,
            },
          ],
        }),
      );
      const [, , items] = repository.replaceWithItems.mock.calls[0];
      expect(items[0]).toMatchObject({
        proveedorId: OTRO,
        netoUnitario: 45000,
        cobroOperador: 0,
        cancelado: true,
      });
      expect(items[1]).toMatchObject({ proveedorId: null, netoUnitario: null });
      expect(proveedores.assertExisten).toHaveBeenCalledWith([OTRO, null]);
    });

    it('no guarda si un operador no existe', async () => {
      proveedores.assertExisten.mockRejectedValue(
        new BadRequestException('Operadores no encontrados'),
      );
      await expect(service.create(dto())).rejects.toThrow(BadRequestException);
      expect(repository.createWithItems).not.toHaveBeenCalled();
    });
  });
});
