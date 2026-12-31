import {
  escapeHtml,
  formatMoney,
  formatNumero,
  type SeccionEmail,
} from '../../cotizaciones/cotizacion-email.template';
import type { Cotizacion } from '../../cotizaciones/entities/cotizacion.entity';
import type { ReciboCaja } from '../entities/recibo-caja.entity';
import { numeroALetras } from '../numero-a-letras';

const LOGO_URL = 'https://luxuryhorizon.lat/biolink/assest/logo.jpeg';
const C = {
  midnight: '#0A1A32',
  golden: '#B79A49',
  goldenLight: '#d4b86a',
  text: '#1f2430',
  muted: '#6b7280',
  cream: '#faf8f2',
};

export interface ReciboEmail {
  subject: string;
  html: string;
  text: string;
}

/**
 * Asunto, HTML y texto del email que acompaña al recibo de caja en PDF.
 * `extra` (recordatorios de calendario, spec 16) va después del saldo.
 */
export function buildReciboEmail(
  recibo: Pick<
    ReciboCaja,
    'numero' | 'monto' | 'saldoPendiente' | 'concepto' | 'fecha'
  >,
  cotizacion: Pick<Cotizacion, 'tipo' | 'numero' | 'moneda' | 'cliente'>,
  extra?: SeccionEmail,
): ReciboEmail {
  const numero = formatNumero(recibo.numero);
  const esItinerario = cotizacion.tipo === 'itinerario';
  const doc = `${esItinerario ? 'el itinerario' : 'la cotización'} N.º ${formatNumero(cotizacion.numero)}`;
  const nombre = cotizacion.cliente?.nombresApellidos ?? '';
  const saludo = nombre.split(' ')[0] || nombre;
  const money = (v: number) => formatMoney(v, cotizacion.moneda || 'COP');
  const saldo = Math.max(0, recibo.saldoPendiente);
  const subject = `Recibo de caja N.º ${numero} — Luxury Horizon`;
  const saldoTexto =
    saldo > 0
      ? `Saldo pendiente de ${doc}: ${money(saldo)}.`
      : `Con este pago ${doc} queda ${esItinerario ? 'totalmente pagado' : 'totalmente pagada'}.`;

  const html = `<!DOCTYPE html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(subject)}</title></head>
<body style="margin:0;padding:0;background:#eef0f4;font-family:Helvetica,Arial,sans-serif;color:${C.text};">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#eef0f4;padding:24px 0;">
    <tr><td align="center">
      <table role="presentation" width="600" cellspacing="0" cellpadding="0" style="max-width:600px;width:100%;background:#ffffff;border-radius:6px;overflow:hidden;">
        <tr><td style="background:${C.midnight};padding:24px 32px;">
          <table role="presentation" width="100%"><tr>
            <td><img src="${LOGO_URL}" alt="Luxury Horizon" width="52" height="52" style="border-radius:50%;display:block;"></td>
            <td style="text-align:right;">
              <div style="color:${C.goldenLight};font-family:Georgia,serif;font-size:21px;letter-spacing:2px;">LUXURY HORIZON</div>
              <div style="color:#ffffff;font-size:13px;margin-top:4px;letter-spacing:1px;">RECIBO DE CAJA N.º ${numero}</div>
            </td>
          </tr></table>
        </td></tr>
        <tr><td style="padding:28px 32px;">
          <p style="margin:0 0 12px;font-size:15px;">Hola ${escapeHtml(saludo)},</p>
          <p style="margin:0 0 20px;font-size:14px;line-height:1.5;">Confirmamos que recibimos tu pago. Adjuntamos el recibo de caja en PDF.</p>
          <div style="padding:16px;background:${C.cream};border-left:3px solid ${C.golden};font-size:14px;line-height:1.6;">
            <div><strong>Valor:</strong> ${money(recibo.monto)}</div>
            <div style="color:${C.muted};font-size:12px;">${escapeHtml(numeroALetras(recibo.monto))}</div>
            <div><strong>Concepto:</strong> ${escapeHtml(recibo.concepto)}</div>
            <div><strong>Fecha:</strong> ${escapeHtml(recibo.fecha)}</div>
          </div>
          <p style="margin:20px 0 0;font-size:14px;">${escapeHtml(saldoTexto)}</p>${extra?.html ?? ''}
        </td></tr>
        <tr><td style="background:${C.midnight};padding:16px 32px;text-align:center;color:${C.goldenLight};font-size:12px;">
          Luxury Horizon · <a href="https://luxuryhorizon.lat" style="color:${C.goldenLight};">luxuryhorizon.lat</a> · WhatsApp +57 312 632 2306
        </td></tr>
      </table>
    </td></tr>
  </table>
</body></html>`;

  const text = [
    subject,
    `Hola ${saludo}, confirmamos que recibimos tu pago. Adjuntamos el recibo en PDF.`,
    `Valor: ${money(recibo.monto)} (${numeroALetras(recibo.monto)})`,
    `Concepto: ${recibo.concepto}`,
    `Fecha: ${recibo.fecha}`,
    saldoTexto,
    ...(extra?.text ?? []),
  ].join('\n');

  return { subject, html, text };
}
