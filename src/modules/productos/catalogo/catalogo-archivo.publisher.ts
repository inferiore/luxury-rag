import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHash, randomBytes } from 'crypto';
import { constants as fsConstants } from 'fs';
import * as fs from 'fs/promises';
import { join } from 'path';

/** Nombre del archivo publicado dentro de CATALOG_PUBLISH_DIR. */
export const CATALOGO_ARCHIVO = 'catalogo.json';

export type PublicacionEstado = 'publicado' | 'sin-cambios';

export interface CarpetaEstado {
  /** true → la carpeta existe y se puede escribir. */
  disponible: boolean;
  /** Por qué no se puede publicar (null si disponible). */
  motivo: string | null;
}

export interface ArchivoPublicado {
  estado: PublicacionEstado;
  /** sha256 (hex) del contenido nuevo. */
  hash: string;
  bytes: number;
}

/**
 * ¿El contenido publicado equivale al nuevo? Compara el JSON parseado (ignora
 * formato y salto final); si el actual no es JSON válido, se considera distinto.
 */
export function mismoContenido(actual: string, nuevo: string): boolean {
  try {
    return (
      JSON.stringify(JSON.parse(actual)) === JSON.stringify(JSON.parse(nuevo))
    );
  } catch {
    return false;
  }
}

export function sha256(contenido: string): string {
  return createHash('sha256').update(contenido, 'utf8').digest('hex');
}

/**
 * Spec 20: publica catalogo.json en la carpeta compartida con el sitio
 * (`/srv/luxury/catalogo` en la VM, montada en rag-app y, de solo lectura, en
 * el nginx del sitio). Escritura atómica: archivo temporal en la MISMA
 * carpeta + rename, para que nginx nunca sirva un JSON a medio escribir.
 * No crea la carpeta: si falta el montaje, se responde 503 en vez de escribir
 * dentro del contenedor, donde el sitio no lo vería.
 */
@Injectable()
export class CatalogoArchivoPublisher {
  constructor(private readonly config: ConfigService) {}

  get dir(): string {
    return this.config.get<string>('catalog.publishDir') ?? '';
  }

  get archivo(): string {
    return join(this.dir, CATALOGO_ARCHIVO);
  }

  async verificarCarpeta(): Promise<CarpetaEstado> {
    if (!this.dir) {
      return {
        disponible: false,
        motivo:
          'La publicación del catálogo no está configurada: define CATALOG_PUBLISH_DIR en el servidor.',
      };
    }
    try {
      const stat = await fs.stat(this.dir);
      if (!stat.isDirectory()) throw new Error('no es carpeta');
    } catch {
      return {
        disponible: false,
        motivo: `La carpeta compartida del catálogo (${this.dir}) no existe en el servidor: revisa el montaje /srv/luxury/catalogo.`,
      };
    }
    try {
      await fs.access(this.dir, fsConstants.W_OK | fsConstants.R_OK);
    } catch {
      return {
        disponible: false,
        motivo: `La app no puede escribir en la carpeta compartida del catálogo (${this.dir}): revisa sus permisos.`,
      };
    }
    return { disponible: true, motivo: null };
  }

  /** Contenido publicado actual (null si aún no existe o no se puede leer). */
  async leerActual(): Promise<string | null> {
    try {
      return await fs.readFile(this.archivo, 'utf8');
    } catch {
      return null;
    }
  }

  /** Escribe `contenido` si difiere del publicado. 503 si la carpeta no sirve. */
  async publicar(contenido: string): Promise<ArchivoPublicado> {
    const carpeta = await this.verificarCarpeta();
    if (!carpeta.disponible) {
      throw new ServiceUnavailableException(carpeta.motivo);
    }
    const base = {
      hash: sha256(contenido),
      bytes: Buffer.byteLength(contenido, 'utf8'),
    };
    const actual = await this.leerActual();
    if (actual !== null && mismoContenido(actual, contenido)) {
      return { estado: 'sin-cambios', ...base };
    }

    const tmp = join(
      this.dir,
      `.${CATALOGO_ARCHIVO}.${process.pid}.${randomBytes(6).toString('hex')}.tmp`,
    );
    try {
      const handle = await fs.open(tmp, 'w', 0o644);
      try {
        await handle.writeFile(contenido, 'utf8');
        await handle.sync();
      } finally {
        await handle.close();
      }
      await fs.rename(tmp, this.archivo);
    } catch {
      await fs.rm(tmp, { force: true }).catch(() => undefined);
      throw new ServiceUnavailableException(
        `No se pudo escribir el catálogo en la carpeta compartida (${this.dir}).`,
      );
    }
    return { estado: 'publicado', ...base };
  }
}
