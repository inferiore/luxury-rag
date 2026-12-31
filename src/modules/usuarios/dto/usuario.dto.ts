import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsEmail,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
  ValidateIf,
} from 'class-validator';
import { MIN_PASSWORD_LENGTH } from '../crypto.util';
import { ROLES, type Rol } from '../entities/usuario.entity';

const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;
const lower = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim().toLowerCase() : value;

export const PASSWORD_MESSAGE = `La contraseña debe tener al menos ${MIN_PASSWORD_LENGTH} caracteres`;

export class PasswordDto {
  @IsString()
  @MinLength(MIN_PASSWORD_LENGTH, { message: PASSWORD_MESSAGE })
  @MaxLength(200)
  password: string;
}

export class CreateUsuarioDto extends PasswordDto {
  @Transform(lower)
  @IsEmail({}, { message: 'email no es válido' })
  @MaxLength(200)
  email: string;

  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  nombre: string;

  @IsIn(ROLES, { message: `rol debe ser uno de: ${ROLES.join(', ')}` })
  rol: Rol;
}

export class UpdateUsuarioDto {
  @IsOptional()
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  nombre?: string;

  @IsOptional()
  @IsIn(ROLES, { message: `rol debe ser uno de: ${ROLES.join(', ')}` })
  rol?: Rol;

  @IsOptional()
  @IsBoolean()
  activo?: boolean;
}

/**
 * Spec 18: `PUT /usuarios/me/firma`. `imagen` es un data URL PNG/JPG
 * (≤ 200 KB decodificada, se valida en el servicio); `null` quita la firma.
 */
export class FirmaDto {
  @ValidateIf((o: FirmaDto) => o.imagen !== null)
  @IsString()
  @MaxLength(300_000)
  imagen: string | null;
}
