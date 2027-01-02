import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
  IsUrl,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { SearchQueryDto } from '../../../common/dto/search-query.dto';
import { HORA_MESSAGE, HORA_REGEX } from '../horario';

export class SearchProductosQueryDto extends SearchQueryDto {
  @IsOptional()
  @IsString()
  @MaxLength(80)
  destino?: string;
}

const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;
const emptyToNull = ({ value }: { value: unknown }) => {
  if (typeof value !== 'string') return value;
  const trimmed = value.trim();
  return trimmed.length ? trimmed : null;
};
const trimItems = ({ value }: { value: unknown }) =>
  Array.isArray(value)
    ? (value as unknown[]).map((v) => (typeof v === 'string' ? v.trim() : v))
    : value;
const upper = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim().toUpperCase() : value;

/** Tope de los montos: decimal(14,2) admite 12 dígitos enteros. */
export const MONTO_MAX = 999_999_999_999;
const MONEDA_REGEX = /^[A-Z]{3}$/;
const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const LISTA_MAX_ITEMS = 50;
const ITEM_MAX_LENGTH = 500;

/** Lista bilingüe (destacados, incluye, no incluye). */
export class ListaBilingueDto {
  @Transform(trimItems)
  @IsArray()
  @ArrayMaxSize(LISTA_MAX_ITEMS)
  @IsString({ each: true })
  @IsNotEmpty({ each: true })
  @MaxLength(ITEM_MAX_LENGTH, { each: true })
  es: string[];

  @Transform(trimItems)
  @IsArray()
  @ArrayMaxSize(LISTA_MAX_ITEMS)
  @IsString({ each: true })
  @IsNotEmpty({ each: true })
  @MaxLength(ITEM_MAX_LENGTH, { each: true })
  en: string[];
}

export class TextoBilingueDto {
  @Transform(trim)
  @IsString()
  @MaxLength(1000)
  es: string;

  @Transform(trim)
  @IsString()
  @MaxLength(1000)
  en: string;
}

export class PriceOptionDto {
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(MONTO_MAX)
  price_cop: number;

  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  label_es: string;

  @Transform(trim)
  @IsString()
  @MaxLength(200)
  label_en: string;
}

/**
 * Metadata de catálogo editable (spec 15). Solo viajan las claves enviadas;
 * el servicio las fusiona con la metadata guardada, así que claves que este
 * DTO no conoce (p. ej. `catalog_id`) se conservan.
 */
export class ProductoMetadataDto {
  @IsOptional()
  @ValidateNested()
  @Type(() => ListaBilingueDto)
  highlights?: ListaBilingueDto;

  @IsOptional()
  @ValidateNested()
  @Type(() => ListaBilingueDto)
  includes?: ListaBilingueDto;

  @IsOptional()
  @ValidateNested()
  @Type(() => ListaBilingueDto)
  not_includes?: ListaBilingueDto;

  @IsOptional()
  @Transform(trimItems)
  @IsArray()
  @ArrayMaxSize(30)
  @IsUrl(
    { protocols: ['https'], require_protocol: true },
    { each: true, message: 'Cada imagen debe ser una URL https' },
  )
  @MaxLength(500, { each: true })
  images?: string[];

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @ValidateNested({ each: true })
  @Type(() => PriceOptionDto)
  price_options?: PriceOptionDto[];

  @IsOptional()
  @ValidateNested()
  @Type(() => TextoBilingueDto)
  upsell?: TextoBilingueDto;

  @Transform(trim)
  @IsOptional()
  @IsString()
  @MaxLength(40)
  price_unit?: string;

  @Transform(emptyToNull)
  @IsOptional()
  @IsString()
  @MaxLength(5000)
  description_en?: string | null;

  @Transform(emptyToNull)
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  embarkation_en?: string | null;
}

/** POST /productos (admin). */
export class CreateProductoDto {
  /** Opcional: si no viene se genera del nombre. */
  @Transform(trim)
  @IsOptional()
  @IsString()
  @MaxLength(80)
  @Matches(SLUG_REGEX, {
    message: 'slug solo admite minúsculas, números y guiones (ej. pao-pao)',
  })
  slug?: string;

  @Transform(trim)
  @IsString()
  @IsNotEmpty({ message: 'El nombre es obligatorio' })
  @MaxLength(200)
  nombre: string;

  @Transform(trim)
  @IsString()
  @IsNotEmpty({ message: 'El destino es obligatorio' })
  @MaxLength(80)
  destino: string;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(MONTO_MAX)
  neto?: number | null;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(MONTO_MAX)
  costoMuelle?: number | null;

  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(MONTO_MAX)
  precioPublico: number;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(MONTO_MAX)
  precioDolar?: number | null;

  @Transform(upper)
  @IsOptional()
  @Matches(MONEDA_REGEX, { message: 'moneda debe tener 3 letras (ej. COP)' })
  moneda?: string;

  @Transform(emptyToNull)
  @IsOptional()
  @IsString()
  @MaxLength(5000)
  descripcion?: string | null;

  @Transform(emptyToNull)
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  lugarEmbarque?: string | null;

  @Transform(emptyToNull)
  @IsOptional()
  @Matches(HORA_REGEX, { message: `horaInicio ${HORA_MESSAGE}` })
  horaInicio?: string | null;

  @Transform(emptyToNull)
  @IsOptional()
  @Matches(HORA_REGEX, { message: `horaFin ${HORA_MESSAGE}` })
  horaFin?: string | null;

  /** Spec 19: operador fijo del tour; `null` o `""` = sin operador. */
  @Transform(emptyToNull)
  @IsOptional()
  @IsUUID('all', { message: 'proveedorId debe ser un UUID' })
  proveedorId?: string | null;

  @IsOptional()
  @IsBoolean()
  activo?: boolean;

  @IsOptional()
  @IsObject()
  @ValidateNested()
  @Type(() => ProductoMetadataDto)
  metadata?: ProductoMetadataDto;
}

/**
 * PATCH /productos/:id (admin): todos los campos opcionales; los presentes se
 * validan igual que al crear. El slug no se edita (lo usa el catálogo web).
 */
export class UpdateProductoDto {
  @IsOptional()
  @Transform(trim)
  @IsString()
  @IsNotEmpty({ message: 'El nombre es obligatorio' })
  @MaxLength(200)
  nombre?: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @IsNotEmpty({ message: 'El destino es obligatorio' })
  @MaxLength(80)
  destino?: string;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(MONTO_MAX)
  neto?: number | null;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(MONTO_MAX)
  costoMuelle?: number | null;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(MONTO_MAX)
  precioPublico?: number;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(MONTO_MAX)
  precioDolar?: number | null;

  @IsOptional()
  @Transform(upper)
  @Matches(MONEDA_REGEX, { message: 'moneda debe tener 3 letras (ej. COP)' })
  moneda?: string;

  @Transform(emptyToNull)
  @IsOptional()
  @IsString()
  @MaxLength(5000)
  descripcion?: string | null;

  @Transform(emptyToNull)
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  lugarEmbarque?: string | null;

  @Transform(emptyToNull)
  @IsOptional()
  @Matches(HORA_REGEX, { message: `horaInicio ${HORA_MESSAGE}` })
  horaInicio?: string | null;

  @Transform(emptyToNull)
  @IsOptional()
  @Matches(HORA_REGEX, { message: `horaFin ${HORA_MESSAGE}` })
  horaFin?: string | null;

  /** Spec 19: operador fijo del tour; `null` o `""` = sin operador. */
  @Transform(emptyToNull)
  @IsOptional()
  @IsUUID('all', { message: 'proveedorId debe ser un UUID' })
  proveedorId?: string | null;

  @IsOptional()
  @IsBoolean()
  activo?: boolean;

  @IsOptional()
  @IsObject()
  @ValidateNested()
  @Type(() => ProductoMetadataDto)
  metadata?: ProductoMetadataDto;
}

const toBoolean = ({ value }: { value: unknown }) => {
  if (value === 'true' || value === true) return true;
  if (value === 'false' || value === false) return false;
  if (value === '' || value === undefined || value === null) return undefined;
  return value;
};

/** GET /productos/admin/listado — incluye inactivos. */
export class ListProductosQueryDto {
  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  destino?: string;

  /** `true` activos, `false` inactivos, ausente todos. */
  @Transform(toBoolean)
  @IsOptional()
  @IsIn([true, false], { message: 'activo debe ser true o false' })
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
