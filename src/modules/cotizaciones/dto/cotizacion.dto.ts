import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsEmail,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { HORA_MESSAGE, HORA_REGEX } from '../../productos/horario';
import {
  TIPOS_COTIZACION,
  type TipoCotizacion,
} from '../entities/cotizacion.entity';

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const ISO_DATE_MESSAGE = 'debe tener formato YYYY-MM-DD';
const emptyToNull = ({ value }: { value: unknown }) =>
  typeof value === 'string' && !value.trim().length ? null : value;

export class CotizacionItemDto {
  @IsOptional()
  @IsUUID()
  productoId?: string | null;

  /** Obligatorio si no hay productoId; si lo hay, por defecto el nombre del producto. */
  @Transform(emptyToNull)
  @IsOptional()
  @IsString()
  @MaxLength(200)
  nombre?: string | null;

  @Transform(emptyToNull)
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  descripcion?: string | null;

  @Transform(emptyToNull)
  @IsOptional()
  @Matches(ISO_DATE, { message: `fechaServicio ${ISO_DATE_MESSAGE}` })
  fechaServicio?: string | null;

  /**
   * Horario de la línea (spec 16). Si no se envía (undefined) se copia del
   * producto; `null` o `""` = sin hora.
   */
  @Transform(emptyToNull)
  @IsOptional()
  @Matches(HORA_REGEX, { message: `horaInicio ${HORA_MESSAGE}` })
  horaInicio?: string | null;

  @Transform(emptyToNull)
  @IsOptional()
  @Matches(HORA_REGEX, { message: `horaFin ${HORA_MESSAGE}` })
  horaFin?: string | null;

  @IsInt()
  @Min(1)
  @Max(1000)
  cantidad: number;

  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  precioUnitario: number;
}

export class UpsertCotizacionDto {
  @IsUUID()
  clienteId: string;

  @IsOptional()
  @IsIn(TIPOS_COTIZACION)
  tipo?: TipoCotizacion;

  @IsOptional()
  @Matches(ISO_DATE, { message: `fechaEmision ${ISO_DATE_MESSAGE}` })
  fechaEmision?: string;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  descuento?: number;

  @Transform(emptyToNull)
  @IsOptional()
  @IsString()
  @MaxLength(4000)
  observaciones?: string | null;

  @IsArray()
  @ArrayMinSize(1, { message: 'La cotización debe tener al menos un producto' })
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => CotizacionItemDto)
  items: CotizacionItemDto[];
}

export class EnviarCotizacionDto {
  /** Por defecto el email del cliente. */
  @IsOptional()
  @IsEmail()
  to?: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(5)
  @IsEmail({}, { each: true })
  cc?: string[];

  /** Spec 16: adjunta el .ics del itinerario y botones de Google Calendar. */
  @IsOptional()
  @IsBoolean()
  incluirCalendario?: boolean;
}
