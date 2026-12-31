import { Injectable, NotFoundException } from '@nestjs/common';
import { UpdateProductoDto } from './dto/producto.dto';
import { Producto } from './entities/producto.entity';
import { ProductosRepository } from './productos.repository';

@Injectable()
export class ProductosService {
  constructor(private readonly repository: ProductosRepository) {}

  search(term?: string, destino?: string): Promise<Producto[]> {
    return this.repository.search(term, destino);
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

  async update(id: string, dto: UpdateProductoDto): Promise<Producto> {
    const producto = await this.findById(id);
    Object.assign(producto, dto);
    return this.repository.save(producto);
  }
}
