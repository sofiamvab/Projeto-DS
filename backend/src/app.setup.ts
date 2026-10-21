import { INestApplication, ValidationPipe } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

// Separado do main.ts para que os testes e2e sobam a API com a mesma configuração.
export function configurarApp(app: INestApplication): void {
  app.setGlobalPrefix('api');

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true, // descarta campos que não estão no DTO
      forbidNonWhitelisted: true, // e recusa a requisição se vierem campos extras
      transform: true, // converte o corpo para a classe do DTO
    }),
  );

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
