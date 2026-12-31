import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { promises as fs } from 'fs';
import { dirname, isAbsolute, relative, resolve, sep } from 'path';

/** La ruta pedida cae fuera de PDF_STORAGE_DIR (path traversal o ruta absoluta). */
export class PdfPathOutsideStorageError extends Error {
  constructor(relativePath: string) {
    super(
      `Ruta de PDF fuera del directorio de almacenamiento: ${relativePath}`,
    );
    this.name = 'PdfPathOutsideStorageError';
  }
}

/**
 * Resuelve `relativePath` dentro de `baseDir` y rechaza cualquier ruta que
 * salga de él ('..', rutas absolutas, bytes nulos).
 */
export function resolveInside(baseDir: string, relativePath: string): string {
  const base = resolve(baseDir);
  if (
    !relativePath ||
    relativePath.includes('\0') ||
    isAbsolute(relativePath)
  ) {
    throw new PdfPathOutsideStorageError(relativePath);
  }
  const target = resolve(base, relativePath);
  const rel = relative(base, target);
  if (!rel || rel === '..' || rel.startsWith(`..${sep}`) || isAbsolute(rel)) {
    throw new PdfPathOutsideStorageError(relativePath);
  }
  return target;
}

/**
 * PDFs de cotizaciones en disco (spec 12), bajo PDF_STORAGE_DIR. En el
 * contenedor esa carpeta es un volumen nombrado y sobrevive a los deploys.
 * Todas las rutas que recibe son relativas al directorio base.
 */
@Injectable()
export class CotizacionPdfStorage {
  constructor(private readonly config: ConfigService) {}

  baseDir(): string {
    return resolve(this.config.getOrThrow<string>('pdf.storageDir'));
  }

  resolve(relativePath: string): string {
    return resolveInside(this.baseDir(), relativePath);
  }

  /** Contenido del archivo, o null si no existe. */
  async read(relativePath: string): Promise<Buffer | null> {
    try {
      return await fs.readFile(this.resolve(relativePath));
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null;
      throw error;
    }
  }

  /** Escribe de forma atómica (archivo temporal + rename). */
  async write(relativePath: string, content: Buffer): Promise<void> {
    const target = this.resolve(relativePath);
    await fs.mkdir(dirname(target), { recursive: true });
    const tmp = `${target}.${process.pid}.${Date.now()}.tmp`;
    await fs.writeFile(tmp, content);
    await fs.rename(tmp, target);
  }

  /** Borra el archivo si existe (no falla si ya no está). */
  async remove(relativePath: string): Promise<void> {
    await fs.rm(this.resolve(relativePath), { force: true });
  }
}
