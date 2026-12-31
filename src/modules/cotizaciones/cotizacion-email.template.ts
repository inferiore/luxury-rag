import type { Cotizacion } from './entities/cotizacion.entity';
import type { CotizacionItem } from './entities/cotizacion-item.entity';
import { textoHorario } from '../productos/horario';

export const AGENCY_WHATSAPP = '573126322306';
const LOGO_URL = 'https://luxuryhorizon.lat/biolink/assest/logo.jpeg';

const C = {
  midnight: '#0A1A32',
  midnightLight: '#112244',
  golden: '#B79A49',
  goldenLight: '#d4b86a',
  text: '#1f2430',
  muted: '#6b7280',
  border: '#e5e0d0',
  cream: '#faf8f2',
};

/** Bloque opcional que se agrega a un email (HTML + líneas de texto plano). */
export interface SeccionEmail {
  html: string;
  text: string[];
}

export interface CotizacionEmail {
  subject: string;
  html: string;
  text: string;
}

export function escapeHtml(value: string | null | undefined): string {
  return (value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function formatMoney(value: number, moneda = 'COP'): string {
  return new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: moneda,
    maximumFractionDigits: moneda === 'COP' ? 0 : 2,
  }).format(value);
}

/** 'YYYY-MM-DD' → 'sáb. 10 de ene. de 2027' sin depender de la zona horaria del servidor. */
export function formatFecha(isoDate: string | null | undefined): string {
  if (!isoDate) return '';
  const [y, m, d] = isoDate.split('-').map(Number);
  if (!y || !m || !d) return isoDate;
  return new Intl.DateTimeFormat('es-CO', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(y, m - 1, d)));
}

export function formatNumero(numero: number): string {
  return String(numero).padStart(3, '0');
}

/** Para itinerarios: por fecha de servicio (sin fecha al final), luego por orden. */
export function ordenarItems(
  items: CotizacionItem[],
  porFecha: boolean,
): CotizacionItem[] {
  return [...items].sort((a, b) => {
    if (porFecha) {
      const fa = a.fechaServicio ?? '9999-99-99';
      const fb = b.fechaServicio ?? '9999-99-99';
      if (fa !== fb) return fa < fb ? -1 : 1;
    }
    return a.orden - b.orden;
  });
}

/** Horario bajo la fecha en la tabla del email (spec 16). */
function horarioHtml(item: CotizacionItem): string {
  const horario = textoHorario(item.horaInicio, item.horaFin);
  return horario
    ? `<div style="color:${C.golden};font-weight:600;margin-top:2px;">${escapeHtml(horario)}</div>`
    : '';
}

function itemDetalleHtml(item: CotizacionItem, esItinerario: boolean): string {
  const parts: string[] = [];
  if (item.descripcion) {
    parts.push(
      `<div style="color:${C.muted};font-size:13px;margin-top:4px;white-space:pre-line;">${escapeHtml(item.descripcion)}</div>`,
    );
  }
  if (esItinerario && item.producto) {
    if (item.producto.lugarEmbarque) {
      parts.push(
        `<div style="font-size:13px;margin-top:6px;">📍 <strong>Embarque:</strong> ${escapeHtml(item.producto.lugarEmbarque)}</div>`,
      );
    }
    const incluye = item.producto.metadata?.includes?.es ?? [];
    if (incluye.length) {
      parts.push(
        `<div style="font-size:13px;margin-top:6px;"><strong>Incluye:</strong><ul style="margin:4px 0 0;padding-left:18px;color:${C.text};">${incluye
          .map((i) => `<li>${escapeHtml(i)}</li>`)
          .join('')}</ul></div>`,
      );
    }
  }
  return parts.join('');
}

/** Fecha y horario de la línea para el texto plano: "sáb. 10 de ene. de 2027 8:00–12:00". */
function cuandoTexto(item: CotizacionItem): string {
  return [
    formatFecha(item.fechaServicio) || 'Sin fecha',
    textoHorario(item.horaInicio, item.horaFin),
  ]
    .filter(Boolean)
    .join(' ');
}

/**
 * Construye asunto, HTML y texto plano del email de una cotización con
 * cliente, items y productos cargados. `extra` (p. ej. recordatorios de
 * calendario, spec 16) se agrega antes del botón de WhatsApp.
 */
export function buildCotizacionEmail(
  cotizacion: Cotizacion,
  extra?: SeccionEmail,
): CotizacionEmail {
  const esItinerario = cotizacion.tipo === 'itinerario';
  const etiqueta = esItinerario ? 'Itinerario' : 'Cotización';
  const numero = formatNumero(cotizacion.numero);
  const cliente = cotizacion.cliente;
  const nombreCliente = cliente?.nombresApellidos ?? '';
  const items = ordenarItems(cotizacion.items ?? [], esItinerario);
  const money = (v: number) => formatMoney(v, cotizacion.moneda);

  const subject = `${etiqueta} N.º ${numero} — Luxury Horizon`;
  const waText = encodeURIComponent(
    `Hola, quiero confirmar la ${etiqueta.toLowerCase()} N.º ${numero} a nombre de ${nombreCliente}`,
  );
  const waUrl = `https://wa.me/${AGENCY_WHATSAPP}?text=${waText}`;

  const filas = items
    .map(
      (item) => `
        <tr>
          <td style="padding:12px 8px;border-bottom:1px solid ${C.border};font-size:13px;white-space:nowrap;vertical-align:top;">${escapeHtml(formatFecha(item.fechaServicio)) || '—'}${horarioHtml(item)}</td>
          <td style="padding:12px 8px;border-bottom:1px solid ${C.border};vertical-align:top;">
            <div style="font-weight:600;color:${C.midnight};">${escapeHtml(item.nombre)}</div>
            ${itemDetalleHtml(item, esItinerario)}
          </td>
          <td style="padding:12px 8px;border-bottom:1px solid ${C.border};text-align:center;vertical-align:top;">${item.cantidad}</td>
          <td style="padding:12px 8px;border-bottom:1px solid ${C.border};text-align:right;white-space:nowrap;vertical-align:top;">${money(item.precioUnitario)}</td>
          <td style="padding:12px 8px;border-bottom:1px solid ${C.border};text-align:right;white-space:nowrap;vertical-align:top;font-weight:600;">${money(item.subtotal)}</td>
        </tr>`,
    )
    .join('');

  const datosCliente = [
    ['Cliente', cliente?.nombresApellidos],
    [
      'Identificación',
      cliente
        ? `${cliente.tipoIdentificacion} ${cliente.numeroIdentificacion}`
        : null,
    ],
    ['Teléfono', cliente?.telefono],
    ['Ciudad', cliente?.ciudad],
    ['Fecha de emisión', formatFecha(cotizacion.fechaEmision)],
  ]
    .filter(([, v]) => v)
    .map(
      ([k, v]) =>
        `<tr><td style="color:${C.muted};padding:3px 12px 3px 0;font-size:13px;">${k}</td><td style="font-size:13px;">${escapeHtml(v)}</td></tr>`,
    )
    .join('');

  const descuentoRow =
    cotizacion.descuento > 0
      ? `<tr><td style="padding:4px 8px;color:${C.muted};">Descuento</td><td style="padding:4px 8px;text-align:right;">− ${money(cotizacion.descuento)}</td></tr>`
      : '';

  const observaciones = cotizacion.observaciones
    ? `<div style="margin-top:24px;padding:16px;background:${C.cream};border-left:3px solid ${C.golden};font-size:13px;white-space:pre-line;"><strong>Observaciones</strong><br>${escapeHtml(cotizacion.observaciones)}</div>`
    : '';

  const html = `<!DOCTYPE html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(subject)}</title></head>
<body style="margin:0;padding:0;background:#eef0f4;font-family:Helvetica,Arial,sans-serif;color:${C.text};">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#eef0f4;padding:24px 0;">
    <tr><td align="center">
      <table role="presentation" width="640" cellspacing="0" cellpadding="0" style="max-width:640px;width:100%;background:#ffffff;border-radius:6px;overflow:hidden;">
        <tr><td style="background:${C.midnight};padding:28px 32px;">
          <table role="presentation" width="100%"><tr>
            <td><img src="${LOGO_URL}" alt="Luxury Horizon" width="56" height="56" style="border-radius:50%;display:block;"></td>
            <td style="text-align:right;">
              <div style="color:${C.goldenLight};font-family:Georgia,serif;font-size:22px;letter-spacing:2px;">LUXURY HORIZON</div>
              <div style="color:#ffffff;font-size:13px;margin-top:4px;letter-spacing:1px;">${etiqueta.toUpperCase()} N.º ${numero}</div>
            </td>
          </tr></table>
        </td></tr>
        <tr><td style="padding:28px 32px 8px;">
          <p style="margin:0 0 12px;font-size:15px;">Hola ${escapeHtml(nombreCliente.split(' ')[0] || nombreCliente)},</p>
          <p style="margin:0 0 20px;font-size:14px;line-height:1.5;">Gracias por confiar en Luxury Horizon. Esta es tu ${etiqueta.toLowerCase()} con el detalle de las experiencias seleccionadas. También la adjuntamos en PDF.</p>
          <table role="presentation" cellspacing="0" cellpadding="0">${datosCliente}</table>
        </td></tr>
        <tr><td style="padding:16px 32px 0;">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;font-size:14px;">
            <thead><tr style="background:${C.midnightLight};color:#ffffff;">
              <th style="padding:10px 8px;text-align:left;font-size:12px;font-weight:600;">Fecha</th>
              <th style="padding:10px 8px;text-align:left;font-size:12px;font-weight:600;">Servicio</th>
              <th style="padding:10px 8px;text-align:center;font-size:12px;font-weight:600;">Cant.</th>
              <th style="padding:10px 8px;text-align:right;font-size:12px;font-weight:600;">Precio</th>
              <th style="padding:10px 8px;text-align:right;font-size:12px;font-weight:600;">Subtotal</th>
            </tr></thead>
            <tbody>${filas}</tbody>
          </table>
          <table role="presentation" cellspacing="0" cellpadding="0" style="margin:16px 0 0 auto;font-size:14px;min-width:260px;">
            <tr><td style="padding:4px 8px;color:${C.muted};">Subtotal</td><td style="padding:4px 8px;text-align:right;">${money(cotizacion.subtotal)}</td></tr>
            ${descuentoRow}
            <tr><td style="padding:10px 8px;border-top:2px solid ${C.golden};font-weight:700;color:${C.midnight};">Total</td><td style="padding:10px 8px;border-top:2px solid ${C.golden};text-align:right;font-weight:700;font-size:16px;color:${C.midnight};">${money(cotizacion.total)}</td></tr>
          </table>
          ${observaciones}${extra?.html ?? ''}
        </td></tr>
        <tr><td align="center" style="padding:32px;">
          <a href="${waUrl}" style="display:inline-block;background:#1A9E50;color:#ffffff;text-decoration:none;padding:14px 28px;border-radius:999px;font-weight:600;font-size:14px;">Confirmar por WhatsApp</a>
          <p style="margin:16px 0 0;font-size:12px;color:${C.muted};">Precios en ${escapeHtml(cotizacion.moneda)} sujetos a disponibilidad al momento de la reserva.</p>
        </td></tr>
        <tr><td style="background:${C.midnight};padding:18px 32px;text-align:center;color:${C.goldenLight};font-size:12px;">
          Luxury Horizon · <a href="https://luxuryhorizon.lat" style="color:${C.goldenLight};">luxuryhorizon.lat</a> · WhatsApp +57 312 632 2306
        </td></tr>
      </table>
    </td></tr>
  </table>
</body></html>`;

  const text = [
    `${etiqueta} N.º ${numero} — Luxury Horizon`,
    `Cliente: ${nombreCliente}`,
    `Fecha de emisión: ${formatFecha(cotizacion.fechaEmision)}`,
    `Adjuntamos tu ${etiqueta.toLowerCase()} en PDF.`,
    '',
    ...items.map(
      (i) =>
        `- ${cuandoTexto(i)} · ${i.nombre} · ${i.cantidad} × ${money(i.precioUnitario)} = ${money(i.subtotal)}`,
    ),
    '',
    `Subtotal: ${money(cotizacion.subtotal)}`,
    ...(cotizacion.descuento > 0
      ? [`Descuento: ${money(cotizacion.descuento)}`]
      : []),
    `Total: ${money(cotizacion.total)}`,
    ...(cotizacion.observaciones
      ? ['', `Observaciones: ${cotizacion.observaciones}`]
      : []),
    ...(extra?.text ?? []),
    '',
    `Confirmar por WhatsApp: ${waUrl}`,
  ].join('\n');

  return { subject, html, text };
}
