import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsEmail,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import {
  normalizePhoneValue,
  TELEFONO_MESSAGE,
  TELEFONO_REGEX,
} from '../../clientes/dto/cliente.dto';
import {
  DIRECCIONES_MOVIMIENTO,
  METODOS_MOVIMIENTO,
  type DireccionMovimiento,
  type MetodoMovimiento,
} from '../entities/proveedor-movimiento.entity';

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const ISO_DATE_MESSAGE = 'debe tener formato YYYY-MM-DD';
/** Tope de decimal(14,2), igual que los montos de productos. */
export const MONTO_MAX = 999_999_999_999;

const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;
const emptyToNull = ({ value }: { value: unknown }) => {
  if (typeof value !== 'string') return value;
  const trimmed = value.trim();
  return trimmed.length ? trimmed : null;
};
/** Teléfono opcional: vacío o solo el indicativo ("+57 ") = sin teléfono. */
const telefonoOpcional = ({ value }: { value: unknown }) => {
  if (typeof value !== 'string') return value;
  const normalizado = normalizePhoneValue(value);
  return /^\+?\d{0,4}\s*$/.test(normalizado) ? null : normalizado;
};
const toBoolean = ({ value }: { value: unknown }) =>
  value === 'true' ? true : value === 'false' ? false : value;

/** Campos comunes de POST y PATCH (todos opcionales salvo el nombre al crear). */
class ProveedorCamposDto {
  @Transform(emptyToNull)
  @IsOptional()
  @IsString()
  @MaxLength(30)
  nit?: string | null;

  @Transform(emptyToNull)
  @IsOptional()
  @IsString()
  @MaxLength(200)
  contactoNombre?: string | null;

  @Transform(telefonoOpcional)
  @IsOptional()
  @IsString()
  @Matches(TELEFONO_REGEX, { message: TELEFONO_MESSAGE })
  @MaxLength(30)
  telefono?: string | null;

  @Transform(emptyToNull)
  @IsOptional()
  @IsEmail({}, { message: 'email no es válido' })
  @MaxLength(200)
  email?: string | null;

  @Transform(emptyToNull)
  @IsOptional()
  @IsString()
  @MaxLength(120)
  banco?: string | null;

  @Transform(emptyToNull)
  @IsOptional()
  @IsString()
  @MaxLength(30)
  tipoCuenta?: string | null;

  @Transform(emptyToNull)
  @IsOptional()
  @IsString()
  @MaxLength(40)
  numeroCuenta?: string | null;

  @Transform(emptyToNull)
  @IsOptional()
  @IsString()
  @MaxLength(200)
  titularCuenta?: string | null;

  @Transform(emptyToNull)
  @IsOptional()
  @IsString()
  @MaxLength(4000)
  notas?: string | null;

  @IsOptional()
  @IsBoolean()
  activo?: boolean;
}

/** POST /proveedores (admin). */
export class CreateProveedorDto extends ProveedorCamposDto {
  @Transform(trim)
  @IsString()
  @IsNotEmpty({ message: 'El nombre es obligatorio' })
  @MaxLength(200)
  nombre: string;
}

/** PATCH /proveedores/:id (admin): todos opcionales. Desactivar = `{ activo: false }`. */
export class UpdateProveedorDto extends ProveedorCamposDto {
  @IsOptional()
  @Transform(trim)
  @IsString()
  @IsNotEmpty({ message: 'El nombre es obligatorio' })
  @MaxLength(200)
  nombre?: string;
}

/** GET /proveedores?search=&activo=&page=&limit= */
export class ListProveedoresQueryDto {
  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;

  /** 'true' / 'false'; ausente = todos. */
  @IsOptional()
  @Transform(toBoolean)
  @IsBoolean()
  activo?: boolean;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page: number = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit: number = 20;
}

/** GET /proveedores/:id/estado-cuenta?desde=&hasta= */
export class EstadoCuentaQueryDto {
  @Transform(emptyToNull)
  @IsOptional()
  @Matches(ISO_DATE, { message: `desde ${ISO_DATE_MESSAGE}` })
  desde?: string | null;

  @Transform(emptyToNull)
  @IsOptional()
  @Matches(ISO_DATE, { message: `hasta ${ISO_DATE_MESSAGE}` })
  hasta?: string | null;
}

/** POST /proveedores/:id/movimientos (admin): un pago en cualquier sentido. */
export class CrearMovimientoDto {
  @IsIn(DIRECCIONES_MOVIMIENTO, {
    message: `direccion debe ser una de: ${DIRECCIONES_MOVIMIENTO.join(', ')}`,
  })
  direccion: DireccionMovimiento;

  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01, { message: 'El monto debe ser mayor que 0' })
  @Max(MONTO_MAX)
  monto: number;

  /** Por defecto hoy en Colombia; no puede ser futura. */
  @Transform(emptyToNull)
  @IsOptional()
  @Matches(ISO_DATE, { message: `fecha ${ISO_DATE_MESSAGE}` })
  fecha?: string | null;

  @IsIn(METODOS_MOVIMIENTO, {
    message: `metodo debe ser uno de: ${METODOS_MOVIMIENTO.join(', ')}`,
  })
  metodo: MetodoMovimiento;

  @Transform(emptyToNull)
  @IsOptional()
  @IsString()
  @MaxLength(200)
  referencia?: string | null;

  @Transform(emptyToNull)
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notas?: string | null;
}
