# Relatório de análise crítica — suíte de testes gerada por LLM

> Sprint 3, Parte 1 · Sistema de estoque e empréstimos da GERINFRA/CIn-UFPE · versão de 15/11/2026.
> Arquivos de apoio: `matriz-rastreabilidade.md`, `indicadores.md`, `defeitos.md`, `llm-log.md` e os relatórios de cobertura em `relatorios/v1` e `relatorios/v2`.

## 1. Contexto

O backend é NestJS + Prisma (PostgreSQL). Os testes são unitários (**Jest 30 + ts-jest** para execução e **istanbul**, o motor de cobertura embutido no Jest, para medir), com o `PrismaService` substituído por mocks, no mesmo padrão dos `*.spec.ts` que o projeto já tinha. A suíte v1 foi gerada com o **Claude Opus 5.5 (Claude Code)** em **12/11/2026**, e as rodadas de melhoria da v2 em **14/11/2026**; os indicadores deste relatório vêm da reexecução das duas suítes em **15/11/2026**, depois da correção dos defeitos D-01 a D-03. Foram escolhidas 6 user stories com regras de faixa, estado e decisão:

| US | Requisito | Service |
| --- | --- | --- |
| US-A | MVP-06 Entrada, saída, contagem e transferência | `movimentacoes.service.ts` |
| US-B | Estorno de movimentação (ESCOPO 5.2) | `movimentacoes.service.ts` |
| US-C | MVP-05 Bens patrimoniais | `operacoes.service.ts` |
| US-D | MVP-08 Empréstimo e devolução | `operacoes.service.ts` |
| US-E | MVP-10 Alerta de estoque baixo | `movimentacoes`, `estoques-minimos`, `operacoes` (dashboard) |
| US-F | MVP-07 Saldo por estoque | `movimentacoes.service.ts` |

A cobertura de código é medida só nos arquivos dessas US (`backend/test/jest-sprint3.json`): `movimentacoes.service.ts`, `operacoes.service.ts`, `estoques-minimos.service.ts`, `dashboard.service.ts` e `prisma/transacao.ts` — os dois últimos nasceram das refatorações DT-08 e DT-04 da Parte 2. Isso evita diluir o número com módulos fora do escopo.

## 2. Projeto manual (Etapa 1)

Antes de gerar qualquer teste, a equipe montou a matriz de rastreabilidade a partir do ESCOPO e da especificação da Sprint 1, sem olhar o código para decidir o resultado esperado: **49 critérios de aceitação, 129 casos de teste, 103 partições (54 válidas, 49 inválidas) e 26 valores-limite**. Sete CAs ficaram marcados como **dúvida**, porque o código implementa uma regra que o ESCOPO não escreve: data futura, estoque ou produto desativado, tipos estornáveis, motivo obrigatório no estorno, situação inicial do bem, prazo no passado e estoque desativado no empréstimo. A matriz lista 11 dúvidas no total; a equipe decidiu mantê-las como dúvida até a próxima revisão do ESCOPO.

## 3. Geração (Etapa 2)

Uma sessão nova do Claude Code (Opus 5.5), sem acesso à matriz, recebeu as US e os critérios copiados do ESCOPO, o código dos services e DTOs e um spec de exemplo. O prompt pedia partições de equivalência, valores-limite, cobertura dos critérios e um comentário `Técnica — Requisito` em cada teste (texto completo em `llm-log.md`). A resposta veio em **uma rodada**: 3 arquivos, 2.330 linhas, 179 testes, todos compilando e passando, sem edição manual (commit `0072dc7`).

## 4. Indicadores

| Indicador | v1 (LLM) | v2 (revisada) |
| --- | --- | --- |
| Testes (passando / falhando) | 179 (179 / 0) | 248 (247 / 1 esperada) |
| Cobertura de linhas | 85,71% | 95,23% |
| Cobertura de branches | 77,55% | 88,11% |
| CAs cobertos por completo | 57,1% (28/49) | 100% (49/49) |
| Partições cobertas | 81,6% (84/103) | 100% |
| Valores-limite cobertos | 76,9% (20/26) | 100% |
| Asserções triviais / sobre detalhe de implementação | 2 / 5 | 0 / 4 |
| Oráculos copiados do código | 21 (1 contradiz o ESCOPO) | 20, todos rotulados como dúvida |
| Defeitos reais encontrados | 0 | 3 confirmados + 1 suspeita |

## 5. Análise crítica

### 5.1 A LLM aplicou as técnicas funcionais?

Na forma, sim: todo teste tem o comentário pedido, e os valores-limite clássicos aparecem dos dois lados (quantidade 0/1, saída = saldo / saldo + 1, saldo = mínimo − 1 / mínimo / mínimo + 1, prazo ontem/hoje/amanhã, 2147483647/2147483648). As partições inválidas ficaram melhores que as válidas: **89,8%** das inválidas da matriz contra **74,1%** das válidas. Faltaram partições que exigem conferir um **efeito**, e não uma exceção: "saldo cresce depois da entrada" (CT-A-02), "origem 6 e destino +4" (CT-A-22), "estornar transferência com saldo" (CT-B-03).

Em alguns pontos a técnica foi aplicada só no rótulo. O teste "o mínimo é por estoque" monta o saldo com `where.estoqueId === 1 ? 4 : 4`: os dois estoques têm o mesmo saldo, então a partição "mesmo produto, saldos diferentes" (CT-E-06) não é exercitada. O limite do estorno de transferência (destino com saldo = quantidade − 1) virou "destino com 2 para quantidade 5": a partição está certa, mas o limite não.

### 5.2 Os requisitos foram cobertos?

Só **57,1%** dos CAs ficaram cobertos por completo, contra 85,7% de linhas. Cinco CAs não tinham nenhum caso: motivo do estorno (B7), produto sem mínimo fora do alerta (E3), alertas desligados no dashboard (E7), saldo isolado por estoque (F3) e saldo de patrimonial (F4). O `dashboard`, onde está a regra do CA-E7, não foi chamado por nenhum teste: depois do DT-08 ele é um arquivo próprio e aparece com **0% de cobertura** na v1 (`dashboard.service.ts`), o que torna a lacuna visível em vez de diluída no total de `operacoes`. A exceção "ou o setor dono do estoque" do ESCOPO 5.4 também ficou sem teste.

A causa é a mesma nos dois primeiros grupos: a LLM testou **o método que viu**, não o requisito. Os CAs que dependem de mais de uma chamada (registrar e depois consultar o saldo) ou de um método que não aparece com nome óbvio no prompt (dashboard) ficaram de fora.

### 5.3 Cobertura de linhas × cobertura de branches

A v1 executou 85,7% das linhas, mas 77,6% dos branches, e as duas métricas juntas ainda superestimam a cobertura de requisitos. Dois trechos mostram linha coberta com branch não coberto:

```ts
// operacoes.service.ts:88-90, em validarEdicaoDoBem — linha executada pela v1,
// lado do estoque nunca verdadeiro
if (
  SITUACOES_FINAIS.includes(bem.situacao) &&
  (mudaSituacao(bem, dto) || mudaEstoque(bem, dto))   // ← mudaEstoque nunca verdadeiro na v1
)
  throw new ConflictException('Bens baixados ou doados preservam ...');
```

O teste "não permite reativar bem BAIXADO" passa pela linha via `mudaSituacao`; o caso "bem baixado trocando de estoque" nunca foi avaliado. Em `movimentacoes.service.ts:287`, `...(busca ? { OR: [...] } : {})` executa em todo `listarSaldos`, mas a v1 nunca passou `busca`. A v2 cobre os dois.

O contrário também aconteceu: a linha de cálculo do saldo (`movimentacoes.service.ts:492-506`) aparece 100% coberta na v1, mas o teste do estorno só conferia o `where` (`estorno: { is: null }`) passado ao Prisma. Como o mock ignorava esse `where`, a cobertura subia sem que o comportamento "estornada não conta" fosse verificado.

### 5.4 De onde vieram os oráculos?

Este foi o problema mais sério. **21 testes** da v1 têm o resultado esperado copiado do código, e o comentário `Requisito:` deles cita uma seção do ESCOPO que não traz a regra. Exemplo: "recusa data no futuro — Requisito: MVP-06 / ESCOPO 5.3 (data)". O §5.3 só pede "data". Quase todos batem com as dúvidas da matriz; a diferença é que a LLM transformou a dúvida em requisito sem avisar.

Um deles **contradiz** o requisito:

```ts
it('buscarSaldo recusa produto patrimonial', async () => {
  // Técnica: partição (inválida: PATRIMONIAL) — Requisito: ESCOPO 5.2 (patrimonial conta bens)
  ...
  await expect(service.buscarSaldo(1, 5, usuario)).rejects.toBeInstanceOf(BadRequestException);
});
```

O §5.2 diz que o saldo de PATRIMONIAL é "a quantidade de Bem daquele produto naquele estoque, separado por situação". O teste cita a própria seção que contradiz e **passa**, porque o código responde 400. Com oráculos assim, uma suíte 100% verde não encontra nenhum defeito (0 na v1).

## 6. Melhorias da v2

A v2 (`backend/test/v2/`) parte da v1 e registra cada mudança na coluna "Coberto pela v2?" da matriz:

1. **Correções na v1 (5 testes).** Removidos o teste do `where` do estorno e o do saldo de patrimonial (oráculo invertido). As duas asserções `toBeDefined()` passaram a conferir o prazo gravado; a do fuso agora confere que o prazo padrão parte do dia de Recife (19/11) e não do dia em UTC. O mock `? 4 : 4` virou `? 4 : 20`.
2. **Rótulos honestos.** Os 20 testes que vêm de dúvidas trazem no comentário "dúvida nº N" ou "regra do código, fora do ESCOPO".
3. **Banco em memória** (`apoio/banco-em-memoria.ts`, cerca de 300 linhas). Guarda as movimentações e responde às mesmas consultas (`groupBy`, `findFirst`, `create`) que o service faz. Com ele, 37 testes conferem o **saldo resultante**: entrada, transferência (origem e destino), estorno de entrada, saída e transferência dos dois lados do limite, isolamento por estoque, alerta e etiqueta "Baixo" pela listagem.
4. **Lacunas de operações (34 testes):** empréstimo com vários bens conferindo itens, situação e `emprestimoId`; numeração 099/100; devolução do último item; dashboard com alertas ligados e desligados; branches de concorrência (P2034, `DriverAdapterError`); e os casos CT-C-22 a CT-C-27, acrescentados em 15/11 ao investigar o D-01.

**Resultado:** 100% dos CAs, partições e limites da matriz; branches de 77,6% para 88,1% (`operacoes.service.ts`: de 87,6% para 94,9%; `dashboard.service.ts`: de 0% para 80,0%). E a v2 encontrou **três defeitos reais** que a v1 não tinha como achar. O primeiro foi este:

```ts
// operacoes.service.ts, antes da correção
if (!(dto.tombamento ?? bem.tombamento) && !(dto.numeroSerie ?? bem.numeroSerie))
  throw new BadRequestException('Informe tombamento ou número de série.');
```

O DTO aceita `tombamento: null` (`@IsOptional`). Na checagem, o `??` trocava o `null` pelo valor antigo e a edição passava; o `update` gravava `null` e o bem ficava sem identificação, violando o CA-C8 ("tombamento OU número de série é obrigatório"). O teste CT-C-17 com `null` falhava e documentou o defeito **D-01**.

Investigar esse caso pela interface revelou outros dois com a mesma raiz: o formulário envia `""` para campo limpo, e o `limparTexto` transformava `""` em `undefined`, de modo que a tela mostrava sucesso sem gravar nada (**D-02**, CT-C-23/24); e `@IsOptional()` deixava o `null` passar também nos campos `NOT NULL`, que então quebravam no Prisma como 500 em vez de 400 (**D-03**, CT-C-26/27). Os três foram corrigidos em 15/11/2026 e seus testes estão verdes; o detalhe está em `defeitos.md`. O teste CT-F-07 (saldo de patrimonial) continua falhando e documenta a suspeita S-01, que a equipe ainda decide se é defeito.

Vale registrar o que isso diz sobre a medição: o D-02 e o D-03 **não apareceriam** em nenhuma das duas suítes se o critério tivesse parado no `null` da API. Eles surgiram de perguntar "como o usuário chega aqui pela tela?" — uma pergunta que nem a LLM nem a matriz fizeram.

## 7. Conclusão

A LLM gerou em uma rodada uma suíte que compila, passa e alcança cobertura de linhas alta. Esses três números, juntos, dariam a impressão de trabalho pronto. A comparação com a matriz feita antes mostra o contrário: 43% dos CAs incompletos, testes que verificam como o Prisma foi chamado e oráculos lidos do código. Por isso a suíte confirmou o comportamento atual em vez de verificá-lo, e não encontrou nenhum defeito. Também apresentou regras não escritas como requisitos do ESCOPO.

A melhoria veio de três decisões humanas, e não de pedir "mais testes": (1) ter o gabarito **antes** da geração; (2) exigir que cada teste cite o caso da matriz de onde vem o resultado; (3) trocar mocks que devolvem resultado pronto por um falso com estado, que permite conferir efeitos. Com isso, a v2 chegou a 100% dos CAs e encontrou três defeitos reais. A LLM é útil para escrever os testes, mas o resultado esperado de cada um precisa vir do requisito, conferido por uma pessoa.

**Em que situações a equipe usaria uma LLM para gerar testes.** A conclusão não é "não usar": a v1 entregou em uma rodada 2.330 linhas que compilam e passam, trabalho que levaria dias à mão. Usaríamos:

- **Para o primeiro rascunho de um módulo que já tem a matriz pronta.** É onde o ganho é maior e o risco é menor: o gabarito existe, então a revisão vira conferir teste contra caso, não inventar o esperado.
- **Para arrastar casos repetitivos** — `it.each` de enum, validações de DTO, limites numéricos. A LLM não erra a mecânica e cobre as combinações sem cansar.
- **Para apontar branches esquecidos**, dando o relatório de cobertura e pedindo testes para as linhas vermelhas. Aqui o oráculo ainda tem que vir de uma pessoa, mas achar o buraco é trabalho que ela faz bem.

Não usaríamos, sem revisão linha a linha:

- **Quando o requisito não está escrito.** Foi exatamente o que produziu os 21 oráculos copiados do código: diante da lacuna, a LLM preenche com o que o código faz e apresenta isso como requisito.
- **Para testar regra de negócio que depende de estado acumulado** (saldo após estorno, numeração de termo). A LLM escreveu mocks que devolvem resultado pronto, e a cobertura subiu sem verificar comportamento nenhum.
- **Como critério de pronto.** Suíte verde com cobertura alta foi, neste projeto, o cenário em que havia três defeitos no código.

A regra que a equipe leva para as próximas sprints: **a LLM escreve o teste, a matriz decide o resultado esperado, e uma pessoa confere a ligação entre os dois.**

---

**Apêndice A** — Log de interação com a LLM: `docs/testes/llm-log.md`.
**Apêndice B** — Matriz de rastreabilidade com as colunas v1 e v2: `docs/testes/matriz-rastreabilidade.md`.
