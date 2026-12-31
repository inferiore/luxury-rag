import { Injectable, Logger } from '@nestjs/common';
import type { Cotizacion } from '../../cotizaciones/entities/cotizacion.entity';
import { CotizacionPdfStorage } from '../../cotizaciones/pdf/cotizacion-pdf.storage';
import type { CotizacionPago } from '../entities/cotizacion-pago.entity';
import type { ReciboCaja } from '../entities/recibo-caja.entity';
import { PagosRepository } from '../pagos.repository';
import { UsuariosRepository } from '../../usuarios/usuarios.repository';
import {
  buildReciboPdfData,
  reciboPdfFilename,
  reciboPdfHash,
  renderReciboPdf,
} from './recibo-pdf.renderer';

export interface ReciboPdf {
  filename: string;
  content: Buffer;
}

/** `<cotizacionId>/Recibo-012.pdf`, junto a los PDFs de esa cotización. */
export function reciboPdfRelativePath(
  recibo: Pick<ReciboCaja, 'cotizacionId' | 'numero'>,
): string {
  return `${recibo.cotizacionId}/${reciboPdfFilename(recibo.numero)}`;
}

/**
 * PDF vigente de un recibo (spec 14), mismo patrón que el de cotizaciones:
 * se reutiliza el archivo en disco si la huella coincide; si no, se genera,
 * se guarda (PDF_STORAGE_DIR) y se actualiza la referencia.
 */
@Injectable()
export class ReciboPdfService {
  private readonly logger = new Logger(ReciboPdfService.name);

  constructor(
    private readonly repository: PagosRepository,
    private readonly storage: CotizacionPdfStorage,
    private readonly usuarios: UsuariosRepository,
  ) {}

  async obtener(
    recibo: ReciboCaja,
    pago: Pick<CotizacionPago, 'metodo' | 'referencia' | 'creadoPor'>,
    cotizacion: Cotizacion,
  ): Promise<ReciboPdf> {
    // Spec 18: firma de quien registró el pago (nombre en "ELABORADO POR").
    const firma = pago.creadoPor?.firmaMime
      ? await this.usuarios.findFirma(pago.creadoPor.id)
      : null;
    const data = buildReciboPdfData(recibo, pago, cotizacion, firma);
    const filename = reciboPdfFilename(recibo.numero);
    const pdfPath = reciboPdfRelativePath(recibo);
    const pdfHash = reciboPdfHash(data);

    if (recibo.pdfPath === pdfPath && recibo.pdfHash === pdfHash) {
      const existente = await this.storage.read(pdfPath);
      if (existente) return { filename, content: existente };
    }

    const content = await renderReciboPdf(data, {
      firma: firma?.content ?? null,
    });
    await this.storage.write(pdfPath, content);
    await this.repository.saveReciboPdfRef(recibo.id, {
      pdfPath,
      pdfHash,
      pdfGeneratedAt: new Date(),
    });
    this.logger.log(`Recibo ${filename} generado (${content.length} bytes)`);
    return { filename, content };
  }
}
