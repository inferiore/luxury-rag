import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ClientesListFilters, ClientesRepository } from './clientes.repository';
import { CreateClienteDto, UpdateClienteDto } from './dto/cliente.dto';
import { Cliente } from './entities/cliente.entity';

/**
 * Normaliza el número de identificación: sin espacios ni puntos y en
 * mayúsculas ("1.020.345 678" → "1020345678", "ab123" → "AB123"). Conserva
 * guiones para el dígito de verificación del NIT.
 */
export interface Paginated<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export function normalizeIdentificacion(value: string): string {
  return value.replace(/[\s.]/g, '').toUpperCase();
}

@Injectable()
export class ClientesService {
  constructor(private readonly repository: ClientesRepository) {}

  search(term?: string): Promise<Cliente[]> {
    return this.repository.search(term);
  }

  async list(filters: ClientesListFilters): Promise<Paginated<Cliente>> {
    const { items, total } = await this.repository.findPaginated(filters);
    return {
      items,
      total,
      page: filters.page,
      limit: filters.limit,
      totalPages: Math.max(1, Math.ceil(total / filters.limit)),
    };
  }

  async findById(id: string): Promise<Cliente> {
    const cliente = await this.repository.findById(id);
    if (!cliente) throw new NotFoundException(`Cliente ${id} no existe`);
    return cliente;
  }

  async create(dto: CreateClienteDto): Promise<Cliente> {
    const numeroIdentificacion = normalizeIdentificacion(
      dto.numeroIdentificacion,
    );
    await this.assertIdentificacionLibre(
      dto.tipoIdentificacion,
      numeroIdentificacion,
    );
    return this.repository.create({
      ...dto,
      email: dto.email?.toLowerCase() ?? null,
      ciudad: dto.ciudad ?? null,
      numeroIdentificacion,
    });
  }

  async update(id: string, dto: UpdateClienteDto): Promise<Cliente> {
    const cliente = await this.findById(id);
    const tipo = dto.tipoIdentificacion ?? cliente.tipoIdentificacion;
    const numero = dto.numeroIdentificacion
      ? normalizeIdentificacion(dto.numeroIdentificacion)
      : cliente.numeroIdentificacion;

    if (
      tipo !== cliente.tipoIdentificacion ||
      numero !== cliente.numeroIdentificacion
    ) {
      await this.assertIdentificacionLibre(tipo, numero, id);
    }

    Object.assign(cliente, {
      ...dto,
      ...(dto.email !== undefined && {
        email: dto.email?.toLowerCase() ?? null,
      }),
      tipoIdentificacion: tipo,
      numeroIdentificacion: numero,
    });
    return this.repository.save(cliente);
  }

  private async assertIdentificacionLibre(
    tipo: Cliente['tipoIdentificacion'],
    numero: string,
    exceptId?: string,
  ): Promise<void> {
    const existing = await this.repository.findByIdentificacion(tipo, numero);
    if (existing && existing.id !== exceptId) {
      throw new ConflictException(
        `Ya existe un cliente con ${tipo} ${numero}: ${existing.nombresApellidos}`,
      );
    }
  }
}
