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
   Para o login de verdade, suba o Keycloak local ([`docs/keycloak/README.md`](../docs/keycloak/README.md)). Sem ele, coloque `AUTH_DEV_USUARIO=admin` (ver [Login](#login)).
4. Instale, crie as tabelas e rode:

   ```bash
   npm install              # também gera o cliente do Prisma (postinstall)
   npx prisma migrate dev   # cria/atualiza as tabelas no seu banco
   npm run start:dev        # http://localhost:3000/api
   ```

Depois de um `git pull` que traga mudanças em `prisma/`, rode `npx prisma migrate dev` de novo. Ele aplica as migrations novas e regenera o cliente. Sem isso, o TypeScript e o lint não reconhecem os modelos novos.

## Login

Toda rota exige um token do Keycloak no cabeçalho `Authorization: Bearer <token>`, exceto `GET /api/health`. O backend:

1. confere a assinatura (chaves públicas do realm), a validade, o emissor e o client (`azp`);
2. cria ou atualiza o `Usuario` no banco a partir do token (`sub`, nome, e-mail, username);
3. lê os papéis globais `admin` e `gestor_consulta` (realm roles).

Nos controllers, use `@UsuarioAtual()` para receber o usuário logado, `@Publico()` para liberar uma rota sem login e `@SomenteAdmin()` para restringir ao papel `admin`.

Erros conhecidos do banco viram respostas claras automaticamente: registro duplicado → 409, registro inexistente → 404, relacionamento inválido → 400.

**Usuário fixo de desenvolvimento:** com `AUTH_DEV_USUARIO=admin`, `gestor` ou `consulta` no `.env`, o token é ignorado e toda requisição entra como esse usuário. Serve para desenvolver sem o Keycloak. A API se recusa a subir se a variável estiver ligada com `NODE_ENV=production`.

## Comandos

```bash
npm run start:dev    # servidor com recarga ao salvar
npm run lint         # ESLint + Prettier (corrige o que for automático)
npm test             # testes unitários (não usam o banco nem o Keycloak)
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
| `GET /api/auth/eu` | usuário logado e seus papéis |
| `GET /api/estoques`, `GET /api/estoques/:id` | lista e consulta estoques permitidos pelos grupos; admin vê todos |
| `POST /api/estoques`, `PATCH /api/estoques/:id`, `DELETE /api/estoques/:id` | cria, altera/desativa e exclui estoques (só admin) |
| `GET /api/usuarios`, `PATCH /api/usuarios/:id` | lista usuários (após o 1º login) e ativa/desativa (só admin) |
| `GET/POST /api/grupos`, `GET/PATCH/DELETE /api/grupos/:id` | grupos (só admin) |
| `PUT/DELETE /api/grupos/:id/membros/:usuarioId` | adiciona/remove membro (só admin) |
| `PUT/DELETE /api/grupos/:id/permissoes/:estoqueId` | define (`GERENCIAR`/`CONSULTAR`) ou remove a permissão do grupo no estoque (só admin) |
| `/api/docs` | documentação Swagger (botão **Authorize** para colar o token) |

### Estoques (Frente 2)

Para criar um estoque, envie `nome` e, opcionalmente, `descricao` e
`localizacao` para `POST /api/estoques`. Ele é criado ativo. O `PATCH` aceita
esses campos e `ativo`; para desativar sem perder o histórico, envie
`{ "ativo": false }`. `descricao` e `localizacao` aceitam `null` para limpar
o valor. Nomes vazios e campos desconhecidos são recusados (400); nomes
duplicados respondem 409.

Somente admin cria, altera e exclui estoques, mesmo que o usuário tenha
`GERENCIAR`. Nas consultas, `CONSULTAR` e `GERENCIAR` permitem ler os estoques
vinculados aos grupos do usuário. O papel global `gestor_consulta` sozinho
não concede acesso a outros estoques. A lista não duplica estoques com mais
de um grupo; quem não tem vínculo recebe `[]`. Consultar um ID inexistente
ou sem permissão responde 404.

A exclusão retorna 204; um estoque com bens, movimentações ou empréstimos
vinculados não pode ser excluído (400). Nesse caso, use a desativação.
A autorização de leitura está no próprio módulo de estoques, sem modificar
o módulo de autenticação da Frente 1.

Os testes em `test/estoques.e2e-spec.ts` exercitam o PostgreSQL real, validação,
CRUD e isolamento entre grupos. Apenas a validação externa dos tokens é
substituída por identidades de teste; guards e sincronização de usuários
continuam reais. Os registros desses testes são identificados por execução
e removidos ao final.

## Variáveis de ambiente

Copie `.env.example` para `.env` e ajuste os valores. Cada variável nova deve entrar no `.env.example` e ser documentada aqui.

| Variável | Padrão | Uso |
| --- | --- | --- |
| `PORT` | `3000` | porta da API |
| `DATABASE_URL` | — | conexão com o PostgreSQL, ex.: `postgresql://postgres:SENHA@localhost:5432/estoque_cin?schema=public` |
| `KEYCLOAK_URL` | — | endereço do Keycloak, ex.: `http://localhost:8080` |
| `KEYCLOAK_REALM` | — | realm, ex.: `estoque-cin` |
| `KEYCLOAK_CLIENT_ID` | — | client do front; tokens de outro client são recusados. Vazio = não confere |
| `AUTH_DEV_USUARIO` | vazio | só em desenvolvimento: `admin`, `gestor` ou `consulta` desligam o login |

## Estrutura

```text
prisma/schema.prisma   modelos do banco
prisma.config.ts       configuração do Prisma CLI (lê o .env)
src/prisma/            PrismaService, injetável em qualquer módulo
src/modules/<modulo>/  um módulo por domínio
src/generated/         cliente gerado pelo Prisma (fora do git)
```
