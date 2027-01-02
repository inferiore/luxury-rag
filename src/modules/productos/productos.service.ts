import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Paginated } from '../clientes/clientes.service';
import {
  CreateProductoDto,
  ProductoMetadataDto,
  UpdateProductoDto,
} from './dto/producto.dto';
import { Producto, ProductoMetadata } from './entities/producto.entity';
import {
  ProductosListFilters,
  ProductosRepository,
} from './productos.repository';
import { horarioValido } from './horario';
import { ProveedoresService } from '../proveedores/proveedores.service';
import { slugify, uniqueSlug } from './slug';

export const HORARIO_INVALIDO =
  'La hora de fin debe ser posterior a la hora de inicio';

/**
 * Fusiona la metadata enviada con la guardada: solo se reemplazan las claves
 * presentes en `patch`, así se conservan las que el formulario no edita
 * (`catalog_id` u otras que traiga el catálogo).
 */
export function mergeMetadata(
  current: ProductoMetadata | null | undefined,
  patch: ProductoMetadataDto | null | undefined,
): ProductoMetadata | null {
  if (!patch) return current ?? null;
  const cambios = Object.fromEntries(
    Object.entries(patch).filter(([, value]) => value !== undefined),
  );
  return { ...(current ?? {}), ...cambios };
}

/** ¿Es un error de clave única de la base (Postgres, MySQL o SQLite)? */
function isUniqueViolation(error: unknown): boolean {
  const e = error as { code?: string; driverError?: { code?: string } };
  const code = e?.driverError?.code ?? e?.code;
  return (
    code === '23505' ||
    code === 'ER_DUP_ENTRY' ||
    code === 'SQLITE_CONSTRAINT' ||
    /UNIQUE constraint failed/i.test(String((error as Error)?.message))
  );
}

@Injectable()
export class ProductosService {
  constructor(
    private readonly repository: ProductosRepository,
    private readonly proveedoresService: ProveedoresService,
  ) {}

  search(term?: string, destino?: string): Promise<Producto[]> {
    return this.repository.search(term, destino);
  }

  async list(filters: ProductosListFilters): Promise<Paginated<Producto>> {
    const { items, total } = await this.repository.findPaginated(filters);
    return {
      items,
      total,
      page: filters.page,
      limit: filters.limit,
      totalPages: Math.max(1, Math.ceil(total / filters.limit)),
    };
  }

  destinos(): Promise<string[]> {
    return this.repository.findDestinos();
  }

  async findById(id: string): Promise<Producto> {
    const producto = await this.repository.findById(id);
    if (!producto) throw new NotFoundException(`Producto ${id} no existe`);
    return producto;
  }

  /** Devuelve los productos de `ids` indexados por id; falla si falta alguno. */
  async findManyByIds(ids: string[]): Promise<Map<string, Producto>> {
    const unique = [...new Set(ids)];
    const productos = await this.repository.findByIds(unique);
    const byId = new Map(productos.map((p) => [p.id, p]));
    const missing = unique.filter((id) => !byId.has(id));
    if (missing.length) {
      throw new NotFoundException(
        `Productos no encontrados: ${missing.join(', ')}`,
      );
    }
    return byId;
  }

  /**
   * Crea un tour. Sin slug explícito se genera del nombre y se le agrega un
   * sufijo (-2, -3…) si ya existe; un slug explícito ocupado es un 409.
   */
  async create(dto: CreateProductoDto): Promise<Producto> {
    const { slug: slugExplicito, metadata, ...campos } = dto;
    if (!horarioValido(campos.horaInicio, campos.horaFin)) {
      throw new BadRequestException(HORARIO_INVALIDO);
    }
    await this.proveedoresService.assertExisten([campos.proveedorId]);
    let slug: string;
    if (slugExplicito) {
      slug = slugify(slugExplicito);
      const usados = await this.repository.findSlugsStartingWith(slug);
      if (usados.includes(slug)) {
        throw new ConflictException(`Ya existe un tour con el slug ${slug}`);
      }
    } else {
      const base = slugify(dto.nombre);
      slug = uniqueSlug(
        base,
        await this.repository.findSlugsStartingWith(base || 'tour'),
      );
    }

    try {
      return await this.repository.create({
        ...campos,
        slug,
        neto: campos.neto ?? null,
        costoMuelle: campos.costoMuelle ?? null,
        precioDolar: campos.precioDolar ?? null,
        moneda: campos.moneda ?? 'COP',
        descripcion: campos.descripcion ?? null,
        lugarEmbarque: campos.lugarEmbarque ?? null,
        horaInicio: campos.horaInicio ?? null,
        horaFin: campos.horaFin ?? null,
        proveedorId: campos.proveedorId ?? null,
        activo: campos.activo ?? true,
        metadata: mergeMetadata(null, metadata),
      });
    } catch (error) {
      // Otro admin creó el mismo slug entre la consulta y el insert.
      if (isUniqueViolation(error)) {
        throw new ConflictException(
          `Ya existe un tour con el slug ${slug}; intenta de nuevo`,
        );
      }
      throw error;
    }
  }

  async update(id: string, dto: UpdateProductoDto): Promise<Producto> {
    const producto = await this.findById(id);
    const { metadata, ...campos } = dto;
    // Se valida con el horario resultante: puede cambiar solo una de las horas.
    const inicio =
      campos.horaInicio !== undefined ? campos.horaInicio : producto.horaInicio;
    const fin =
      campos.horaFin !== undefined ? campos.horaFin : producto.horaFin;
    if (!horarioValido(inicio, fin)) {
      throw new BadRequestException(HORARIO_INVALIDO);
    }
    await this.proveedoresService.assertExisten([campos.proveedorId]);
    Object.assign(producto, campos);
    if (metadata !== undefined) {
      producto.metadata = mergeMetadata(producto.metadata, metadata);
    }
    return this.repository.save(producto);
  }
}
