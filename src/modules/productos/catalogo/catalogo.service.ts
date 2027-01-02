import { Injectable } from '@nestjs/common';
import type { Catalog } from '../../../database/seeds/catalogo.types';
import { ProductosRepository } from '../productos.repository';
import {
  GithubCatalogPublisher,
  PublicacionResultado,
} from './github-catalog.publisher';
import { productosACatalogo, serializarCatalogo } from './productos-a-catalogo';

export interface CatalogoEstado {
  /** false → falta GITHUB_CATALOG_TOKEN: el botón "Publicar" se deshabilita. */
  configurado: boolean;
  repo: string;
  path: string;
}

export interface CatalogoPublicado extends PublicacionResultado {
  /** Tours en el catálogo publicado (tras agrupar los duplicados por horario). */
  productos: number;
}

/** Spec 20: catálogo público del sitio generado desde los tours activos. */
@Injectable()
export class CatalogoService {
  constructor(
    private readonly repository: ProductosRepository,
    private readonly publisher: GithubCatalogPublisher,
  ) {}

  async generar(): Promise<Catalog> {
    return productosACatalogo(await this.repository.findActivos());
  }

  estado(): CatalogoEstado {
    return {
      configurado: this.publisher.isConfigured(),
      repo: this.publisher.repo,
      path: this.publisher.path,
    };
  }

  async publicar(): Promise<CatalogoPublicado> {
    const catalogo = await this.generar();
    const resultado = await this.publisher.publish(
      serializarCatalogo(catalogo),
    );
    const productos = catalogo.destinations.reduce(
      (n, d) => n + d.products.length,
      0,
    );
    return { ...resultado, productos };
  }
}
