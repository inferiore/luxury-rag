import { Transform, Type } from 'class-transformer';
import {
  IsEmail,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import {
  TIPOS_IDENTIFICACION,
  type TipoIdentificacion,
} from '../entities/cliente.entity';

const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;
const emptyToNull = ({ value }: { value: unknown }) => {
  if (typeof value !== 'string') return value;
  const trimmed = value.trim();
  return trimmed.length ? trimmed : null;
};

/**
 * Teléfono internacional: indicativo de país + número, ej. "+57 3001234567"
 * (el frontend fija el indicativo con el selector de país).
 */
export const TELEFONO_REGEX = /^\+\d{1,4} \d{4,15}$/;
export const TELEFONO_MESSAGE =
  'El teléfono debe incluir el indicativo del país, ej. +57 3001234567';

/** "+57 300 123-4567" → "+57 3001234567": un espacio tras el indicativo, sin otros separadores. */
export function normalizePhoneValue(value: string): string {
  const match = /^\s*\+(\d{1,4})[\s-]*(.*)$/.exec(value);
  if (!match) return value.trim();
  return `+${match[1]} ${match[2].replace(/[\s\-().]/g, '')}`;
}

const normalizePhone = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? normalizePhoneValue(value) : value;

const upper = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim().toUpperCase() : value;

export class CreateClienteDto {
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  nombresApellidos: string;

  @Transform(normalizePhone)
  @IsString()
  @Matches(TELEFONO_REGEX, { message: TELEFONO_MESSAGE })
  @MaxLength(30)
  telefono: string;

  @Transform(emptyToNull)
  @IsOptional()
  @IsEmail({}, { message: 'email no es válido' })
  @MaxLength(200)
  email?: string | null;

  @Transform(emptyToNull)
  @IsOptional()
  @IsString()
  @MaxLength(120)
  ciudad?: string | null;

  @Transform(upper)
  @IsIn(TIPOS_IDENTIFICACION, {
    message: `tipoIdentificacion debe ser uno de: ${TIPOS_IDENTIFICACION.join(', ')}`,
  })
  tipoIdentificacion: TipoIdentificacion;

  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(30)
  numeroIdentificacion: string;
}

/** Todos los campos opcionales; los presentes se validan igual que al crear. */
export class UpdateClienteDto {
  @IsOptional()
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  nombresApellidos?: string;

  @IsOptional()
  @Transform(normalizePhone)
  @IsString()
  @Matches(TELEFONO_REGEX, { message: TELEFONO_MESSAGE })
  @MaxLength(30)
  telefono?: string;

  @Transform(emptyToNull)
  @IsOptional()
  @IsEmail({}, { message: 'email no es válido' })
  @MaxLength(200)
  email?: string | null;

  @Transform(emptyToNull)
  @IsOptional()
  @IsString()
  @MaxLength(120)
  ciudad?: string | null;

  @IsOptional()
  @Transform(upper)
  @IsIn(TIPOS_IDENTIFICACION, {
    message: `tipoIdentificacion debe ser uno de: ${TIPOS_IDENTIFICACION.join(', ')}`,
  })
  tipoIdentificacion?: TipoIdentificacion;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(30)
  numeroIdentificacion?: string;
}

export class ListClientesQueryDto {
  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  ciudad?: string;

  @IsOptional()
  @Transform(upper)
  @IsIn(TIPOS_IDENTIFICACION)
  tipoIdentificacion?: TipoIdentificacion;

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
