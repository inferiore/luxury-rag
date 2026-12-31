import type { Cotizacion } from '../../cotizaciones/entities/cotizacion.entity';
import { buildReciboEmail } from './recibo-email.template';

const cot = (over: Partial<Cotizacion> = {}) =>
  ({
    tipo: 'cotizacion',
    numero: 7,
    moneda: 'COP',
    cliente: { nombresApellidos: 'Ana <b>Pérez</b>' },
    ...over,
  }) as Cotizacion;
const recibo = {
  numero: 3,
  monto: 2_038_000,
  saldoPendiente: 500_000,
  concepto: 'Abono',
  fecha: '2026-12-31',
};

describe('buildReciboEmail', () => {
  it('asunto, valor en letras y saldo pendiente', () => {
    const raw = buildReciboEmail(recibo, cot());
    const email = { ...raw, text: raw.text.replace(/\u00a0/g, ' ') };
    expect(email.subject).toBe('Recibo de caja N.º 003 — Luxury Horizon');
    expect(email.html).toContain('DOS MILLONES TREINTA Y OCHO MIL PESOS M/CTE');
    expect(email.html).toContain('Saldo pendiente de la cotización N.º 007');
    expect(email.text).toContain('$ 2.038.000');
    expect(email.text).toContain('$ 500.000');
  });

  it('escapa el HTML del cliente', () => {
    const { html } = buildReciboEmail(recibo, cot());
    expect(html).toContain('Hola Ana,');
    expect(html).not.toContain('<b>Pérez</b>');
  });

  it('pago total e itinerario', () => {
    const { text } = buildReciboEmail(
      { ...recibo, saldoPendiente: 0 },
      cot({ tipo: 'itinerario', cliente: undefined }),
    );
    expect(text).toContain(
      'Con este pago el itinerario N.º 007 queda totalmente pagado.',
    );
  });

  it('agrega la sección extra de recordatorios si se pasa (spec 16)', () => {
    const { html, text } = buildReciboEmail(recibo, cot(), {
      html: '<div id="cal">+ Google Calendar</div>',
      text: ['Recordatorios de calendario'],
    });
    expect(html).toContain('<div id="cal">+ Google Calendar</div>');
    expect(text.split('\n').at(-1)).toBe('Recordatorios de calendario');
    expect(buildReciboEmail(recibo, cot()).html).not.toContain('id="cal"');
  });
});
