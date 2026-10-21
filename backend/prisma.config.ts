import { defineConfig } from 'prisma/config';

// O Prisma CLI não lê o .env sozinho. Usamos o carregador nativo do Node em vez de
// adicionar o dotenv. Na CI não existe .env, e o `prisma generate` não precisa do banco.
try {
  process.loadEnvFile();
} catch {
  // sem .env: usa as variáveis do ambiente
}

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
  },
  datasource: {
    url: process.env.DATABASE_URL,
  },
});
