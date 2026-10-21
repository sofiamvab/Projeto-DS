# Como contribuir

Este guia vale para todas as pessoas da equipe (e para a IA de código). Em caso de dúvida sobre regras de negócio, consulte [`docs/ESCOPO.md`](docs/ESCOPO.md); se algo não estiver lá, pergunte ao grupo antes de inventar.

## Antes de começar

1. Leia o [`README.md`](README.md) e o [`docs/ESCOPO.md`](docs/ESCOPO.md). O ESCOPO é a fonte de verdade: se [`docs/modelo-de-dados.md`](docs/modelo-de-dados.md) ou [`docs/decisoes-tecnicas.md`](docs/decisoes-tecnicas.md) disserem algo diferente, vale o ESCOPO até a equipe atualizar esses arquivos.
2. Use o **Node.js 24** (a versão está em [`.nvmrc`](.nvmrc); com nvm, rode `nvm use`).
3. Configure o editor para respeitar o [`.editorconfig`](.editorconfig) e, no VS Code, instale as extensões ESLint e Prettier.
4. Saiba qual é a sua **frente** (seção 9 do ESCOPO) e trabalhe dentro dela. Mudanças em módulos de outra frente devem ser combinadas com a pessoa responsável.
5. Não inclua arquivos `.env`, credenciais, tokens, dumps de banco ou dados reais de pessoas (CPF, telefone, SIAPE). Para exemplos, use o `.env.example` e dados fictícios.

## Fluxo de trabalho

1. Atualize a branch principal: `git checkout main && git pull`.
2. Crie uma branch por tarefa a partir da `main`:

   | Prefixo | Uso | Exemplo |
   |---|---|---|
   | `feat/` | nova funcionalidade | `feat/cadastro-produtos` |
   | `fix/` | correção de bug | `fix/saldo-negativo` |
   | `docs/` | só documentação | `docs/readme-keycloak` |
   | `refactor/` | mudança interna sem alterar comportamento | `refactor/guard-permissao` |
   | `test/` | só testes | `test/emprestimo-devolucao` |
   | `chore/` | configuração, dependências, scripts | `chore/ci-backend` |

   Use nomes curtos, em minúsculas, sem acento e com hífens.
3. Faça commits pequenos e frequentes. Antes de abrir o PR, traga as novidades da `main` (`git pull origin main` ou `git rebase main`) e resolva conflitos localmente.
4. Abra um pull request para a `main`. **Não faça push direto na `main`.**

## Commits

Seguimos o padrão [Conventional Commits](https://www.conventionalcommits.org/pt-br/), já usado no histórico do repositório:

```text
<tipo>(<escopo opcional>): <descrição no imperativo>
```

- Tipos: `feat`, `fix`, `docs`, `refactor`, `test`, `chore`, `style`.
- Escopo: o módulo ou a camada afetada, por exemplo `produtos`, `emprestimos`, `frontend`.
- Descrição curta (até ~72 caracteres), em português, no imperativo e sem ponto final.
- Um assunto por commit; não misture refatoração com funcionalidade nova.

Exemplos:

```text
feat(movimentacoes): registrar entrada com nota fiscal
fix(emprestimos): impedir empréstimo de bem já emprestado
docs: explicar configuração do realm de desenvolvimento
```

## Pull requests

- Preencha o modelo de PR (`.github/pull_request_template.md`): o que mudou, por quê, como testar e quais requisitos (MVP/RF) atende.
- Mantenha o PR pequeno e focado (idealmente até ~400 linhas alteradas). Funcionalidades grandes podem ser entregues em partes.
- Inclua capturas de tela quando alterar a interface.
- Sinalize no PR qualquer mudança de **contrato de API**, **modelo de dados** ou **variável de ambiente**.
- O PR precisa de **revisão de pelo menos uma pessoa de outra frente** e da CI passando antes do merge.
- Resolva todos os comentários antes do merge. Prefira **squash and merge** e apague a branch depois.

### Revisando um PR

- Rode o código localmente quando a mudança afetar regra de negócio ou tela.
- Verifique: regra no backend (não só no front), checagem de permissão por estoque, testes da regra, dados sensíveis fora de logs e textos em pt-BR.
- Seja específico e gentil nos comentários; diferencie o que é bloqueante de sugestão (`sugestão:`, `dúvida:`, `bloqueante:`).

## Padrões de código

### Gerais

- TypeScript nos dois projetos. Evite `any`; tipe entradas e saídas.
- Nomes de entidades, módulos e textos de interface em **português**, sem acento no código (`emprestimo`, `movimentacao`, `tomador`).
- Formatação automática com Prettier (aspas simples, vírgula final). Não discuta estilo no PR: rode o formatador.
- Funções pequenas, com um propósito. Comente o **porquê**, não o óbvio.
- Não adicione bibliotecas principais, Docker ou funcionalidades fora do escopo sem combinar com o grupo.
- Não altere configurações compartilhadas (ESLint, Prettier, tsconfig, CI) sem combinar com o grupo.

### Back-end (NestJS)

- Um módulo por domínio em `backend/src/modules/<modulo>/` com `controller`, `service`, `dto/` e testes `*.spec.ts` ao lado do código.
- Controllers só recebem a requisição e delegam; a regra de negócio fica nos services.
- Valide toda entrada com DTOs usando `class-validator` / `class-transformer`.
- Toda rota exige token válido (exceto healthcheck) e verifica a permissão do usuário no estoque. O front esconder um botão **não** é proteção.
- Operações que alteram saldo rodam em **transação**. Movimentações não são editadas nem apagadas: corrija com `ESTORNO`.
- Toda escrita registra o usuário e a data/hora.
- Documente as rotas no Swagger (`@nestjs/swagger`) e mantenha `/api/docs` atualizado.
- Mudanças no schema do banco vão sempre por **migration** versionada; nunca altere o banco manualmente.
- Retorne erros com as exceções do NestJS (`BadRequestException`, `ForbiddenException`, `NotFoundException`...) e mensagens claras em pt-BR.

### Front-end (React)

- Componentes reutilizáveis (tabela, formulário, etiqueta de status) ficam em uma pasta compartilhada; telas ficam separadas por módulo.
- Chamadas à API centralizadas em um cliente/serviço, não espalhadas pelos componentes.
- Siga o visual de `docs/referencias/mockup-abas.html`. Datas em `dd/mm/aaaa`, fuso `America/Recife`, layout responsivo.

### Segurança e privacidade (LGPD)

- CPF e telefone de tomadores só aparecem para quem gerencia o estoque do empréstimo e **nunca** vão para logs.
- Segredos só em `.env` (fora do Git). Ao criar uma variável nova, adicione-a ao `.env.example` com valor fictício e documente no README.

## Testes e verificação

Antes de pedir revisão, rode no projeto alterado:

```bash
# backend/
npm run lint      # ESLint + Prettier (corrige o que for automático)
npm test          # testes unitários
npm run build     # garante que compila
```

- Toda regra de negócio nova ou alterada precisa de teste unitário. Mínimo obrigatório: saldo, permissões, criação de empréstimo e devolução.
- Ao corrigir um bug, escreva primeiro um teste que reproduz o problema.
- A CI (GitHub Actions) roda lint, testes e build em todo PR; PR com CI vermelha não é mergeado.

## Documentação e integração

- Combine contratos de API e mudanças no modelo de dados **antes** de desenvolver front e back em paralelo.
- Mudanças incompatíveis em rotas ou dados devem ser sinalizadas no PR e registradas em `docs/`.
- Decisões técnicas relevantes (banco, ORM, bibliotecas) vão para [`docs/decisoes-tecnicas.md`](docs/decisoes-tecnicas.md).
- Mantenha o README atualizado quando mudar comandos de instalação, execução ou variáveis de ambiente: outra pessoa precisa conseguir rodar o sistema só com ele.

## Uso de IA de código

- Indique a frente e a tarefa e peça que a IA leia `docs/ESCOPO.md` (seção 0).
- Revise todo código gerado como se fosse de outra pessoa: você é responsável pelo que commita.
- Não cole credenciais nem dados reais de pessoas em ferramentas de IA.
