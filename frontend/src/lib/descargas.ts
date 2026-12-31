import { descargarCotizacionPdf } from '../api/cotizaciones';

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
