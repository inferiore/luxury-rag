import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ClientesService } from '../clientes/clientes.service';
import { ProductosService } from '../productos/productos.service';
import { horarioValido } from '../productos/horario';
import { ProveedoresService } from '../proveedores/proveedores.service';
import { buildCotizacionEmail } from './cotizacion-email.template';
import { CalendarioGenerado, generarCalendario } from './calendario/calendario';
import { calendarioParaEmail } from './calendario/calendario-email';
import { calcularTotales, hoyEnColombia, round2 } from './cotizacion-calculos';
import {
  CotizacionHeader,
  CotizacionHeaderConAutor,
  CotizacionItemData,
  CotizacionesRepository,
} from './cotizaciones.repository';
import { EnviarCotizacionDto, UpsertCotizacionDto } from './dto/cotizacion.dto';
import { Cotizacion } from './entities/cotizacion.entity';
import { ResendMailer } from '../mail/resend.mailer';
import type { Usuario } from '../usuarios/entities/usuario.entity';
import {
  CotizacionPdf,
  CotizacionPdfService,
} from './pdf/cotizacion-pdf.service';

/** Cotización del listado con el resumen de pagos (spec 14). */
export type CotizacionListada = Cotizacion & { pagado: number; saldo: number };

/** Agrega `elaboradoPorId` a la cabecera solo si se conoce el usuario. */
export function conAutor(
  header: CotizacionHeader,
  usuario?: Pick<Usuario, 'id'>,
): CotizacionHeaderConAutor {
  return usuario ? { ...header, elaboradoPorId: usuario.id } : header;
}

@Injectable()
export class CotizacionesService {
  constructor(
    private readonly repository: CotizacionesRepository,
    private readonly clientesService: ClientesService,
    private readonly productosService: ProductosService,
    private readonly mailer: ResendMailer,
    private readonly pdfService: CotizacionPdfService,
    private readonly proveedoresService: ProveedoresService,
  ) {}

  /** Últimas cotizaciones con lo pagado y el saldo (spec 14). */
  async findRecent(search?: string): Promise<CotizacionListada[]> {
    const cotizaciones = await this.repository.findRecent(search);
    const pagado = await this.repository.pagadoPorCotizacion(
      cotizaciones.map((c) => c.id),
    );
    return cotizaciones.map((c) => {
      const p = pagado.get(c.id) ?? 0;
      return Object.assign(c, { pagado: p, saldo: round2(c.total - p) });
    });
  }

  async findById(id: string): Promise<Cotizacion> {
    const cotizacion = await this.repository.findById(id);
    if (!cotizacion) throw new NotFoundException(`Cotización ${id} no existe`);
    return cotizacion;
  }

  /** Spec 18: quien crea o guarda queda como "elaborado por" (nombre y firma en el PDF). */
  async create(
    dto: UpsertCotizacionDto,
    usuario?: Pick<Usuario, 'id'>,
  ): Promise<Cotizacion> {
    const { header, items } = await this.prepare(dto);
    const id = await this.repository.createWithItems(
      conAutor(header, usuario),
      items,
    );
    return this.findById(id);
  }

  async update(
    id: string,
    dto: UpsertCotizacionDto,
    usuario?: Pick<Usuario, 'id'>,
  ): Promise<Cotizacion> {
    const existing = await this.findById(id);
    const { header, items } = await this.prepare(dto, existing.fechaEmision);
    await this.repository.replaceWithItems(
      id,
      conAutor(header, usuario),
      items,
    );
    return this.findById(id);
  }

  async enviar(id: string, dto: EnviarCotizacionDto): Promise<Cotizacion> {
    const cotizacion = await this.findById(id);
    const to = dto.to ?? cotizacion.cliente?.email ?? null;
    if (!to) {
      throw new BadRequestException(
        'El cliente no tiene email registrado: indica un destinatario',
      );
    }
    // Spec 16: recordatorios opcionales. Sin líneas con fecha no hay .ics y
    // el email sale igual.
    const calendario = dto.incluirCalendario
      ? calendarioParaEmail(cotizacion)
      : null;
    const email = buildCotizacionEmail(cotizacion, calendario?.seccion);
    // Si el PDF no se puede generar no se envía nada ni se marca como enviada.
    const pdf = await this.pdfService.obtener(cotizacion);
    await this.mailer.send({
      to,
      cc: dto.cc,
      ...email,
      attachments: [
        { filename: pdf.filename, content: pdf.content },
        ...(calendario ? [calendario.adjunto] : []),
      ],
    });
    await this.repository.markSent(id, to, new Date());
    return this.findById(id);
  }

  /**
   * Spec 16: .ics con un evento por línea con fecha. 400 si ninguna línea
   * tiene fecha de servicio.
   */
  async obtenerCalendario(id: string): Promise<CalendarioGenerado> {
    const calendario = generarCalendario(await this.findById(id));
    if (!calendario) {
      throw new BadRequestException(
        'La cotización no tiene líneas con fecha de servicio: no hay nada que agendar',
      );
    }
    return calendario;
  }

  /** PDF vigente de la cotización (desde disco o recién generado). */
  async obtenerPdf(id: string): Promise<CotizacionPdf> {
    return this.pdfService.obtener(await this.findById(id));
  }

  /**
   * Valida cliente y productos, copia nombre del producto en cada línea y
   * calcula totales. Los precios los define quien cotiza (pueden diferir del
   * precio público del producto).
   */
  private async prepare(
    dto: UpsertCotizacionDto,
    fechaEmisionActual?: string,
  ): Promise<{ header: CotizacionHeader; items: CotizacionItemData[] }> {
    await this.clientesService.findById(dto.clienteId);

    const productoIds = dto.items
      .map((i) => i.productoId)
      .filter((pid): pid is string => Boolean(pid));
    const productos = await this.productosService.findManyByIds(productoIds);

    const lineas = dto.items.map((item, index) => {
      const producto = item.productoId ? productos.get(item.productoId) : null;
      const nombre = item.nombre ?? producto?.nombre ?? null;
      if (!nombre) {
        throw new BadRequestException(
          `La línea ${index + 1} necesita un producto o un nombre`,
        );
      }
      // Spec 16: el horario se copia del producto si la línea no lo trae
      // (clientes anteriores); null explícito = la línea no tiene hora.
      const horaInicio =
        item.horaInicio !== undefined
          ? item.horaInicio
          : (producto?.horaInicio ?? null);
      const horaFin =
        item.horaFin !== undefined ? item.horaFin : (producto?.horaFin ?? null);
      if (!horarioValido(horaInicio, horaFin)) {
        throw new BadRequestException(
          `La línea ${index + 1}: la hora de fin debe ser posterior a la hora de inicio`,
        );
      }
      return {
        productoId: item.productoId ?? null,
        orden: index,
        nombre,
        descripcion: item.descripcion ?? null,
        fechaServicio: item.fechaServicio ?? null,
        horaInicio,
        horaFin,
        cantidad: item.cantidad,
        precioUnitario: item.precioUnitario,
        // Spec 19: operador y neto se copian del tour si la línea no los
        // trae; `null` explícito = sin operador / sin neto.
        proveedorId:
          item.proveedorId !== undefined
            ? item.proveedorId
            : (producto?.proveedorId ?? null),
        netoUnitario:
          item.netoUnitario !== undefined
            ? item.netoUnitario
            : (producto?.neto ?? null),
        cobroOperador: item.cobroOperador ?? null,
        cancelado: item.cancelado ?? false,
      };
    });
    await this.proveedoresService.assertExisten(
      lineas.map((l) => l.proveedorId),
    );

    const totales = calcularTotales(lineas, dto.descuento ?? 0);

    return {
      header: {
        clienteId: dto.clienteId,
        tipo: dto.tipo ?? 'cotizacion',
        moneda: 'COP',
        fechaEmision: dto.fechaEmision ?? fechaEmisionActual ?? hoyEnColombia(),
        subtotal: totales.subtotal,
        descuento: totales.descuento,
        total: totales.total,
        observaciones: dto.observaciones ?? null,
      },
      items: totales.items,
    };
  }
}
