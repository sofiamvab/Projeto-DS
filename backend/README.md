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

## Saldo patrimonial (S-01)

`GET /api/estoques/:estoqueId/saldos` inclui produtos de consumo movimentados
e produtos patrimoniais com bens no estoque. Busca e categoria filtram ambos.
`GET /api/estoques/:estoqueId/saldos/:produtoId` também aceita patrimônio;
sem bens, devolve saldo zero e todas as situações zeradas.

Para patrimônio, `saldo` é o total de bens daquele produto no estoque e
`porSituacao` contém a contagem das sete situações: `DISPONIVEL`, `EM_USO`,
`EMPRESTADO`, `EM_TRANSITO`, `DOADO`, `AGUARDANDO_BAIXA` e `BAIXADO`.
O total inclui os estados finais; disponibilidade para empréstimo é somente
a contagem `DISPONIVEL`. Movimentações não são somadas a essa contagem.

A resposta dos produtos de consumo preserva o contrato anterior. Para
patrimônio, `quantidadeMinima` é `null` e `estoqueBaixo` é `false`: os alertas
existentes continuam sendo de consumo. A tela Relatórios → Saldos por estoque
e seu CSV mostram a separação por situação. A consulta exige a permissão de
leitura no estoque; nenhum dado de outro estoque entra na contagem.

O CT-F-07 e a suíte v2 validam a correção. A suíte v1 permanece congelada como
evidência da Sprint 3: seu teste que exigia 400 para patrimônio e o mock antigo
da listagem são incompatíveis com o contrato corrigido. Não altere a suíte
histórica para esconder essa diferença.

## Dependências de segurança

O `package.json` aplica overrides pontuais, mantendo o NestJS 11:

| Dependência | Versão fixada | Aviso corrigido |
| --- | --- | --- |
| `multer`, sob `@nestjs/platform-express` | `2.5.0` | [GHSA-q7qp-rjg7-q26m](https://github.com/advisories/GHSA-q7qp-rjg7-q26m) |
| `js-yaml`, sob `@nestjs/swagger` | `5.5.0` | [GHSA-r3ph-w7gj-g6xm](https://github.com/advisories/GHSA-r3ph-w7gj-g6xm) |
| `body-parser` | `2.4.0` | [GHSA-27r3-jxmh-p828](https://github.com/advisories/GHSA-27r3-jxmh-p828) |

Os overrides de `multer` e `js-yaml` substituem versões exatas exigidas pelos
pacotes NestJS atuais. O de `js-yaml` fica restrito ao Swagger para preservar
as versões principais usadas pelas ferramentas de desenvolvimento. O lockfile
registra a árvore instalada; use `npm ci` e confira `npm audit --omit=dev`.
Reavalie os overrides ao atualizar os pacotes que os exigem.

## Login

Toda rota exige um token do Keycloak no cabeçalho `Authorization: Bearer <token>`, exceto `GET /api/health`. O backend:

1. confere a assinatura (chaves públicas do realm), a validade, o emissor e o client (`azp`);
2. cria ou atualiza o `Usuario` no banco a partir do token (`sub`, nome, e-mail, username);
3. lê os papéis globais `admin` e `gestor_consulta` (realm roles).

Nos controllers, use `@UsuarioAtual()` para receber o usuário logado, `@Publico()` para liberar uma rota sem login e `@SomenteAdmin()` para restringir ao papel `admin`.

### Permissão por estoque

| Quem | Consultar um estoque | Gerenciar um estoque |
| --- | --- | --- |
| papel `admin` | todos | todos |
| papel `gestor_consulta` | todos | só se o grupo dele tiver `GERENCIAR` |
| grupo com `GERENCIAR` | aquele estoque | aquele estoque |
| grupo com `CONSULTAR` | aquele estoque | não (403) |
| sem grupo no estoque | não (404, o estoque "não existe" para ele) | não (404) |

Como usar nos módulos:

```ts
// rota de um estoque específico: lê :estoqueId da URL ou estoqueId do corpo
@PermissaoEstoque('GERENCIAR')
@Post(':estoqueId/movimentacoes') ...

@PermissaoEstoque('CONSULTAR', { campo: 'id' }) // para /estoques/:id
@Get(':id') ...

// listagens: filtre pelos estoques que o usuário pode ver
constructor(private readonly permissoes: PermissoesEstoqueService) {}
prisma.bem.findMany({ where: { estoque: this.permissoes.estoquesVisiveis(usuario) } });
```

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
| `GET /api/estoques`, `GET /api/estoques/:id` | lista e consulta estoques permitidos; admin e consulta global veem todos |
| `POST /api/estoques`, `PATCH /api/estoques/:id`, `DELETE /api/estoques/:id` | cria, altera/desativa e exclui estoques (só admin) |
| `GET/POST /api/categorias`, `GET/PATCH/DELETE /api/categorias/:id` | cadastro de categorias do catálogo compartilhado |
| `GET/POST /api/produtos`, `GET/PATCH/DELETE /api/produtos/:id` | cadastro de produtos de consumo e patrimoniais |
| `GET /api/estoques/:estoqueId/minimos` | lista os mínimos configurados no estoque permitido |
| `GET/PUT/DELETE /api/estoques/:estoqueId/minimos/:produtoId` | consulta, define ou remove o mínimo de um produto nesse estoque |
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
vinculados aos grupos do usuário. Admin e o papel global `gestor_consulta`
podem consultar todos os estoques, conforme o serviço de permissões da Frente 1.
A lista não duplica estoques com mais de um grupo; sem papel global e sem
vínculo, retorna `[]`. Consultar um ID inexistente ou sem permissão responde
404. IDs devem ser inteiros positivos até `2147483647`; IDs inválidos retornam 400.

A exclusão retorna 204; um estoque com bens, movimentações ou empréstimos
vinculados não pode ser excluído (400). Nesse caso, use a desativação.
A autorização de leitura usa os filtros do `PermissoesEstoqueService` da
Frente 1, também utilizados pelo módulo de estoque mínimo.

Os testes em `test/estoques.e2e-spec.ts` exercitam o PostgreSQL real, validação,
CRUD e isolamento entre grupos. Apenas a validação externa dos tokens é
substituída por identidades de teste; guards e sincronização de usuários
continuam reais. Os registros desses testes são identificados por execução
e removidos ao final.

### Categorias e produtos (Frente 2)

O catálogo é **global e compartilhado**: categorias e produtos não pertencem
diretamente a um estoque. Admin tem acesso completo; quem tem `GERENCIAR`
em ao menos um estoque pode criar, editar e excluir esses cadastros globais.
Quem tem `CONSULTAR` ou `GERENCIAR` em algum estoque pode listar e consultar.
Somente pertencer a um grupo sem permissões ou ter o papel global
`gestor_consulta` não basta: o acesso responde 403. A permissão é consultada
novamente a cada requisição, inclusive após revogação.

Esses endpoints retornam somente o catálogo, sem saldos, mínimos, bens ou
movimentações de estoques. O controle desses dados continua por estoque.
Não há alterações no schema nem migrations adicionais nesta entrega.

**Categoria:** `POST /api/categorias` recebe `{ "nome": "Expediente" }`.
O `PATCH /api/categorias/:id` altera o nome; a listagem é ordenada por nome.
Nomes vazios são recusados; nomes duplicados respondem 409. Uma categoria
com produtos vinculados não pode ser excluída (400).

**Produto:** exemplo de corpo para `POST /api/produtos` (substitua o ID da categoria):

```json
{
  "codigo": "A001",
  "descricao": "Papel A4",
  "unidade": "resma",
  "categoriaId": 1,
  "tipoControle": "CONSUMO",
  "marca": "Marca de exemplo",
  "modelo": "Modelo de exemplo"
}
```

`descricao`, `unidade`, `categoriaId` e `tipoControle` são obrigatórios;
`tipoControle` aceita `CONSUMO` ou `PATRIMONIAL`. `codigo`, `marca` e `modelo`
são opcionais e podem ser limpos com `null` no `PATCH`. O código é único
quando preenchido; vários produtos podem ficar sem código. Os corpos exigem
tipos JSON corretos: `categoriaId` numérico, por exemplo, e não `"1"`.

Produtos são criados ativos. O `PATCH /api/produtos/:id` também aceita
`{ "ativo": false }` para desativar e `true` para reativar. A consulta retorna
os dados da categoria junto ao produto. Para preservar bens e histórico,
trocar `tipoControle` após registrar bens ou movimentações responde 409;
os demais campos continuam editáveis. A exclusão de produto com bens,
movimentações ou mínimos vinculados é recusada (400); use a desativação.

Filtros opcionais de `GET /api/produtos`, combinados entre si:

| Parâmetro | Uso |
| --- | --- |
| `busca` | trecho da descrição ou código, sem diferenciar maiúsculas |
| `categoriaId` | ID da categoria |
| `tipoControle` | `CONSUMO` ou `PATRIMONIAL` |
| `ativo` | `true` ou `false`; omitido inclui ativos e inativos |

Exemplo: `GET /api/produtos?busca=papel&tipoControle=CONSUMO&ativo=false`.
A listagem é ordenada por descrição e ID. Dados ou filtros inválidos e
campos desconhecidos respondem 400; IDs inexistentes respondem 404;
exclusões bem-sucedidas retornam 204. Os contratos estão no Swagger.

`test/catalogo.e2e-spec.ts` testa CRUD, permissões, filtros e integridade no
PostgreSQL real, substituindo apenas a validação externa do JWT. Os testes
unitários cobrem a autorização do catálogo, validação e preservação do tipo
de controle. Execute `npm test -- --runInBand` e
`npm run test:e2e -- --runInBand` com o banco de desenvolvimento configurado.

### Estoque mínimo por produto e estoque (Frente 2)

Cada par `(produtoId, estoqueId)` tem, no máximo, uma configuração de mínimo.
O mesmo produto pode ter mínimos diferentes em estoques diferentes.
Para criar ou atualizar a configuração, use:

```http
PUT /api/estoques/1/minimos/2
Content-Type: application/json

{ "quantidadeMinima": 10 }
```

Substitua `1` pelo ID do estoque e `2` pelo ID do produto. O `PUT` retorna 200
tanto na criação quanto na atualização, com os IDs, quantidade e datas da
configuração. Repetir a operação ou enviar requisições simultâneas não cria
configurações duplicadas. `quantidadeMinima` é um número JSON inteiro entre
zero e `2147483647`; valores negativos, fracionários, nulos, strings e campos
extras respondem 400. IDs devem ser inteiros positivos até `2147483647`.

As consultas usam as permissões por estoque da Frente 1:

- `GET /api/estoques/:estoqueId/minimos` lista somente as configurações desse
  estoque, ordenadas pela descrição e ID do produto. Inclui um resumo do
  produto, sem dados operacionais de outros estoques. Sem configurações,
  retorna `[]`.
- `GET /api/estoques/:estoqueId/minimos/:produtoId` consulta uma configuração
  e inclui o resumo do produto. Configuração ausente responde 404; não há
  conversão automática para zero.
- `PUT` e `DELETE` exigem admin ou `GERENCIAR` **no estoque solicitado**.
  Gerenciar outro estoque ou poder editar o catálogo global não basta.
  Usuários que só podem consultar recebem 403 ao tentar alterar.
- Leituras permitem `CONSULTAR` ou `GERENCIAR`. Conforme a política atual da
  Frente 1, admin e o papel global `gestor_consulta` podem consultar todos
  os estoques. A autorização é verificada a cada requisição.
- Estoque inexistente ou sem acesso responde 404. Produto inexistente no
  `PUT` também responde 404. Todas as rotas exigem autenticação.

`DELETE /api/estoques/:estoqueId/minimos/:produtoId` retorna 204 e remove
somente a configuração. Preserva o produto e os mínimos de outros estoques.
Se ela já não existir, responde 404. Um mínimo explicitamente configurado
como zero continua válido; remover a configuração significa deixá-lo sem
mínimo definido. Estoques e produtos com mínimos vinculados continuam
protegidos contra exclusão pelas FKs existentes.

Os endpoints aparecem na seção **estoques mínimos** do Swagger. O cálculo
de alertas da Frente 3 utiliza essa configuração para comparar saldo e mínimo
(`saldo <= quantidadeMinima`). O schema e a migration inicial já contêm a
tabela, a chave única do par e a restrição de quantidade não negativa.

Os testes unitários do módulo e `test/estoques-minimos.e2e-spec.ts` cobrem
isolamento por estoque, níveis de acesso, revogação, valores inválidos, zero,
independência entre estoques e requisições concorrentes no PostgreSQL real.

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
| `RATE_LIMIT_MAXIMO` | `300` | requisições por IP dentro da janela |
| `RATE_LIMIT_JANELA_MS` | `60000` | tamanho da janela do limite, em milissegundos |
| `NODE_ENV` | — | `production` fecha `/api/docs` e impede a API de subir com `AUTH_DEV_USUARIO` ligado |
| `UPLOADS_DIR` | `uploads/termos` | pasta dos termos assinados. **É o que precisa entrar no backup**: os arquivos não ficam no banco, só o nome deles |

## Estrutura

```text
prisma/schema.prisma   modelos do banco
prisma.config.ts       configuração do Prisma CLI (lê o .env)
src/prisma/            PrismaService, injetável em qualquer módulo
src/modules/<modulo>/  um módulo por domínio
src/generated/         cliente gerado pelo Prisma (fora do git)
```


## Patrimônio, empréstimos e termos

| Método e rota | Uso |
| --- | --- |
| GET /api/bens?estoqueId= | Lista bens nos estoques permitidos |
| POST /api/bens | Cadastra bem e sua entrada patrimonial |
| PATCH /api/bens/:id | Edita dados, situação ou transfere o bem; exige gestão |
| GET /api/bens/:id/historico | Histórico do bem, limitado aos estoques permitidos |
| GET /api/emprestimos?estoqueId= | Lista empréstimos com número, atraso e permissão de gestão |
| POST /api/emprestimos | Recebe estoqueId, tomadorId, bemIds, prazoDevolucao opcional e observacoes |
| POST /api/emprestimos/:id/devolucoes | Recebe itemIds, estadoDevolucao e observacao opcional |
| GET /api/termos/:id/pdf | PDF do termo; exige gestão no estoque |
| POST /api/termos/:id/upload | Multipart, campo ficheiro, até 10 MB, PDF/JPEG/PNG |
| GET /api/termos/:id/assinado | Download autenticado do documento assinado |
| GET /api/dashboard | Indicadores, saldos, alertas e atrasos dos estoques permitidos |
| GET /api/configuracoes | Prazo padrão, unidade e ativação de alertas |
| PATCH /api/configuracoes | Salva configurações; exclusivo de admin |

Empréstimo só aceita bens patrimoniais ativos, disponíveis e da GERINFRA. Prazo omitido usa a configuração; nulo significa indefinido, permitido apenas a servidor. A data deve ser YYYY-MM-DD, a partir do dia atual em Recife. A numeração NNN/AAAA reinicia por ano. Empréstimos e devoluções atualizam bens e movimentações na mesma transação serializável. Conflito de concorrência responde 409.

Bens emprestados são alterados por devolução. Bens baixados ou doados não voltam ao disponível pela edição do cadastro. Entrada patrimonial não pode ser estornada pelo fluxo de consumo. Bens de outro setor admitem apenas atualização de metadados, sem troca de estoque, situação ou proprietário.

Tomadores sem empréstimos formam um cadastro compartilhado para gestores; depois de vinculados, o acesso considera os estoques de seus empréstimos. Escritas exigem gestão; consultas sem gestão recebem CPF e telefone mascarados. Os caminhos físicos dos arquivos não são enviados na listagem de empréstimos. Documentos contêm dados pessoais e exigem gestão, inclusive na leitura.

Configurações ficam na tabela Configuracao (registro único). Auditoria registra usuário, método, caminho e instante de cada escrita HTTP bem-sucedida; não grava corpo, token, CPF ou telefone. Falha de auditoria é registrada pelo servidor sem desfazer uma operação já concluída.

A API escuta em 127.0.0.1 por padrão. Use HOST para escolher outro endereço de escuta. O modo de apresentação usa exclusivamente um banco local separado com sufixo _demo.
