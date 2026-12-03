import type { Express } from 'express';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { configurarApp } from './app.setup';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  configurarApp(app);
  // Atrás do proxy do Render, sem isto todas as requisições chegam com o IP
  // do proxy, e o limite de requisições por IP valeria para todos juntos.
  const servidorHttp = app.getHttpAdapter().getInstance() as Express;
  servidorHttp.set('trust proxy', 1);

  const porta = app.get(ConfigService).get<number>('PORT', 3000);
  await app.listen(
    porta,
    app.get(ConfigService).get<string>('HOST', '127.0.0.1'),
  );
}
void bootstrap();
