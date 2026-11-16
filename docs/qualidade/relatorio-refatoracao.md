# Relatório de refatoração — Sprint 3, Parte 2

> Versão de 15/11/2026. Itens do relatório de dívida técnica (`divida-tecnica.md`).
> Rede de proteção: a suíte v2 (`npm run test:v2`), além do `npm test`, `eslint` e `npm run build` da CI.
>
> Os números deste relatório são os **medidos durante a refatoração**, em 14/11/2026, e ficam como registro do que foi observado a cada passo. A suíte e o código mudaram depois: a correção dos defeitos D-01 a D-03 (15/11) acrescentou os casos CT-C-22 a CT-C-27, e a v2 passou a 248 testes com 247 passando. Os indicadores atuais estão em `docs/testes/indicadores.md`.

## Linha de base (antes de qualquer refatoração)

| Verificação | Resultado |
| --- | --- |
| `npm run test:v2` | 242 testes: 240 passando, 2 falhando (CT-C-17 e CT-F-07, que documentam D-01 e S-01). Linhas 94,80%, branches 88,59% |
| `npm test` (CI) | 160 de 160 passando |
| `eslint` oficial e `npm run build` | sem erros |

O critério de "comportamento preservado" foi: **os mesmos 240 testes passando e as mesmas 2 falhas, com a mesma mensagem**, depois de cada passo. Os testes e2e (`npm run test:e2e -- --runInBand`), que usam o PostgreSQL real, foram rodados no fim, sobre o código já refatorado: 93 de 93 passando, em 7 suítes. Antes disso, foi preciso aplicar no banco local a migração `20261022010000_configuracao_auditoria`, da Sprint 2, que ainda não tinha sido aplicada.

## DT-02 — Literais soltos → enums do Prisma

- **Commit:** `DT-02: substitui literais de estado por enums do Prisma em operacoes e tomadores`
- **Refatoração (catálogo):** *Replace Magic Literal* (Substituir literal mágico por constante simbólica).
- **Antes:** `if (bem.situacao === 'EMPRESTADO')`, `['BAIXADO', 'DOADO'].includes(bem.situacao)`, `b.setorProprietario.toUpperCase() !== 'GERINFRA'` (repetido 3 vezes), `usuario.papeis.includes('admin')`.
- **Depois:** `SituacaoBem.EMPRESTADO`, `SITUACOES_FINAIS.includes(...)`, `!ehDaGerinfra(...)`, `PAPEL_ADMIN`. Em `operacoes.service.ts`, as **30 strings** de estado e tipo viraram **0**, e só a definição `SETOR_GERINFRA = 'GERINFRA'` ficou como literal. Em `tomadores.service.ts`, os 4 `'admin'` e os 2 tipos de vínculo também viraram constantes.
- **O que melhorou:** um valor errado (`SituacaoBem.EMPRESTADA`) agora é erro de compilação. `operacoes` passou a seguir o mesmo padrão de `movimentacoes`, que já usava enums: é o ganho de integridade conceitual. A comparação "é da GERINFRA?" tem um lugar só.
- **Testes antes/depois:** 240 ✔ / 2 ✘ (esperadas) → 240 ✔ / 2 ✘. `npm test` 160 → 160.

## DT-03 — `atualizarBem` (Long Method)

- **Commit:** `DT-03: extrai validarEdicaoDoBem e registrarMovimentosDaEdicao de atualizarBem`
- **Refatoração (catálogo):** *Extract Function* + *Decompose Conditional* (as condições viraram `mudaEstoque`, `mudaSituacao` e `mudaSetor`).
- **Antes:** um método de 98 linhas com complexidade **29** na função da transação. Ele misturava 7 regras de validação, a transferência e a baixa.
- **Depois:** `atualizarBem` com 33 linhas, só a orquestração (permissão, releitura, validação, movimentos, gravação). As regras ficam em `validarEdicaoDoBem(bem, dto)`, com 31 linhas e complexidade 16, uma função pura que não acessa o banco. As movimentações geradas ficam em `registrarMovimentosDaEdicao`, com 42 linhas e complexidade 7.
- **O que melhorou:** as regras do CA-C5, C6, C7 e C8 dá para ler numa lista, na ordem em que são conferidas. Essa ordem decide qual erro é devolvido e foi mantida de propósito. `validarEdicaoDoBem` pode ser testada sem mock de Prisma. Foi lendo essa lista isolada que o defeito D-01 (`null ?? valorAntigo`) ficou evidente. A complexidade 16 que sobra é de cláusulas de guarda em sequência; dividir mais espalharia as regras.
- **Testes antes/depois:** 240 ✔ / 2 ✘ → 240 ✔ / 2 ✘ (31 testes da v2 passam por `atualizarBem`).

## DT-04 — Tratamento de conflito de transação duplicado

- **Commit:** `DT-04: unifica o tratamento de conflito de transação em prisma/transacao.ts`
- **Refatoração (catálogo):** *Extract Function* + *Move Function* (para `src/prisma/transacao.ts`).
- **Antes:** `OperacoesService.transacao` (20 linhas, complexidade 8) e `MovimentacoesService.emTransacao` + `ehConflitoDeSerializacao` (16 + 11 linhas) testavam a mesma coisa (P2034, `DriverAdapterError`/`TransactionWriteConflict`) escrita de dois jeitos. O nível de isolamento era `'Serializable'` em um arquivo e `Prisma.TransactionIsolationLevel.Serializable` no outro.
- **Depois:** `executarSerializavel(prisma, operacao, mensagem, tambemConflito?)`, `ehConflitoDeSerializacao` e `ehViolacaoDeUnicidade` num lugar só. Os dois services ficam com 8 e 9 linhas cada. A diferença que já existia foi **mantida e explicitada**: `operacoes` passa `ehViolacaoDeUnicidade` como "também é conflito", e `movimentacoes` não passa.
- **O que melhorou:** se o Prisma mudar o formato do erro de novo, corrige-se em um arquivo. A divergência P2002, antes escondida em duas condições diferentes, agora é um argumento visível.
- **Testes antes/depois:** 240 ✔ / 2 ✘ → 240 ✔ / 2 ✘. Os testes de conflito da v2 (P2034, `DriverAdapterError` e erro repassado, nos dois services) cobrem 100% de linhas e branches do arquivo novo.
- **Observação de medição:** `src/prisma/transacao.ts` entrou no `collectCoverageFrom` de `test/jest-sprint3.json`, para o código movido continuar sendo medido.

## DT-08 — Dashboard fora do `OperacoesService` (SRP/DIP)

- **Commit:** `DT-08: extrai o dashboard de OperacoesService para DashboardService`
- **Refatoração (catálogo):** *Extract Class* + *Move Function*.
- **Antes:** `OperacoesService` recebia `PrismaService`, `PermissoesEstoqueService` **e** `MovimentacoesService`. Este último era usado só no `dashboard`.
- **Depois:** `DashboardService` (`operacoes/dashboard.service.ts`, 76 linhas) recebe `OperacoesService` e `MovimentacoesService`. O `OperacoesService` fica com 2 dependências e 13 métodos públicos. A rota `GET /dashboard` não mudou: o controller só chama o novo service.
- **O que melhorou:** bens e empréstimos deixam de depender do módulo de movimentações por causa de uma tela. Testar `OperacoesService` não exige mais passar um `MovimentacoesService`, nem que seja `{}`, como a v1 fazia.
- **Testes antes/depois:** logo depois da mudança, **3 testes da v2 quebraram** (`service.dashboard is not a function`). O comportamento não mudou: os testes dependiam de *onde* o método mora, um detalhe de estrutura. Eles foram ajustados para montar o `DashboardService` com os mesmos mocks e as mesmas asserções. Depois: 240 ✔ / 2 ✘. A v1 (congelada) continua com 179 de 179, porque não chama o dashboard.

## Resultado geral

| Medida | Antes | Depois |
| --- | --- | --- |
| `npm run test:v2` | 240 ✔ / 2 ✘ | 240 ✔ / 2 ✘ |
| `npm test` (CI) | 160 ✔ | 160 ✔ |
| Avisos do ESLint de qualidade (4 services + arquivos novos) | 55 | 56 |
| Maior complexidade no escopo | 29 (`atualizarBem`) | 19 (`criarEmprestimo`, DT-05, ainda aberto) |
| Strings de estado soltas em `operacoes` | 30 | 0 |
| Dependências do `OperacoesService` | 3 | 2 |
| Cobertura da v2 (linhas / branches) | 94,80% / 88,59% | 95,21% / 87,86% |

A cobertura de branches caiu 0,7 ponto sem perda de teste. Com `emitDecoratorMetadata`, o compilador gera um branch por parâmetro de construtor de classe injetável (`typeof X === "function" ? X : Object`), e o lado `Object` nunca executa. O `DashboardService` novo trouxe 4 desses branches (`dashboard.service.ts:19-22`), e o `OperacoesService` perdeu 1.

> **Ressalva sobre a coluna "Antes" da cobertura.** Os 94,80% / 88,59% vêm da medição da Parte 1, que cobria 3 arquivos; o "Depois" cobre 5, porque `dashboard.service.ts` e `prisma/transacao.ts` nasceram aqui (DT-08 e DT-04) e entraram no `collectCoverageFrom`. **As duas colunas não medem o mesmo conjunto de arquivos** e por isso não devem ser lidas como variação da mesma métrica. A medição válida e comparável das duas suítes, no escopo atual de 5 arquivos, é a de 15/11/2026 em `docs/testes/indicadores.md`: v1 77,55% e v2 88,11% de branches.

O total de avisos do ESLint de qualidade **não caiu**: saíram os 3 avisos de `atualizarBem` e entraram o de complexidade de `validarEdicaoDoBem` (16), o de tamanho do `dashboard` no arquivo novo (51 linhas) e o de `devolver` (55 linhas). Este último cresceu porque o Prettier quebrou em várias linhas as expressões com enum do DT-02. A contagem de avisos mede mal esse tipo de melhoria: o pior caso caiu de 29 para 19, mas o número de avisos ficou igual.

## Análise manual × ferramentas × LLM

As **ferramentas** foram objetivas e rápidas para o que dá para contar: complexidade, tamanho de função e número de parâmetros. Foi o ESLint que apontou `atualizarBem` (29) como o pior ponto. Mas elas erram nos dois sentidos. O detector de duplicação acusou 32 blocos, e 27 eram decorators e imports do NestJS. Também **não viu** a duplicação mais cara (DT-04), porque as duas cópias tinham texto diferente. O `no-magic-numbers` acusou 32 coordenadas de layout de PDF e nenhuma das 30 strings de estado, já que a regra só olha números.

A **LLM** achou o que depende de significado: a classe com responsabilidades demais (DT-01), a dependência usada só por uma tela (DT-08), a duplicação semântica (DT-04, DT-06) e a regra de privacidade copiada (DT-07). Com o trecho citado, cada achado foi conferido em segundos. Mas ela também inventou: disse que a regex de prazo estava duplicada (aparece uma vez) e chamou `MovimentacoesService` de Large Class (é coesa).

A **análise manual** foi o filtro dos dois. Ela decidiu o que era falso positivo, mediu cada caso com `grep` (30 literais, 5 `'admin'`, 4 checagens de `ativo`) e escolheu a ordem das refatorações pela cobertura de testes. Foi também na leitura manual do trecho refatorado que apareceu o defeito D-01, que nem a ferramenta nem a análise da LLM tinham listado como problema. A combinação que funcionou: a ferramenta aponta onde olhar, a LLM explica o que está errado e uma pessoa confere no código antes de aceitar.
