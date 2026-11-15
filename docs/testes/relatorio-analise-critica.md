# Relatório de análise crítica — suíte de testes gerada por LLM

> Sprint 3, Parte 1 · Sistema de estoque e empréstimos da GERINFRA/CIn-UFPE · rascunho de 14/11/2026 para revisão da equipe.
> Arquivos de apoio: `matriz-rastreabilidade.md`, `indicadores.md`, `defeitos.md`, `llm-log.md` e os relatórios de cobertura em `relatorios/v1` e `relatorios/v2`.

## 1. Contexto

O backend é NestJS + Prisma (PostgreSQL). Os testes são unitários (Jest 30 + ts-jest), com o `PrismaService` substituído por mocks, no mesmo padrão dos `*.spec.ts` que o projeto já tinha. Foram escolhidas 6 user stories com regras de faixa, estado e decisão:

| US | Requisito | Service |
| --- | --- | --- |
| US-A | MVP-06 Entrada, saída, contagem e transferência | `movimentacoes.service.ts` |
| US-B | Estorno de movimentação (ESCOPO 5.2) | `movimentacoes.service.ts` |
| US-C | MVP-05 Bens patrimoniais | `operacoes.service.ts` |
| US-D | MVP-08 Empréstimo e devolução | `operacoes.service.ts` |
| US-E | MVP-10 Alerta de estoque baixo | `movimentacoes`, `estoques-minimos`, `operacoes` (dashboard) |
| US-F | MVP-07 Saldo por estoque | `movimentacoes.service.ts` |

A cobertura de código é medida só nesses três services (`backend/test/jest-sprint3.json`), para não diluir o número com módulos fora do escopo.

## 2. Projeto manual (Etapa 1)

Antes de gerar qualquer teste, a equipe montou a matriz de rastreabilidade a partir do ESCOPO e da especificação da Sprint 1, sem olhar o código para decidir o resultado esperado: **49 critérios de aceitação, 129 casos de teste, 103 partições (54 válidas, 49 inválidas) e 26 valores-limite**. Sete CAs ficaram marcados como **dúvida**, porque o código implementa uma regra que o ESCOPO não escreve: data futura, estoque ou produto desativado, tipos estornáveis, motivo obrigatório no estorno, situação inicial do bem, prazo no passado e estoque desativado no empréstimo. A matriz lista 11 dúvidas no total; a equipe decidiu mantê-las como dúvida até a próxima revisão do ESCOPO.

## 3. Geração (Etapa 2)

Uma sessão nova do Claude Code (Opus 5.5), sem acesso à matriz, recebeu as US e os critérios copiados do ESCOPO, o código dos services e DTOs e um spec de exemplo. O prompt pedia partições de equivalência, valores-limite, cobertura dos critérios e um comentário `Técnica — Requisito` em cada teste (texto completo em `llm-log.md`). A resposta veio em **uma rodada**: 3 arquivos, 2.330 linhas, 179 testes, todos compilando e passando, sem edição manual (commit `0072dc7`).

## 4. Indicadores

| Indicador | v1 (LLM) | v2 (revisada) |
| --- | --- | --- |
| Testes (passando / falhando) | 179 (179 / 0) | 242 (240 / 2 esperadas) |
| Cobertura de linhas | 87,46% | 94,80% |
| Cobertura de branches | 80,53% | 88,59% |
| CAs cobertos por completo | 57,1% (28/49) | 100% (49/49) |
| Partições cobertas | 81,6% (84/103) | 100% |
| Valores-limite cobertos | 76,9% (20/26) | 100% |
| Asserções triviais / sobre detalhe de implementação | 2 / 5 | 0 / 4 |
| Oráculos copiados do código | 21 (1 contradiz o ESCOPO) | 20, todos rotulados como dúvida |
| Defeitos reais encontrados | 0 | 1 confirmado + 1 suspeita |

## 5. Análise crítica

### 5.1 A LLM aplicou as técnicas funcionais?

Na forma, sim: todo teste tem o comentário pedido, e os valores-limite clássicos aparecem dos dois lados (quantidade 0/1, saída = saldo / saldo + 1, saldo = mínimo − 1 / mínimo / mínimo + 1, prazo ontem/hoje/amanhã, 2147483647/2147483648). As partições inválidas ficaram melhores que as válidas: **89,8%** das inválidas da matriz contra **74,1%** das válidas. Faltaram partições que exigem conferir um **efeito**, e não uma exceção: "saldo cresce depois da entrada" (CT-A-02), "origem 6 e destino +4" (CT-A-22), "estornar transferência com saldo" (CT-B-03).

Em alguns pontos a técnica foi aplicada só no rótulo. O teste "o mínimo é por estoque" monta o saldo com `where.estoqueId === 1 ? 4 : 4`: os dois estoques têm o mesmo saldo, então a partição "mesmo produto, saldos diferentes" (CT-E-06) não é exercitada. O limite do estorno de transferência (destino com saldo = quantidade − 1) virou "destino com 2 para quantidade 5": a partição está certa, mas o limite não.

### 5.2 Os requisitos foram cobertos?

Só **57,1%** dos CAs ficaram cobertos por completo, contra 87,5% de linhas. Cinco CAs não tinham nenhum caso: motivo do estorno (B7), produto sem mínimo fora do alerta (E3), alertas desligados no dashboard (E7), saldo isolado por estoque (F3) e saldo de patrimonial (F4). O `dashboard`, onde está a regra do CA-E7, não foi chamado por nenhum teste (`operacoes.service.ts:470-517`). A exceção "ou o setor dono do estoque" do ESCOPO 5.4 também ficou sem teste.

A causa é a mesma nos dois primeiros grupos: a LLM testou **o método que viu**, não o requisito. Os CAs que dependem de mais de uma chamada (registrar e depois consultar o saldo) ou de um método que não aparece com nome óbvio no prompt (dashboard) ficaram de fora.

### 5.3 Cobertura de linhas × cobertura de branches

A v1 executou 87,5% das linhas, mas 80,5% dos branches, e as duas métricas juntas ainda superestimam a cobertura de requisitos. Dois trechos mostram linha coberta com branch não coberto:

```ts
// operacoes.service.ts:175-182 — linha executada pela v1, lado do estoque nunca verdadeiro
if (
  ['BAIXADO', 'DOADO'].includes(bem.situacao) &&
  ((dto.situacao && dto.situacao !== bem.situacao) ||
    (dto.estoqueId && dto.estoqueId !== bem.estoqueId))   // ← nunca verdadeiro na v1
)
  throw new ConflictException('Bens baixados ou doados preservam ...');
```

O teste "não permite reativar bem BAIXADO" passa pela linha via `dto.situacao`; o caso "bem baixado trocando de estoque" nunca foi avaliado. Em `movimentacoes.service.ts:286`, `...(busca ? { OR: [...] } : {})` executa em todo `listarSaldos`, mas a v1 nunca passou `busca`. A v2 cobre os dois.

O contrário também aconteceu: a linha de cálculo do saldo (`movimentacoes.service.ts:491-505`) aparece 100% coberta na v1, mas o teste do estorno só conferia o `where` (`estorno: { is: null }`) passado ao Prisma. Como o mock ignorava esse `where`, a cobertura subia sem que o comportamento "estornada não conta" fosse verificado.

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
4. **Lacunas de operações (28 testes):** empréstimo com vários bens conferindo itens, situação e `emprestimoId`; numeração 099/100; devolução do último item; dashboard com alertas ligados e desligados; e branches de concorrência (P2034, `DriverAdapterError`).

**Resultado:** 100% dos CAs, partições e limites da matriz; branches de 80,5% para 88,6% (`operacoes.service.ts`: de 82,6% para 94,2%). E a v2 encontrou um **defeito real** que a v1 não tinha como achar:

```ts
// operacoes.service.ts:191-195
if (!(dto.tombamento ?? bem.tombamento) && !(dto.numeroSerie ?? bem.numeroSerie))
  throw new BadRequestException('Informe tombamento ou número de série.');
```

O DTO aceita `tombamento: null` (`@IsOptional`). Na checagem, o `??` troca o `null` pelo valor antigo e a edição passa; o `update` grava `null` e o bem fica sem identificação, violando o CA-C8 ("tombamento OU número de série é obrigatório"). O teste CT-C-17 com `null` falha e documenta o defeito D-01. O teste CT-F-07 (saldo de patrimonial) também falha e documenta a suspeita S-01, que a equipe ainda decide se é defeito.

## 7. Conclusão

A LLM gerou em uma rodada uma suíte que compila, passa e alcança cobertura de linhas alta. Esses três números, juntos, dariam a impressão de trabalho pronto. A comparação com a matriz feita antes mostra o contrário: 43% dos CAs incompletos, testes que verificam como o Prisma foi chamado e oráculos lidos do código. Por isso a suíte confirmou o comportamento atual em vez de verificá-lo, e não encontrou nenhum defeito. Também apresentou regras não escritas como requisitos do ESCOPO.

A melhoria veio de três decisões humanas, e não de pedir "mais testes": (1) ter o gabarito **antes** da geração; (2) exigir que cada teste cite o caso da matriz de onde vem o resultado; (3) trocar mocks que devolvem resultado pronto por um falso com estado, que permite conferir efeitos. Com isso, a v2 chegou a 100% dos CAs e encontrou um defeito real. A LLM é útil para escrever os testes, mas o resultado esperado de cada um precisa vir do requisito, conferido por uma pessoa.

---

**Apêndice A** — Log de interação com a LLM: `docs/testes/llm-log.md`.
**Apêndice B** — Matriz de rastreabilidade com as colunas v1 e v2: `docs/testes/matriz-rastreabilidade.md`.
