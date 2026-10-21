# Backend

API em NestJS 11 com Node.js 24 (TypeScript), PostgreSQL e Prisma 7. Estrutura, módulos e regras em [`docs/ESCOPO.md`](../docs/ESCOPO.md); padrões de código em [`CONTRIBUTING.md`](../CONTRIBUTING.md).

## Primeira execução

1. Instale o [PostgreSQL](https://www.postgresql.org/download/windows/) (16 ou mais novo) e anote a senha do usuário `postgres`.
2. Crie o banco da aplicação:

   ```bash
   psql -U postgres -c "CREATE DATABASE estoque_cin"
   ```

   No Windows, o `psql` fica em `C:\Program Files\PostgreSQL\<versão>\bin`. Também dá para criar o banco pelo pgAdmin.
3. Copie `.env.example` para `.env` e coloque a senha na `DATABASE_URL`.
4. Instale e rode:

   ```bash
   npm install          # também gera o cliente do Prisma (postinstall)
   npm run start:dev    # http://localhost:3000/api
   ```

## Comandos

```bash
npm run start:dev    # servidor com recarga ao salvar
npm run lint         # ESLint + Prettier (corrige o que for automático)
npm test             # testes unitários (não usam o banco)
npm run test:e2e     # testes de ponta a ponta (precisam do banco rodando)
npm run build        # compila para dist/

npx prisma generate                     # regenera o cliente após mudar o schema
npx prisma migrate dev --name <nome>    # cria e aplica uma migration
npx prisma studio                       # abre o banco no navegador
```

## Rotas

| Rota | Descrição |
| --- | --- |
| `GET /api/health` | healthcheck, sem login |
| `/api/docs` | documentação Swagger |

## Variáveis de ambiente

Copie `.env.example` para `.env` e ajuste os valores. Cada variável nova deve entrar no `.env.example` e ser documentada aqui.

| Variável | Padrão | Uso |
| --- | --- | --- |
| `PORT` | `3000` | porta da API |
| `DATABASE_URL` | — | conexão com o PostgreSQL, ex.: `postgresql://postgres:SENHA@localhost:5432/estoque_cin?schema=public` |

## Estrutura

```text
prisma/schema.prisma   modelos do banco
prisma.config.ts       configuração do Prisma CLI (lê o .env)
src/prisma/            PrismaService, injetável em qualquer módulo
src/modules/<modulo>/  um módulo por domínio
src/generated/         cliente gerado pelo Prisma (fora do git)
```
