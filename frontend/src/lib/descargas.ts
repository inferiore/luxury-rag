import { descargarCalendarioIcs, descargarCotizacionPdf } from '../api/cotizaciones';
import { descargarReciboPdf } from '../api/pagos';

/**
 * Dispara la descarga de un Blob en el navegador con un <a download>
 * temporal. La URL se libera en el siguiente tick para no cortar la descarga.
 */
export function guardarArchivo(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.rel = 'noopener';
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

/** Descarga el PDF de una cotización guardada y lo guarda en el equipo. Devuelve el nombre. */
export async function descargarYGuardarPdf(id: string): Promise<string> {
  const { blob, filename } = await descargarCotizacionPdf(id);
  guardarArchivo(blob, filename);
  return filename;
}

/** Descarga el PDF de un recibo de caja y lo guarda en el equipo. Devuelve el nombre. */
export async function descargarYGuardarRecibo(reciboId: string): Promise<string> {
  const { blob, filename } = await descargarReciboPdf(reciboId);
  guardarArchivo(blob, filename);
  return filename;
}

/** Descarga el .ics con los recordatorios del itinerario (spec 16). Devuelve el nombre. */
export async function descargarYGuardarCalendario(id: string): Promise<string> {
  const { blob, filename } = await descargarCalendarioIcs(id);
  guardarArchivo(blob, filename);
  return filename;
}
