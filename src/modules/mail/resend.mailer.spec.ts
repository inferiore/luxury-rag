import {
  BadGatewayException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { RESEND_API_URL, ResendMailer, parseEmailList } from './resend.mailer';

describe('ResendMailer', () => {
  const message = {
    to: 'ana@x.com',
    subject: 'Asunto',
    html: '<p>hola</p>',
    text: 'hola',
  };
  let config: Record<string, string>;
  let fetchMock: jest.Mock;
  let mailer: ResendMailer;

  beforeEach(() => {
    config = {
      'resend.apiKey': 're_test',
      'resend.from': 'Luxury Horizon <cotizaciones@luxuryhorizon.lat>',
      'resend.replyTo': '',
      'resend.bcc': '',
    };
    fetchMock = jest.fn();
    global.fetch = fetchMock;
    mailer = new ResendMailer({
      get: jest.fn((key: string) => config[key]),
    } as unknown as ConfigService);
  });

  it('isConfigured requiere api key y remitente', () => {
    expect(mailer.isConfigured()).toBe(true);
    config['resend.from'] = '';
    expect(mailer.isConfigured()).toBe(false);
  });

  it('responde 503 sin configuración y no llama a Resend', async () => {
    config['resend.apiKey'] = '';
    await expect(mailer.send(message)).rejects.toThrow(
      ServiceUnavailableException,
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('envía el payload con auth y devuelve el id', async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ id: 'em_1' }),
    });
    await expect(mailer.send(message)).resolves.toEqual({ id: 'em_1' });

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(RESEND_API_URL);
    expect((init.headers as Record<string, string>).Authorization).toBe(
      'Bearer re_test',
    );
    const body = JSON.parse(init.body as string) as Record<string, unknown>;
    expect(body).toEqual({
      from: config['resend.from'],
      to: ['ana@x.com'],
      subject: 'Asunto',
      html: '<p>hola</p>',
      text: 'hola',
    });
  });

  it('agrega cc, bcc y reply_to cuando existen', async () => {
    config['resend.bcc'] = 'copia@agencia.com';
    config['resend.replyTo'] = 'ventas@agencia.com';
    fetchMock.mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ id: 'x' }),
    });
    await mailer.send({ ...message, cc: ['otro@x.com'] });
    const init = (fetchMock.mock.calls[0] as unknown[])[1] as RequestInit;
    const body = JSON.parse(init.body as string) as Record<string, unknown>;
    expect(body.cc).toEqual(['otro@x.com']);
    expect(body.bcc).toEqual(['copia@agencia.com']);
    expect(body.reply_to).toEqual(['ventas@agencia.com']);
  });

  it('bcc y reply_to aceptan varias direcciones separadas por coma', async () => {
    config['resend.bcc'] = ' copia@agencia.com , gerencia@agencia.com,';
    config['resend.replyTo'] = 'ventas@agencia.com,  reservas@agencia.com ';
    fetchMock.mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ id: 'x' }),
    });
    await mailer.send(message);
    const init = (fetchMock.mock.calls[0] as unknown[])[1] as RequestInit;
    const body = JSON.parse(init.body as string) as Record<string, unknown>;
    expect(body.bcc).toEqual(['copia@agencia.com', 'gerencia@agencia.com']);
    expect(body.reply_to).toEqual([
      'ventas@agencia.com',
      'reservas@agencia.com',
    ]);
  });

  it('omite bcc y reply_to si solo hay comas o espacios', async () => {
    config['resend.bcc'] = ' , ';
    config['resend.replyTo'] = '   ';
    fetchMock.mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ id: 'x' }),
    });
    await mailer.send(message);
    const init = (fetchMock.mock.calls[0] as unknown[])[1] as RequestInit;
    const body = JSON.parse(init.body as string) as Record<string, unknown>;
    expect(body).not.toHaveProperty('bcc');
    expect(body).not.toHaveProperty('reply_to');
  });

  it('envía los adjuntos en base64', async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ id: 'em_1' }),
    });
    await mailer.send({
      ...message,
      attachments: [
        { filename: 'Cotizacion-007.pdf', content: Buffer.from('%PDF-1.3') },
      ],
    });
    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    const body = JSON.parse(init.body as string) as Record<string, unknown>;
    expect(body.attachments).toEqual([
      {
        filename: 'Cotizacion-007.pdf',
        content: Buffer.from('%PDF-1.3').toString('base64'),
      },
    ]);
  });

  it('envía content_type solo en los adjuntos que lo traen (.ics)', async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ id: 'em_1' }),
    });
    await mailer.send({
      ...message,
      attachments: [
        { filename: 'Cotizacion-007.pdf', content: Buffer.from('%PDF') },
        {
          filename: 'itinerario-007.ics',
          content: Buffer.from('BEGIN:VCALENDAR'),
          contentType: 'text/calendar; charset=utf-8; method=PUBLISH',
        },
      ],
    });
    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    const body = JSON.parse(init.body as string) as {
      attachments: Record<string, unknown>[];
    };
    expect(body.attachments[0]).not.toHaveProperty('content_type');
    expect(body.attachments[1]).toEqual({
      filename: 'itinerario-007.ics',
      content: Buffer.from('BEGIN:VCALENDAR').toString('base64'),
      content_type: 'text/calendar; charset=utf-8; method=PUBLISH',
    });
  });

  it('omite attachments si la lista está vacía', async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ id: 'em_1' }),
    });
    await mailer.send({ ...message, attachments: [] });
    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(JSON.parse(init.body as string)).not.toHaveProperty('attachments');
  });

  it('responde 502 con el mensaje de Resend si rechaza el envío', async () => {
    fetchMock.mockResolvedValue({
      ok: false,
      status: 403,
      json: () => Promise.resolve({ message: 'domain not verified' }),
    });
    await expect(mailer.send(message)).rejects.toThrow(
      'Resend rechazó el envío (403): domain not verified',
    );
  });

  it('responde 502 aunque la respuesta de error no sea JSON', async () => {
    fetchMock.mockResolvedValue({
      ok: false,
      status: 500,
      json: () => Promise.reject(new Error('no json')),
    });
    await expect(mailer.send(message)).rejects.toThrow(
      'Resend rechazó el envío (500)',
    );
  });

  it('responde 502 si falla la red', async () => {
    fetchMock.mockRejectedValue(new Error('ECONNRESET'));
    await expect(mailer.send(message)).rejects.toThrow(BadGatewayException);
  });
});

describe('parseEmailList', () => {
  it('una dirección', () => {
    expect(parseEmailList('a@x.com')).toEqual(['a@x.com']);
  });

  it('varias con espacios', () => {
    expect(parseEmailList(' a@x.com ,b@y.com,  c@z.com ')).toEqual([
      'a@x.com',
      'b@y.com',
      'c@z.com',
    ]);
  });

  it('vacío, comas sueltas o undefined', () => {
    expect(parseEmailList('')).toEqual([]);
    expect(parseEmailList(' , ,')).toEqual([]);
    expect(parseEmailList(undefined)).toEqual([]);
  });
});
