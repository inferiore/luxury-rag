import { IsOptional, IsString, MaxLength } from 'class-validator';

/** `?search=` de los listados con búsqueda (spec 12). */
export class SearchQueryDto {
  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;
}
