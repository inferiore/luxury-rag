import { escapeHtml } from '../cotizaciones/cotizacion-email.template';

export interface ResetEmail {
  subject: string;
  html: string;
  text: string;
}

/** Email de "restablecer contraseña" con la paleta corporativa. */
export function buildResetEmail(
  nombre: string,
  link: string,
  validMinutes: number,
): ResetEmail {
  const subject = 'Restablece tu contraseña — Luxury Horizon';
  const html = `<!DOCTYPE html>
<html lang="es"><head><meta charset="utf-8"><title>${subject}</title></head>
<body style="margin:0;background:#eef0f4;font-family:Helvetica,Arial,sans-serif;color:#1f2430;">
  <table role="presentation" width="100%" style="padding:24px 0;"><tr><td align="center">
    <table role="presentation" width="560" style="max-width:560px;width:100%;background:#fff;border-radius:6px;overflow:hidden;">
      <tr><td style="background:#0A1A32;padding:24px 32px;color:#d4b86a;font-family:Georgia,serif;font-size:20px;letter-spacing:2px;">LUXURY HORIZON</td></tr>
      <tr><td style="padding:28px 32px;font-size:14px;line-height:1.6;">
        <p style="margin:0 0 12px;">Hola ${escapeHtml(nombre)},</p>
        <p style="margin:0 0 20px;">Recibimos una solicitud para restablecer tu contraseña de las herramientas internas. Usa este botón; el enlace vence en ${validMinutes} minutos y sirve una sola vez.</p>
        <p style="margin:0 0 24px;text-align:center;"><a href="${escapeHtml(link)}" style="display:inline-block;background:#B79A49;color:#fff;text-decoration:none;padding:12px 24px;border-radius:999px;font-weight:600;">Restablecer contraseña</a></p>
        <p style="margin:0;color:#6b7280;font-size:12px;">Si no fuiste tú, ignora este mensaje: tu contraseña no cambia.</p>
      </td></tr>
    </table>
  </td></tr></table>
</body></html>`;
  const text = `Hola ${nombre},\n\nPara restablecer tu contraseña abre este enlace (vence en ${validMinutes} minutos, un solo uso):\n${link}\n\nSi no fuiste tú, ignora este mensaje.`;
  return { subject, html, text };
}
