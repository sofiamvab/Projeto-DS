# Plano — Sprint 3 (Parte 1: testes com LLM · Parte 2: dívida técnica e refatoração)

> Para o Claude Code: execute **uma fase por vez**. Ao terminar cada fase, pare, mostre um resumo
> (arquivos criados, números, commits) e espere eu dizer "pode seguir".
> Os enunciados completos estão nos PDFs da Sprint 3; este plano resume o que precisa ser entregue.

## Regras gerais (valem para todas as fases)

- Stack de testes do backend: **Jest + ts-jest** (não Vitest). Usar o mesmo padrão de mocks do
  `PrismaService` que já existe nos `*.spec.ts` (testes unitários, sem banco).
- Oráculo vem do **requisito** (`docs/ESCOPO.md`, `docs/referencias/Sprint1_GERINFRA.md`), nunca do código.
  Se o requisito for ambíguo, anotar como dúvida para a equipe em vez de inventar.
- Não instalar bibliotecas que a LLM sugerir sem me perguntar (isso vira achado na análise).
- Commits pequenos e com mensagem clara. **Não dar push** sem eu pedir.
- Não mexer em `relatorio-estoque-cin-*.md/pdf` (arquivos soltos na raiz).
- Antes de cada commit: `npm test`, `npx eslint "{src,test}/**/*.ts"` e `npm run build` no backend
  precisam passar (é o que a CI roda).

---

## PARTE 1 — Suíte de testes gerada por LLM

### Fase 0 — Preparação
1. A `main` local está 1 commit atrás do GitHub (commit "Sprint 2", com `operacoes`, `termos`,
   empréstimos). Rodar `git pull --ff-only` na `main` e criar a branch `sprint3/testes-e-qualidade`.
2. `cd backend && npm ci`, depois `npm test`. Anotar o resultado (linha de base).
3. Criar `backend/test/jest-sprint3.json` para medir as suítes v1 e v2 separadamente:
   - `rootDir: ".."`, `testRegex: "\\.spec\\.ts$"`, transform `ts-jest`, o mesmo `moduleNameMapper` do package.json;
   - `collectCoverageFrom` **restrito** aos services das user stories escolhidas (ver Fase 1);
   - `coverageReporters: ["html", "text-summary", "json-summary"]`.
   - Scripts no package.json: `test:v1` → `jest -c test/jest-sprint3.json test/v1-llm --coverage --coverageDirectory ../docs/testes/relatorios/v1`
     e `test:v2` igual com `v2`.
   - Garantir que a suíte padrão (`npm test`, rootDir `src`) **não** passe a rodar `test/v1-llm`
     (a v1 vai ter testes falhando e não pode quebrar a CI).
4. Commit: `chore(testes): configura medição de cobertura da Sprint 3`.

### Fase 1 — Etapa 1: projeto manual (gabarito) — ANTES de gerar qualquer teste
1. Selecionar até 6 user stories implementadas, priorizando regras com faixas, estados e if/else.
   Sugestão (confirmar comigo):
   - MVP-06 Entrada/saída/contagem/transferência (`movimentacoes.service.ts`): quantidade > 0,
     saída maior que o saldo, transferência para o mesmo estoque, estoque/produto inativo,
     produto não-CONSUMO, data futura.
   - Estorno de movimentação (`movimentacoes.service.ts`): tipos estornáveis, já estornada,
     contagem posterior, movimentação de bem.
   - MVP-05 Cadastro/edição de bens (`operacoes.service.ts`): tombamento OU nº de série,
     situações permitidas, setor proprietário ≠ GERINFRA (RF15).
   - MVP-08 Empréstimo e devolução (`operacoes.service.ts`): tomador, estoque ativo, bem já
     emprestado, prazo nulo só para SERVIDOR, formato e data do prazo (limite: hoje).
   - MVP-10 Alerta de estoque baixo (`movimentacoes`/`estoques-minimos`): saldo abaixo / igual / acima do mínimo.
   - MVP-07 Saldo por estoque (fórmula da seção 5 do ESCOPO).
2. Para cada US: critérios de aceitação (Dado/Quando/Então), variáveis de entrada, partições
   válidas e inválidas, valores-limite dos dois lados de cada fronteira, casos de teste esperados.
3. Escrever `docs/testes/matriz-rastreabilidade.md` com as colunas:
   `Requisito/CA | Variável | Partição ou limite | Caso de teste esperado | Coberto pela v1? | Coberto pela v2?`
   (as duas últimas ficam "(preencher)"). Incluir no topo os totais: nº de CAs, partições e limites.
4. Criar `docs/testes/llm-log.md` só com o cabeçalho (Rodada | Prompt completo | Resumo da resposta | Problemas).
5. Commit: `docs(testes): matriz de rastreabilidade da Etapa 1`.
   **PARAR** — eu vou revisar a matriz com a equipe antes da Etapa 2.

### Fase 2 — Etapa 2: geração da v1 (fazer numa sessão NOVA do Claude Code, com /clear)
- A LLM **não pode ver a matriz**: nesta sessão, não abrir nada em `docs/testes/`.
- Prompt de geração (registrar o texto completo no `llm-log.md`, com modelo — ver `/model` — e data):
  fornecer as US e critérios **copiados do ESCOPO** (não da matriz), o código dos services e DTOs
  envolvidos, um spec existente como exemplo do padrão de mock, e pedir explicitamente:
  partições de equivalência, valores-limite e cobertura dos critérios, com um comentário em cada
  teste dizendo a técnica e o requisito.
- Salvar o resultado em `backend/test/v1-llm/` **sem edição manual**. Até 3 rodadas extras só para
  compilar/rodar (erro de import, etc.), todas registradas. Testes que não compilam podem ser
  comentados, desde que registrado no log. Nada de "mais testes" aqui.
- Commit: `test(v1-llm): suíte gerada pela LLM sem edição`.

### Fase 3 — Etapa 3: execução e medição da v1
1. `npm run test:v1` → contar testes gerados / passando / falhando / suítes que não carregam.
   (O Jest gera cobertura mesmo com falhas; informar o nº de falhas ao lado da cobertura.)
2. Para cada falha: é erro do teste (oráculo errado, API inventada, setup) ou defeito real?
   Defeitos reais → `docs/testes/defeitos.md` (viram itens de backlog).
3. Inspecionar a v1 contra a matriz: preencher a coluna "Coberto pela v1?"; contar testes sem
   asserção ou com asserção trivial; contar oráculos copiados do código.
4. Criar `docs/testes/indicadores.md` com a tabela do enunciado (coluna v1 preenchida):
   testes gerados/passando/falhando/não compilam, % linhas, % branches, % requisitos, % partições,
   % limites, testes sem asserção/triviais, defeitos reais.
5. Commit: `docs(testes): medição da suíte v1`. **PARAR.**

### Fase 4 — Etapa 4: análise e v2
1. Rascunhar as respostas às 4 perguntas (técnicas funcionais, requisitos, linhas × branches com
   pelo menos um trecho de linha coberta e branch não coberto, oráculos), sempre com número ou código.
2. Montar `backend/test/v2/`: manter os testes corretos da v1, corrigir os errados e adicionar os
   que faltam. Cada mudança anotada na matriz (qual lacuna resolve). Se usar LLM, registrar no log.
3. Metas mínimas: 100% dos CAs selecionados, todas as partições e limites, branches acima da v1.
4. `npm run test:v2`, completar a coluna v2 dos indicadores e da matriz.
5. Rascunho do relatório em `docs/testes/relatorio-analise-critica.md` (máx. 5 páginas, estrutura:
   Contexto · Projeto manual · Geração · Indicadores · Análise crítica · Melhorias da v2 · Conclusão;
   apêndices: log e matriz). Gerar o PDF na mesma pasta depois que a equipe revisar o texto.
6. Commits separados: `test(v2): ...` e `docs(testes): relatório de análise crítica`. **PARAR.**

---

## PARTE 2 — Qualidade de código, dívida técnica e refatoração

### Fase 5 — Passo 1: identificação
1. Escopo: services com mais regra de negócio — `operacoes.service.ts` (~520 linhas),
   `movimentacoes.service.ts` (~690), `termos.service.ts`, `tomadores.service.ts`.
2. Ferramentas (sem alterar o lint oficial do projeto; salvar as saídas em `docs/qualidade/ferramentas/`):
   - ESLint com config separada (`eslint.qualidade.mjs`) ligando `complexity`, `max-lines-per-function`,
     `max-params`, `no-magic-numbers` (+ `eslint-plugin-sonarjs` se eu autorizar instalar);
   - `npx jscpd src` (duplicação) e `npx madge --circular --extensions ts src` (acoplamento/ciclos).
3. LLM: um módulo por vez, pedindo violações de propriedades de projeto, SOLID e smells **com o
   trecho**. Registrar prompts em `docs/qualidade/log-analise.md`.
4. Conferir cada achado no código. Anotar falsos positivos e o motivo.
   Candidatos para conferir (não aceitar sem olhar o código):
   - `operacoes.service.ts` junta bens, empréstimos, devolução, configuração e dashboard → Large Class, SRP, baixa coesão;
   - strings soltas de estado (`'DISPONIVEL'`, `'EMPRESTADO'`, `'BAIXADO'`, `'GERINFRA'`, `'SERVIDOR'`)
     enquanto `movimentacoes` usa enums do Prisma → Magic Literals, integridade conceitual;
   - `criarEmprestimo`, edição de bem e estorno muito longos → Long Method;
   - validação de prazo com regex inline e checagens "estoque/produto ativo" repetidas entre services → Duplicated Code;
   - `operacoes` importa `validarTomador` de dentro de `tomadores.service.ts` e depende do
     `MovimentacoesService` concreto → acoplamento.

### Fase 6 — Passo 2: relatório de dívida técnica
`docs/qualidade/divida-tecnica.md`, ~8 itens cobrindo propriedades, SOLID e smells, com as colunas:
`ID | Local (arquivo e função) | Problema | Categoria | Por que isso atrapalha (consequência concreta) | Como foi encontrado | Status`.
Commit: `docs(qualidade): relatório de dívida técnica e log de análise`. **PARAR** — a equipe escolhe os itens.

### Fase 7 — Passo 3: refatoração
1. Pelo menos 3 itens, de categorias diferentes, de preferência trechos já cobertos pela v2.
   Uma frase de justificativa por item.
2. Rodar `npm run test:v2` (e `npm test`) antes e anotar.
3. Se o trecho não tiver teste, escrever primeiro um teste que capture o comportamento atual (em `test/v2/`).
4. Refatorar em passos pequenos, rodando os testes a cada passo. **Um commit por item**, com o ID:
   ex. `DT-01: extrai regras de bens de OperacoesService para BensService`.
5. Se algum teste quebrar: decidir se mudou o comportamento ou se o teste dependia de detalhe
   interno, e registrar.
6. Atualizar o Status no relatório de dívida.
7. Rascunho de `docs/qualidade/relatorio-refatoracao.md` (máx. 3 páginas): para cada item, antes/depois
   (ou link do commit), nome da refatoração do catálogo, o que melhorou e por quê, testes antes/depois;
   fechar com um parágrafo comparando análise manual × ferramentas × LLM. PDF na mesma pasta após revisão.
