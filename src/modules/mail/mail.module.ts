import { Module } from '@nestjs/common';
import { ResendMailer } from './resend.mailer';

/** Envío de emails vía Resend (cotizaciones, spec 12; recuperación de contraseña, spec 13). */
@Module({
  providers: [ResendMailer],
  exports: [ResendMailer],
})
export class MailModule {}
