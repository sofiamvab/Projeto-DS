import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/client';

@Injectable()
export class PrismaService
  extends PrismaClient
  implements OnModuleInit, OnModuleDestroy
{
  constructor(config: ConfigService) {
    // No Prisma 7 a conexão é feita por um driver adapter (aqui, o `pg`).
    // Schema das tabelas da API. No Render é "estoque" (o Keycloak usa "public"
    // no mesmo banco). Localmente o padrão é "public".
    const adapter = new PrismaPg(
      { connectionString: config.getOrThrow<string>('DATABASE_URL') },
      { schema: config.get<string>('DATABASE_SCHEMA', 'public') },
    );
    super({ adapter });
  }

  async onModuleInit() {
    await this.$connect();
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }
}
