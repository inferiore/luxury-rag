import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CatalogoPublicacion } from './catalogo-publicacion.entity';

export type NuevaPublicacionCatalogo = Pick<
  CatalogoPublicacion,
  'publicadoPorId' | 'hash' | 'tamanoBytes' | 'cantidadTours'
>;

/** Spec 20: historial de publicaciones del catálogo del sitio. */
@Injectable()
export class CatalogoPublicacionesRepository {
  constructor(
    @InjectRepository(CatalogoPublicacion)
    private readonly publicaciones: Repository<CatalogoPublicacion>,
  ) {}

  registrar(data: NuevaPublicacionCatalogo): Promise<CatalogoPublicacion> {
    return this.publicaciones.save(this.publicaciones.create(data));
  }

  /** La más reciente, con el usuario que la hizo (null si no hay ninguna). */
  async findUltima(): Promise<CatalogoPublicacion | null> {
    const [ultima] = await this.publicaciones.find({
      relations: { publicadoPor: true },
      order: { publicadoAt: 'DESC' },
      take: 1,
    });
    return ultima ?? null;
  }
}
