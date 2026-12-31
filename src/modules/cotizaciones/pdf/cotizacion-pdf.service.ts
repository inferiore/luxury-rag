import { Injectable, Logger } from '@nestjs/common';
import { CotizacionesRepository } from '../cotizaciones.repository';
import type { Cotizacion } from '../entities/cotizacion.entity';
import {
  cotizacionPdfFilename,
  pdfContentHash,
  renderCotizacionPdf,
} from './cotizacion-pdf.renderer';
import { CotizacionPdfStorage } from './cotizacion-pdf.storage';
import { UsuariosRepository } from '../../usuarios/usuarios.repository';
import type { ElaboradoPorPdf } from './firma-pdf';

export interface CotizacionPdf {
  filename: string;
  content: Buffer;
}

/** `<cotizacionId>/<Cotizacion|Itinerario>-<numero>.pdf`, relativo a PDF_STORAGE_DIR. */
export function cotizacionPdfRelativePath(
  cotizacion: Pick<Cotizacion, 'id' | 'tipo' | 'numero'>,
): string {
  return `${cotizacion.id}/${cotizacionPdfFilename(cotizacion)}`;
}

/**
 * Obtiene el PDF vigente de una cotización (spec 12): si el archivo guardado
 * corresponde a la huella actual del contenido lo reutiliza; si no existe o
 * quedó desactualizado lo genera, lo guarda en disco y actualiza la
 * referencia en la base.
 */
@Injectable()
export class CotizacionPdfService {
  private readonly logger = new Logger(CotizacionPdfService.name);

  constructor(
    private readonly repository: CotizacionesRepository,
    private readonly storage: CotizacionPdfStorage,
    private readonly usuarios: UsuariosRepository,
  ) {}

  async obtener(cotizacion: Cotizacion): Promise<CotizacionPdf> {
    const filename = cotizacionPdfFilename(cotizacion);
    const pdfPath = cotizacionPdfRelativePath(cotizacion);
    const elaborado = await this.elaboradoPor(cotizacion);
    const pdfHash = pdfContentHash(cotizacion, elaborado);

    if (cotizacion.pdfPath === pdfPath && cotizacion.pdfHash === pdfHash) {
      const existente = await this.storage.read(pdfPath);
      if (existente) return { filename, content: existente };
    }

    const content = await renderCotizacionPdf(cotizacion, { elaborado });
    await this.storage.write(pdfPath, content);
    await this.repository.savePdfRef(
      cotizacion.id,
      { pdfPath, pdfHash, pdfGeneratedAt: new Date() },
      cotizacion.updatedAt,
    );
    // Si cambió el tipo (Cotización ↔ Itinerario) el nombre cambia: se borra
    // el archivo anterior para no dejar huérfanos.
    if (cotizacion.pdfPath && cotizacion.pdfPath !== pdfPath) {
      await this.storage.remove(cotizacion.pdfPath).catch((error: Error) => {
        this.logger.warn(
          `No se pudo borrar el PDF anterior ${cotizacion.pdfPath}: ${error.message}`,
        );
      });
    }
    return { filename, content };
  }

  /** Spec 18: nombre y firma de quien guardó la cotización (si se sabe). */
  private async elaboradoPor(
    cotizacion: Pick<Cotizacion, 'elaboradoPorId'>,
  ): Promise<ElaboradoPorPdf | null> {
    if (!cotizacion.elaboradoPorId) return null;
    const usuario = await this.usuarios.findById(cotizacion.elaboradoPorId);
    if (!usuario) return null;
    const firma = usuario.firmaMime
      ? await this.usuarios.findFirma(usuario.id)
      : null;
    return { nombre: usuario.nombre, firma };
  }
}
