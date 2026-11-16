import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';

// Limite de requisições por IP (ESCOPO §11). Sem ele, uma única pessoa
// autenticada derruba a API pedindo PDF de termo em sequência, e um atacante
// sem token tenta o healthcheck à vontade.
//
// O padrão é folgado de propósito: 300 por minuto é muito acima do que uma
// tela faz e bem abaixo do volume de um ataque. A suíte e2e dispara mais de
// 170 requisições do mesmo IP, então um limite apertado reprovaria os testes
// em vez de proteger alguém.
export const LIMITE_PADRAO = 300;
export const JANELA_PADRAO_MS = 60_000;

@Module({
  imports: [
    ThrottlerModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => [
        {
          ttl: config.get<number>('RATE_LIMIT_JANELA_MS', JANELA_PADRAO_MS),
          limit: config.get<number>('RATE_LIMIT_MAXIMO', LIMITE_PADRAO),
        },
      ],
    }),
  ],
  providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }],
})
export class SegurancaModule {}
