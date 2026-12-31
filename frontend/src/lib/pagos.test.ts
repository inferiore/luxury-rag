import { afterEach, describe, expect, it, vi } from 'vitest';
import type { PagoDto, PagosCotizacionDto } from '../api/cotizaciones-types';
import {
  badgeEstado,
  badgeResultadoBold,
  estadoEnvioRecibo,
  hayEnlacesPendientes,
  BOLD_MAX_COP,
  copiarTexto,
  enlaceExpirado,
  hoyColombia,
  indicadorPago,
  mensajeVerificacion,
  mensajeWhatsAppPago,
  montoSugerido,
  nuevoEnvioRecibo,
  parseEmails,
  payloadEnviarRecibo,
  validarMontoEnlace,
  validarPagoManual,
  whatsappUrl,
} from './pagos';

const nb = (s: string | null | undefined) => (s ?? '').replace(/\u00a0/g, ' ');

afterEach(() => vi.unstubAllGlobals());

describe('lib/pagos', () => {
  it('badgeEstado', () => {
    expect(badgeEstado('pagado')).toBe('badge-success');
    expect(badgeEstado('pendiente')).toBe('badge-info');
    expect(badgeEstado('vencido')).toBe('badge-error');
    expect(badgeEstado('anulado')).toBe('badge-error');
  });

  it('montoSugerido: saldo entero o 0', () => {
    expect(montoSugerido({ total: 10, pagado: 0, saldo: 1500.7 })).toBe(1500);
    expect(montoSugerido({ total: 10, pagado: 10, saldo: 0 })).toBe(0);
    expect(montoSugerido(undefined)).toBe(0);
  });

  it('validarMontoEnlace', () => {
    expect(validarMontoEnlace(400000, 1000000)).toBeNull();
    expect(validarMontoEnlace(0, 100)).toMatch(/mayor que cero/);
    expect(validarMontoEnlace(1500.5, 10000)).toMatch(/enteros/);
    expect(validarMontoEnlace(1000, 0)).toMatch(/no tiene saldo/);
    expect(validarMontoEnlace(2000, 1500)).toMatch(/supera el saldo/);
    expect(validarMontoEnlace(500, 1500)).toMatch(/Bold acepta/);
    expect(validarMontoEnlace(BOLD_MAX_COP + 1, 50_000_000)).toMatch(/Bold acepta/);
    expect(validarMontoEnlace(BOLD_MAX_COP, 50_000_000)).toBeNull();
  });

  it('validarPagoManual', () => {
    expect(validarPagoManual(100.5, 100.5, '2026-12-30', '2026-12-31')).toBeNull();
    expect(validarPagoManual(-1, 100, '', '2026-12-31')).toMatch(/mayor que cero/);
    expect(validarPagoManual(1, 0, '', '2026-12-31')).toMatch(/no tiene saldo/);
    expect(validarPagoManual(101, 100, '', '2026-12-31')).toMatch(/supera el saldo/);
    expect(validarPagoManual(1, 100, '2027-01-01', '2026-12-31')).toMatch(/futura/);
  });

  it('hoyColombia usa la zona de Bogotá', () => {
    expect(hoyColombia(new Date('2027-01-01T03:00:00Z'))).toBe('2026-12-31');
  });

  it('mensaje y URL de WhatsApp', () => {
    const texto = mensajeWhatsAppPago(
      { monto: 400000, boldUrl: 'https://checkout.bold.co/LNK_1' },
      { numero: 7, tipo: 'cotizacion', clienteNombre: 'Ana Pérez' },
    );
    expect(nb(texto)).toBe(
      'Hola Ana, este es el enlace de pago de tu cotización N.º 007 con Luxury Horizon por $ 400.000:\nhttps://checkout.bold.co/LNK_1',
    );
    expect(mensajeWhatsAppPago({ monto: 1, boldUrl: null }, { numero: 8, tipo: 'itinerario' })).toMatch(
      /^Hola, este es el enlace de pago de tu itinerario N.º 008/,
    );
    expect(whatsappUrl('a b&c')).toBe('https://wa.me/?text=a%20b%26c');
  });

  it('indicadorPago para el listado', () => {
    expect(indicadorPago({ total: 100, moneda: 'COP' })).toBeNull();
    expect(indicadorPago({ total: 100, pagado: 100, saldo: 0, moneda: 'COP' })).toEqual({
      texto: 'Pagada',
      clase: 'badge-success',
    });
    const parcial = indicadorPago({ total: 100000, pagado: 40000, saldo: 60000, moneda: 'COP' });
    expect(nb(parcial?.texto)).toBe('Saldo $ 60.000');
    expect(parcial?.clase).toBe('badge-info');
  });

  it('enlaceExpirado', () => {
    const now = new Date('2026-12-31T12:00:00Z');
    expect(enlaceExpirado({ estado: 'pendiente', expiresAt: '2026-12-31T11:00:00Z' }, now)).toBe(true);
    expect(enlaceExpirado({ estado: 'pendiente', expiresAt: '2027-01-01T00:00:00Z' }, now)).toBe(false);
    expect(enlaceExpirado({ estado: 'pagado', expiresAt: '2026-12-01T00:00:00Z' }, now)).toBe(false);
    expect(enlaceExpirado({ estado: 'pendiente', expiresAt: null }, now)).toBe(false);
  });

  it('copiarTexto', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { clipboard: { writeText } });
    await expect(copiarTexto('x')).resolves.toBe(true);
    expect(writeText).toHaveBeenCalledWith('x');
    writeText.mockRejectedValueOnce(new Error('denied'));
    await expect(copiarTexto('x')).resolves.toBe(false);
    vi.stubGlobal('navigator', {});
    await expect(copiarTexto('x')).resolves.toBe(false);
  });

  it('parseEmails', () => {
    expect(parseEmails(' a@x.com, b@y.com;c@z.com  ')).toEqual(['a@x.com', 'b@y.com', 'c@z.com']);
    expect(parseEmails('')).toEqual([]);
  });
});

describe('envío del recibo con recordatorios (spec 16)', () => {
  it('nuevoEnvioRecibo marca los recordatorios por defecto solo si hay fechas', () => {
    expect(nuevoEnvioRecibo('r1', 'ana@x.com', true)).toEqual({
      reciboId: 'r1',
      to: 'ana@x.com',
      cc: '',
      incluirCalendario: true,
    });
    expect(nuevoEnvioRecibo('r1', null, false)).toMatchObject({ to: '', incluirCalendario: false });
  });

  it('payloadEnviarRecibo incluye incluirCalendario solo si está marcado y hay fechas', () => {
    const form = { reciboId: 'r1', to: ' ana@x.com ', cc: 'a@x.com, b@x.com', incluirCalendario: true };
    expect(payloadEnviarRecibo(form, true)).toEqual({
      to: 'ana@x.com',
      cc: ['a@x.com', 'b@x.com'],
      incluirCalendario: true,
    });
    expect(payloadEnviarRecibo(form, false)).not.toHaveProperty('incluirCalendario');
    expect(payloadEnviarRecibo({ ...form, incluirCalendario: false, to: ' ' }, true)).toEqual({
      to: undefined,
      cc: ['a@x.com', 'b@x.com'],
    });
  });
});

describe('spec 17: webhook de Bold', () => {
  const pagoBase = { metodo: 'bold', estado: 'pendiente' } as PagoDto;
  const data = (pagos: PagoDto[]) =>
    ({ cotizacionId: 'q1', resumen: { total: 1, pagado: 0, saldo: 1 }, pagos }) as PagosCotizacionDto;

  it('hayEnlacesPendientes solo con enlaces Bold pendientes', () => {
    expect(hayEnlacesPendientes(undefined)).toBe(false);
    expect(hayEnlacesPendientes(data([pagoBase]))).toBe(true);
    expect(hayEnlacesPendientes(data([{ ...pagoBase, estado: 'pagado' }]))).toBe(false);
    expect(hayEnlacesPendientes(data([{ ...pagoBase, metodo: 'efectivo' }]))).toBe(false);
  });

  it('estadoEnvioRecibo: enviado, anulado o sin enviar', () => {
    const fmt = (iso: string) => `F(${iso})`;
    expect(estadoEnvioRecibo({ enviadoAt: null, enviadoA: null, anuladoAt: null }, fmt)).toBe('sin enviar');
    expect(estadoEnvioRecibo({ enviadoAt: '2026-12-31', enviadoA: 'a@x.com', anuladoAt: null }, fmt)).toBe(
      'enviado a a@x.com (F(2026-12-31))',
    );
    expect(estadoEnvioRecibo({ enviadoAt: '2026-12-31', enviadoA: 'a@x.com', anuladoAt: '2027-01-01' }, fmt)).toBe(
      'anulado',
    );
  });

  it('badgeResultadoBold', () => {
    expect(badgeResultadoBold({ resultado: 'procesado', firmaValida: true })).toBe('badge-success');
    expect(badgeResultadoBold({ resultado: 'error', firmaValida: true })).toBe('badge-error');
    expect(badgeResultadoBold({ resultado: 'ignorado', firmaValida: false })).toBe('badge-error');
    expect(badgeResultadoBold({ resultado: 'ignorado', firmaValida: true })).toBe('badge-info');
  });
});

describe('mensajeVerificacion (envío automático al verificar)', () => {
  const resumen = { total: 1, pagado: 0, saldo: 1 };
  const pagado = { id: 'p1', estado: 'pagado', recibo: { numero: 4 } } as PagoDto;
  const data = (pago: PagoDto, extra: Partial<PagosCotizacionDto> = {}) =>
    ({ cotizacionId: 'q1', resumen, pagos: [pago], ...extra }) as PagosCotizacionDto;

  it('pagado y enviado', () => {
    expect(
      mensajeVerificacion(data(pagado, { reciboEnviado: true, envioRecibo: 'enviado a a@x.com' }), 'p1'),
    ).toBe('Pago confirmado por Bold. Recibo N.º 4 generado. Recibo enviado a a@x.com.');
  });

  it('pagado sin enviar muestra el motivo', () => {
    expect(
      mensajeVerificacion(data(pagado, { reciboEnviado: false, envioRecibo: 'el cliente no tiene email' }), 'p1'),
    ).toBe('Pago confirmado por Bold. Recibo N.º 4 generado. Recibo sin enviar: el cliente no tiene email.');
    expect(
      mensajeVerificacion(data(pagado, { reciboEnviado: false, envioRecibo: 'no se pudo enviar: Resend 500' }), 'p1'),
    ).toContain('Recibo sin enviar: no se pudo enviar: Resend 500.');
  });

  it('pagado sin información de envío (verificación repetida) no la menciona', () => {
    expect(mensajeVerificacion(data(pagado), 'p1')).toBe('Pago confirmado por Bold. Recibo N.º 4 generado.');
  });

  it('vencido y pendiente', () => {
    expect(mensajeVerificacion(data({ ...pagado, estado: 'vencido' }), 'p1')).toBe('El enlace venció sin pago.');
    expect(mensajeVerificacion(data({ ...pagado, estado: 'pendiente' }, { estadoBold: 'ACTIVE' }), 'p1')).toBe(
      'Bold aún no reporta el pago (ACTIVE).',
    );
    expect(mensajeVerificacion(data({ ...pagado, estado: 'pendiente' }), 'p1')).toBe(
      'Bold aún no reporta el pago (pendiente).',
    );
  });
});
