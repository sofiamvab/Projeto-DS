import { INestApplication, ValidationPipe } from '@nestjs/common';
import { HttpAdapterHost } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import helmet from 'helmet';
import { PrismaErrosFilter } from './prisma/prisma-erros.filter';

// Separado do main.ts para que os testes e2e sobam a API com a mesma configuração.
export function configurarApp(app: INestApplication): void {
  // Atenção ao escopo: esta API entrega dados, PDFs e a página do Swagger — as
  // telas em React são servidas por outro endereço e precisam do CSP delas.
  // O helmet aqui não protege o front.
  app.use(
    helmet({
      // O Swagger UI usa script e estilo inline; sem estas duas exceções a
      // página carrega em branco. Como a API não serve HTML próprio, o risco
      // fica restrito à própria página de documentação.
      contentSecurityPolicy: {
        directives: {
          defaultSrc: [`'self'`],
          scriptSrc: [`'self'`, `'unsafe-inline'`],
          styleSrc: [`'self'`, `'unsafe-inline'`],
          imgSrc: [`'self'`, 'data:'],
          objectSrc: [`'none'`],
          frameAncestors: [`'none'`],
        },
      },
      // Os PDFs e os termos assinados são baixados pelo front, que roda em
      // outro endereço em desenvolvimento.
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    }),
  );

  app.setGlobalPrefix('api');

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true, // descarta campos que não estão no DTO
      forbidNonWhitelisted: true, // e recusa a requisição se vierem campos extras
      transform: true, // converte o corpo para a classe do DTO
    }),
  );

  app.useGlobalFilters(
    new PrismaErrosFilter(app.get(HttpAdapterHost).httpAdapter),
  );

  // O Swagger descreve todas as rotas, parâmetros e respostas da API, e as
  // rotas dele ficam fora dos guards do Nest. Em produção não é publicado.
  if (process.env.NODE_ENV !== 'production') {
    const config = new DocumentBuilder()
      .setTitle('Estoque CIn')
      .setDescription('API de estoque, patrimônio e empréstimos da GERINFRA')
      .setVersion('0.1.0')
      // Botão "Authorize" no Swagger: cole o access token do Keycloak.
      .addBearerAuth()
      .addSecurityRequirements('bearer')
      .build();
    const documento = SwaggerModule.createDocument(app, config);
    SwaggerModule.setup('api/docs', app, documento);
  }
}
