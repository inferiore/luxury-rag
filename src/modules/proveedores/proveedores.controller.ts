import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import type { Paginated } from '../clientes/clientes.service';
import type { Usuario } from '../usuarios/entities/usuario.entity';
import {
  CreateProveedorDto,
  CrearMovimientoDto,
  EstadoCuentaQueryDto,
  ListProveedoresQueryDto,
  UpdateProveedorDto,
} from './dto/proveedor.dto';
import { Proveedor } from './entities/proveedor.entity';
import type { EstadoCuenta, ResumenProveedores } from './estado-cuenta';
import { MovimientoPublico, ProveedoresService } from './proveedores.service';

/**
 * Proveedores / operadores logísticos (spec 19). Leer el listado y un
 * proveedor: cualquier usuario con sesión (el asesor elige el operador de
 * cada línea). Crear, editar, movimientos, estado de cuenta y resumen: solo
 * admin.
 */
@Controller('proveedores')
export class ProveedoresController {
  constructor(private readonly proveedoresService: ProveedoresService) {}

  @Get()
  list(@Query() query: ListProveedoresQueryDto): Promise<Paginated<Proveedor>> {
    return this.proveedoresService.list(query);
  }

  // Las rutas fijas van antes de ':id' para no tomarse como un id.
  @Get('resumen')
  @Roles('admin')
  resumen(): Promise<ResumenProveedores> {
    return this.proveedoresService.resumen();
  }

  @Post('movimientos/:id/anular')
  @HttpCode(HttpStatus.OK)
  @Roles('admin')
  anularMovimiento(
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<MovimientoPublico> {
    return this.proveedoresService.anularMovimiento(id);
  }

  @Get(':id')
  findOne(@Param('id', ParseUUIDPipe) id: string): Promise<Proveedor> {
    return this.proveedoresService.findById(id);
  }

  @Get(':id/estado-cuenta')
  @Roles('admin')
  estadoCuenta(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: EstadoCuentaQueryDto,
  ): Promise<EstadoCuenta & { proveedor: Proveedor }> {
    return this.proveedoresService.estadoCuenta(id, query);
  }

  @Post()
  @Roles('admin')
  create(@Body() dto: CreateProveedorDto): Promise<Proveedor> {
    return this.proveedoresService.create(dto);
  }

  @Patch(':id')
  @Roles('admin')
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateProveedorDto,
  ): Promise<Proveedor> {
    return this.proveedoresService.update(id, dto);
  }

  @Post(':id/movimientos')
  @Roles('admin')
  crearMovimiento(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CrearMovimientoDto,
    @CurrentUser() usuario?: Usuario,
  ): Promise<MovimientoPublico> {
    return this.proveedoresService.crearMovimiento(id, dto, usuario);
  }
}
