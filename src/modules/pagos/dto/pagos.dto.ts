import { Transform } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsEmail,
  IsIn,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import {
  METODOS_PAGO_MANUAL,
  type MetodoPagoManual,
} from '../entities/cotizacion-pago.entity';

const emptyToUndefined = ({ value }: { value: unknown }) =>
  typeof value === 'string' && !value.trim().length ? undefined : value;

export class CrearEnlaceDto {
  /** COP enteros (Bold no acepta decimales); por defecto en la UI, el saldo. */
  @IsNumber({ maxDecimalPlaces: 0 }, { message: 'monto debe ser un entero' })
  @Min(1)
  monto: number;

  /** Bold acepta 2 a 100 caracteres; por defecto "Cotización N.º 007 — cliente". */
  @Transform(emptyToUndefined)
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  descripcion?: string;
}

export class RegistrarPagoManualDto {
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  monto: number;

  @IsIn(METODOS_PAGO_MANUAL)
  metodo: MetodoPagoManual;

  @Transform(emptyToUndefined)
  @IsOptional()
  @IsString()
  @MaxLength(200)
  referencia?: string;

  @Transform(emptyToUndefined)
  @IsOptional()
  @IsString()
  @MaxLength(300)
  descripcion?: string;

  /** Fecha del pago (YYYY-MM-DD, no futura); por defecto hoy en Colombia. */
  @Transform(emptyToUndefined)
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'fecha debe tener formato YYYY-MM-DD',
  })
  fecha?: string;
}

export class EnviarReciboDto {
  /** Por defecto el email del cliente. */
  @IsOptional()
  @IsEmail()
  to?: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(5)
  @IsEmail({}, { each: true })
  cc?: string[];

  /**
   * Spec 16: adjunta el .ics del itinerario y botones de Google Calendar. El
   * frontend lo marca por defecto (es después del pago); si no se envía, no
   * se incluye.
   */
  @IsOptional()
  @IsBoolean()
  incluirCalendario?: boolean;
}
