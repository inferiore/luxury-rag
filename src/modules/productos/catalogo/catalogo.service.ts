import { Injectable, Logger } from '@nestjs/common';
import type { Catalog } from '../../../database/seeds/catalogo.types';
import type { Usuario } from '../../usuarios/entities/usuario.entity';
import { ProductosRepository } from '../productos.repository';
import {
  CatalogoArchivoPublisher,
  PublicacionEstado,
} from './catalogo-archivo.publisher';
import type { CatalogoPublicacion } from './catalogo-publicacion.entity';
import { CatalogoPublicacionesRepository } from './catalogo-publicaciones.repository';
import { productosACatalogo, serializarCatalogo } from './productos-a-catalogo';

/** Última publicación, para la pestaña Tours. */
export interface CatalogoPublicacionDto {
  publicadoAt: Date;
  publicadoPor: { id: string; nombre: string } | null;
  tours: number;
  bytes: number;
  hash: string;
}

export interface CatalogoEstado {
  /** false → falta la carpeta compartida o no se puede escribir: botón deshabilitado. */
  disponible: boolean;
  motivo: string | null;
  ultimaPublicacion: CatalogoPublicacionDto | null;
}

export interface CatalogoPublicado {
  estado: PublicacionEstado;
  /** Tours en el catálogo (tras agrupar los duplicados por horario). */
  productos: number;
  /** Registro de esta publicación, o la última si no hubo cambios. */
  publicacion: CatalogoPublicacionDto | null;
}

export function toPublicacionDto(
  p: CatalogoPublicacion,
  usuario?: Pick<Usuario, 'id' | 'nombre'> | null,
): CatalogoPublicacionDto {
  const autor = usuario ?? p.publicadoPor ?? null;
  return {
    publicadoAt: p.publicadoAt,
    publicadoPor: autor ? { id: autor.id, nombre: autor.nombre } : null,
    tours: p.cantidadTours,
    bytes: p.tamanoBytes,
    hash: p.hash,
  };
}

/** Spec 20: catálogo público del sitio generado desde los tours activos. */
@Injectable()
export class CatalogoService {
  private readonly logger = new Logger(CatalogoService.name);

  constructor(
    private readonly repository: ProductosRepository,
    private readonly archivo: CatalogoArchivoPublisher,
    private readonly publicaciones: CatalogoPublicacionesRepository,
  ) {}

  async generar(): Promise<Catalog> {
    return productosACatalogo(await this.repository.findActivos());
  }

  async estado(): Promise<CatalogoEstado> {
    const [carpeta, ultima] = await Promise.all([
      this.archivo.verificarCarpeta(),
      this.publicaciones.findUltima(),
    ]);
    return {
      disponible: carpeta.disponible,
      motivo: carpeta.motivo,
      ultimaPublicacion: ultima ? toPublicacionDto(ultima) : null,
    };
  }

  async publicar(usuario?: Usuario): Promise<CatalogoPublicado> {
    const catalogo = await this.generar();
    const productos = catalogo.destinations.reduce(
      (n, d) => n + d.products.length,
      0,
    );
    const resultado = await this.archivo.publicar(serializarCatalogo(catalogo));

    if (resultado.estado === 'sin-cambios') {
      const ultima = await this.publicaciones.findUltima();
      return {
        estado: 'sin-cambios',
        productos,
        publicacion: ultima ? toPublicacionDto(ultima) : null,
      };
    }

    // El archivo ya está publicado: si falla el registro del historial no se
    // reporta error (el sitio ya muestra la versión nueva), solo se anota.
    try {
      const registro = await this.publicaciones.registrar({
        publicadoPorId: usuario?.id ?? null,
        hash: resultado.hash,
        tamanoBytes: resultado.bytes,
        cantidadTours: productos,
      });
      return {
        estado: 'publicado',
        productos,
        publicacion: toPublicacionDto(registro, usuario ?? null),
      };
    } catch (err) {
      this.logger.error(
        `Catálogo publicado pero no se pudo registrar en catalogo_publicaciones: ${
          err instanceof Error ? err.message : String(err)
        }`,
      );
      return { estado: 'publicado', productos, publicacion: null };
    }
  }
}
