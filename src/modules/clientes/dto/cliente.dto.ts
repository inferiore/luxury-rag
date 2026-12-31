import { Transform } from 'class-transformer';
import {
  IsEmail,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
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

const upper = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim().toUpperCase() : value;

export class CreateClienteDto {
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  nombresApellidos: string;

  @Transform(trim)
  @IsString()
  @IsNotEmpty()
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
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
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
