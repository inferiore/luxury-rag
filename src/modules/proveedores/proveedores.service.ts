import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Paginated } from '../clientes/clientes.service';
import { hoyEnColombia } from '../cotizaciones/cotizacion-calculos';
import type { CotizacionItem } from '../cotizaciones/entities/cotizacion-item.entity';
import type { Usuario } from '../usuarios/entities/usuario.entity';
import {
  CreateProveedorDto,
  CrearMovimientoDto,
  UpdateProveedorDto,
} from './dto/proveedor.dto';
import { ProveedorMovimiento } from './entities/proveedor-movimiento.entity';
import { Proveedor } from './entities/proveedor.entity';
import {
  cobroOperadorEfectivo,
  construirEstadoCuenta,
  construirResumen,
  EstadoCuenta,
  FilaSinSaldo,
  netoTotal,
  ResumenProveedores,
  saldoLinea,
} from './estado-cuenta';
import {
  ProveedoresListFilters,
  ProveedoresRepository,
} from './proveedores.repository';

/** Movimiento tal como lo devuelve la API (sin datos del usuario salvo el nombre). */
export interface MovimientoPublico {
  id: string;
  proveedorId: string;
  direccion: ProveedorMovimiento['direccion'];
  monto: number;
  fecha: string;
  metodo: ProveedorMovimiento['metodo'];
  referencia: string | null;
  notas: string | null;
  anuladoAt: Date | null;
  createdAt: Date;
}

export function toMovimientoPublico(m: ProveedorMovimiento): MovimientoPublico {
  return {
    id: m.id,
    proveedorId: m.proveedorId,
    direccion: m.direccion,
    monto: m.monto,
    fecha: m.fecha,
    metodo: m.metodo,
    referencia: m.referencia,
    notas: m.notas,
    anuladoAt: m.anuladoAt,
    createdAt: m.createdAt,
  };
}

/** Fila de cargo a partir de una línea de cotización que cuenta. */
export function cargoDesdeLinea(
  item: CotizacionItem,
  orden: number,
): FilaSinSaldo {
  const c = item.cotizacion;
  return {
    tipo: 'cargo',
    fecha: item.fechaServicio ?? c?.fechaEmision ?? '',
    itemId: item.id,
    cotizacionId: item.cotizacionId,
    cotizacionNumero: c?.numero ?? 0,
    tipoCotizacion: c?.tipo ?? 'cotizacion',
    cliente: c?.cliente?.nombresApellidos ?? null,
    servicio: item.nombre,
    cantidad: item.cantidad,
    netoUnitario: item.netoUnitario,
    netoTotal: netoTotal(item),
    cobroOperador: cobroOperadorEfectivo(item),
    cobroRegistrado: item.cobroOperador !== null,
    saldoLinea: saldoLinea(item),
    orden,
  };
}

/** Fila de pago; `orden` = momento de creación para desempatar en la misma fecha. */
export function filaDesdeMovimiento(m: ProveedorMovimiento): FilaSinSaldo {
  return {
    tipo: 'movimiento',
    fecha: m.fecha,
    movimientoId: m.id,
    direccion: m.direccion,
    monto: m.monto,
    metodo: m.metodo,
    referencia: m.referencia,
    notas: m.notas,
    anulado: m.anuladoAt !== null,
    creadoPor: m.creadoPor?.nombre ?? null,
    orden: new Date(m.createdAt).getTime() || 0,
  };
}

@Injectable()
export class ProveedoresService {
  constructor(private readonly repository: ProveedoresRepository) {}

  async list(filters: ProveedoresListFilters): Promise<Paginated<Proveedor>> {
    const { items, total } = await this.repository.findPaginated(filters);
    return {
      items,
      total,
      page: filters.page,
      limit: filters.limit,
      totalPages: Math.max(1, Math.ceil(total / filters.limit)),
    };
  }

  async findById(id: string): Promise<Proveedor> {
    const proveedor = await this.repository.findById(id);
    if (!proveedor) throw new NotFoundException(`Proveedor ${id} no existe`);
    return proveedor;
  }

  /**
   * Verifica que existan los operadores (tours y líneas de cotización los
   * referencian). Un inactivo se acepta: una venta antigua puede conservarlo.
   */
  async assertExisten(ids: (string | null | undefined)[]): Promise<void> {
    const unicos = [...new Set(ids.filter((id): id is string => Boolean(id)))];
    if (!unicos.length) return;
    const encontrados = new Set(
      (await this.repository.findByIds(unicos)).map((p) => p.id),
    );
    const faltan = unicos.filter((id) => !encontrados.has(id));
    if (faltan.length) {
      throw new BadRequestException(
        `Operadores no encontrados: ${faltan.join(', ')}`,
      );
    }
  }

  create(dto: CreateProveedorDto): Promise<Proveedor> {
    return this.repository.create({
      nombre: dto.nombre,
      nit: dto.nit ?? null,
      contactoNombre: dto.contactoNombre ?? null,
      telefono: dto.telefono ?? null,
      email: dto.email?.toLowerCase() ?? null,
      banco: dto.banco ?? null,
      tipoCuenta: dto.tipoCuenta ?? null,
      numeroCuenta: dto.numeroCuenta ?? null,
      titularCuenta: dto.titularCuenta ?? null,
      notas: dto.notas ?? null,
      activo: dto.activo ?? true,
    });
  }

  async update(id: string, dto: UpdateProveedorDto): Promise<Proveedor> {
    const proveedor = await this.findById(id);
    const campos = Object.fromEntries(
      Object.entries(dto).filter(([, value]) => value !== undefined),
    ) as Partial<Proveedor>;
    if (typeof campos.email === 'string') {
      campos.email = campos.email.toLowerCase();
    }
    Object.assign(proveedor, campos);
    return this.repository.save(proveedor);
  }

  /** Estado de cuenta calculado (cargos + pagos) con saldo acumulado. */
  async estadoCuenta(
    id: string,
    rango: { desde?: string | null; hasta?: string | null } = {},
  ): Promise<EstadoCuenta & { proveedor: Proveedor }> {
    if (rango.desde && rango.hasta && rango.desde > rango.hasta) {
      throw new BadRequestException(
        'La fecha "desde" no puede ser posterior a "hasta"',
      );
    }
    const proveedor = await this.findById(id);
    const [lineas, movimientos] = await Promise.all([
      this.repository.findLineasQueCuentan(id),
      this.repository.findMovimientos(id),
    ]);
    const filas = [
      ...lineas.map((l, i) => cargoDesdeLinea(l, i)),
      ...movimientos.map(filaDesdeMovimiento),
    ];
    return { proveedor, ...construirEstadoCuenta(filas, rango) };
  }

  /** Saldo de cada operador y totales por cobrar / por pagar. */
  async resumen(): Promise<ResumenProveedores> {
    const [proveedores, lineas, movimientos] = await Promise.all([
      this.repository.findAll(),
      this.repository.findLineasQueCuentan(),
      this.repository.findMovimientosVigentes(),
    ]);
    return construirResumen(
      proveedores,
      lineas,
      movimientos.map((m) => ({
        proveedorId: m.proveedorId,
        direccion: m.direccion,
        monto: m.monto,
        anulado: m.anuladoAt !== null,
      })),
    );
  }

  async crearMovimiento(
    proveedorId: string,
    dto: CrearMovimientoDto,
    usuario?: Pick<Usuario, 'id'>,
  ): Promise<MovimientoPublico> {
    await this.findById(proveedorId);
    const hoy = hoyEnColombia();
    if (dto.fecha && dto.fecha > hoy) {
      throw new BadRequestException('La fecha del pago no puede ser futura');
    }
    const movimiento = await this.repository.createMovimiento({
      proveedorId,
      direccion: dto.direccion,
      monto: dto.monto,
      fecha: dto.fecha ?? hoy,
      metodo: dto.metodo,
      referencia: dto.referencia ?? null,
      notas: dto.notas ?? null,
      creadoPorId: usuario?.id ?? null,
      anuladoAt: null,
    });
    return toMovimientoPublico(movimiento);
  }

  /** Anula un pago (no se borra): deja de contar en el saldo. */
  async anularMovimiento(id: string): Promise<MovimientoPublico> {
    const movimiento = await this.repository.findMovimientoById(id);
    if (!movimiento) throw new NotFoundException(`Movimiento ${id} no existe`);
    if (movimiento.anuladoAt) {
      throw new ConflictException('El movimiento ya está anulado');
    }
    const at = new Date();
    await this.repository.anularMovimiento(id, at);
    return toMovimientoPublico({ ...movimiento, anuladoAt: at });
  }
}
