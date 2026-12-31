import type { ConfirmacionWebhook } from '../pagos.service';
import {
  extraerEventoBold,
  parsearCuerpo,
  recortarPayload,
  resumirConfirmacion,
} from './bold-webhook-calculos';

const evento = {
  id: 'f9f3-evt',
  type: 'sale_approved',
  subject: 'PAY_1',
  data: {
    payment_id: 'PAY_1',
    metadata: { reference: 'LNK_ABC' },
    amount: { currency: 'COP', total: 400000 },
  },
};

describe('parsearCuerpo', () => {
  it('parsea JSON y devuelve null si no hay cuerpo o no es JSON', () => {
    expect(parsearCuerpo(Buffer.from(JSON.stringify(evento)))).toEqual(evento);
    expect(parsearCuerpo(undefined)).toBeNull();
    expect(parsearCuerpo(Buffer.alloc(0))).toBeNull();
    expect(parsearCuerpo(Buffer.from('no-json'))).toBeNull();
  });
});

describe('extraerEventoBold', () => {
  it('toma id, type (en mayúsculas) y data.metadata.reference', () => {
    expect(extraerEventoBold(evento)).toEqual({
      tipo: 'SALE_APPROVED',
      eventoId: 'f9f3-evt',
      paymentLink: 'LNK_ABC',
    });
  });

  it('tolera payloads incompletos o con tipos raros', () => {
    expect(extraerEventoBold(null)).toEqual({
      tipo: null,
      eventoId: null,
      paymentLink: null,
    });
    expect(
      extraerEventoBold({ id: '  ', type: 5, data: { metadata: [] } }),
    ).toEqual({ tipo: '5', eventoId: null, paymentLink: null });
    expect(extraerEventoBold(['x'])).toEqual({
      tipo: null,
      eventoId: null,
      paymentLink: null,
    });
  });

  it('recorta valores largos al tamaño de la columna', () => {
    const r = extraerEventoBold({ id: 'x'.repeat(300) });
    expect(r.eventoId).toHaveLength(100);
  });
});

describe('recortarPayload', () => {
  it('guarda el JSON tal cual si cabe', () => {
    expect(recortarPayload(evento, undefined, 20_000)).toBe(evento);
  });

  it('trunca payloads enormes', () => {
    const grande = { data: 'x'.repeat(50) };
    expect(recortarPayload(grande, undefined, 20)).toEqual({
      truncado: true,
      inicio: JSON.stringify(grande).slice(0, 20),
    });
  });

  it('si no era JSON guarda el inicio del texto crudo; sin cuerpo, null', () => {
    expect(recortarPayload(null, Buffer.from('hola mundo'), 4)).toEqual({
      noJson: true,
      inicio: 'hola',
    });
    expect(recortarPayload(null, undefined, 4)).toBeNull();
  });
});

describe('resumirConfirmacion', () => {
  const base: ConfirmacionWebhook = {
    estadoBold: 'PAID',
    estadoPago: 'pagado',
    confirmado: true,
    reciboNumero: 4,
    reciboEnviado: false,
    envio: { estado: 'enviado', detalle: 'ana@example.com' },
  };

  it('pago confirmado y recibo enviado', () => {
    expect(resumirConfirmacion('SALE_APPROVED', base)).toEqual({
      resultado: 'procesado',
      detalle:
        'Bold reporta PAID · pago confirmado y recibo N.º 004 emitido · recibo enviado a ana@example.com',
    });
  });

  it('cliente sin email: procesado, indicando que no se envió', () => {
    const r = resumirConfirmacion('SALE_APPROVED', {
      ...base,
      envio: { estado: 'sin-email', detalle: null },
    });
    expect(r.resultado).toBe('procesado');
    expect(r.detalle).toContain('NO enviado: el cliente no tiene email');
  });

  it('fallo de Resend: error, el pago sigue confirmado', () => {
    const r = resumirConfirmacion('SALE_APPROVED', {
      ...base,
      envio: { estado: 'error', detalle: 'Resend 500' },
    });
    expect(r.resultado).toBe('error');
    expect(r.detalle).toContain('pago confirmado');
    expect(r.detalle).toContain('el envío del recibo falló: Resend 500');
  });

  it('recibo ya enviado o anulado', () => {
    expect(
      resumirConfirmacion('SALE_APPROVED', {
        ...base,
        envio: { estado: 'ya-enviado', detalle: 'x' },
      }).detalle,
    ).toContain('ya se había enviado');
    expect(
      resumirConfirmacion('SALE_APPROVED', {
        ...base,
        envio: { estado: 'anulado', detalle: null },
      }).detalle,
    ).toContain('recibo anulado');
  });

  it('pago que ya estaba pagado (sin reconsulta)', () => {
    expect(
      resumirConfirmacion('SALE_APPROVED', {
        ...base,
        estadoBold: null,
        confirmado: false,
        reciboEnviado: true,
        envio: null,
      }),
    ).toEqual({
      resultado: 'procesado',
      detalle:
        'Ya estaba pagado (no se reconsultó a Bold) · el pago ya estaba pagado (recibo N.º 004)',
    });
  });

  it('pago ya pagado con recibo sin enviar: lo advierte (p. ej. reintento tras fallo de Resend)', () => {
    expect(
      resumirConfirmacion('SALE_APPROVED', {
        ...base,
        estadoBold: null,
        confirmado: false,
        reciboEnviado: false,
        envio: null,
      }).detalle,
    ).toContain('recibo sin enviar');
  });

  it('Bold aún no lo reporta pagado', () => {
    const r = resumirConfirmacion('SALE_APPROVED', {
      estadoBold: 'PROCESSING',
      estadoPago: 'pendiente',
      confirmado: false,
      reciboNumero: null,
      reciboEnviado: false,
      envio: null,
    });
    expect(r.detalle).toContain('Bold reporta PROCESSING');
    expect(r.detalle).toContain('Verificar pago');
  });

  it('rechazo con enlace activo o vencido', () => {
    const activo = resumirConfirmacion('SALE_REJECTED', {
      estadoBold: 'ACTIVE',
      estadoPago: 'pendiente',
      confirmado: false,
      reciboNumero: null,
      reciboEnviado: false,
      envio: null,
    });
    expect(activo.detalle).toBe(
      'Bold reporta ACTIVE · el pago sigue pendiente',
    );
    const vencido = resumirConfirmacion('SALE_REJECTED', {
      estadoBold: 'EXPIRED',
      estadoPago: 'vencido',
      confirmado: false,
      reciboNumero: null,
      reciboEnviado: false,
      envio: null,
    });
    expect(vencido.detalle).toContain('enlace vencido');
  });

  it('pago anulado en la app: ignorado', () => {
    expect(
      resumirConfirmacion('SALE_APPROVED', {
        estadoBold: null,
        estadoPago: 'anulado',
        confirmado: false,
        reciboNumero: null,
        reciboEnviado: false,
        envio: null,
      }).resultado,
    ).toBe('ignorado');
  });
});
