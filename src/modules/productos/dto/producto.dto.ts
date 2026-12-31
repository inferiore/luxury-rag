import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsNumber,
  IsOptional,
  IsString,
  MaxLength,
  Min,
} from 'class-validator';
import { SearchQueryDto } from '../../../common/dto/search-query.dto';

export class SearchProductosQueryDto extends SearchQueryDto {
  @IsOptional()
  @IsString()
  @MaxLength(80)
  destino?: string;
}

const emptyToNull = ({ value }: { value: unknown }) =>
  typeof value === 'string' && !value.trim().length ? null : value;

/**
 * Campos editables del producto: sobre todo los del Excel que el catálogo
 * JSON no trae (neto, costo del muelle, precio en dólares).
 */
export class UpdateProductoDto {
  @IsOptional()
  @IsString()
  @MaxLength(200)
  nombre?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  destino?: string;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  neto?: number | null;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  costoMuelle?: number | null;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  precioPublico?: number;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  precioDolar?: number | null;

  @Transform(emptyToNull)
  @IsOptional()
  @IsString()
  descripcion?: string | null;

  @Transform(emptyToNull)
  @IsOptional()
  @IsString()
  lugarEmbarque?: string | null;

  @IsOptional()
  @IsBoolean()
  activo?: boolean;
}
