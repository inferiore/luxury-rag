import './instrumentation';

import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module';

async function bootstrap() {
  // rawBody: el webhook de Bold (spec 17) verifica la firma sobre el cuerpo
  // crudo (`req.rawBody`); el JSON parseado sigue disponible en `req.body`.
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    rawBody: true,
  });
  // Spec 18: la firma del usuario llega como data URL (≤ 200 KB de imagen,
  // ~270 KB en base64); el límite por defecto de Express es 100 KB. Conserva
  // `rawBody` (lo aplica Nest al registrar el parser).
  app.useBodyParser('json', { limit: '512kb' });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
    }),
  );

  const corsOrigins = (process.env.CORS_ORIGINS ?? 'http://localhost:5173')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  app.enableCors({
    origin: corsOrigins,
    // Spec 13: la sesión viaja en cookie; en dev (Vite :5173 → API :3000)
    // el navegador solo la envía si CORS permite credenciales.
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  });

  await app.listen(process.env.PORT ?? 3000);
}
void bootstrap();
