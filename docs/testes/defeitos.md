# Defeitos — Sprint 3

> Defeitos reais encontrados pelas suítes de teste. Cada item confirmado vira um item de backlog.
> Oráculo: `docs/ESCOPO.md` e `docs/referencias/Sprint1_GERINFRA.md`.

## Suíte v1 (LLM) — execução em 14/11/2026

A v1 rodou com **179 testes, 179 passando e 0 falhando**. Como nenhum teste falhou, a execução da v1 **não revelou nenhum defeito**.

## Suíte v2 (revisada) — execução em 14/11/2026

A v2 rodou com **242 testes, 240 passando e 2 falhando**. As duas falhas vêm de testes cujo resultado esperado sai do requisito. Nos dois casos, o código diverge do requisito.

| ID | Local | Requisito | Comportamento esperado | Comportamento atual | Encontrado por | Status |
| --- | --- | --- | --- | --- | --- | --- |
| D-01 | `operacoes.service.ts`, `atualizarBem` (linhas 191–195) | ESCOPO 4 ("tombamento OU número de série é obrigatório"); CA-C8 | Edição que deixa o bem sem tombamento e sem número de série é recusada (400) | Com `{ "tombamento": null }` num bem que só tem tombamento, a checagem `!(dto.tombamento ?? bem.tombamento)` troca o `null` pelo valor antigo e passa. O `update` grava `tombamento: null` e o bem fica sem identificação. O DTO aceita `null` porque o campo é `@IsOptional()` | v2: `operacoes.lacunas.spec.ts`, teste CT-C-17 (falha) | **Confirmado** — backlog |
| S-01 | `movimentacoes.service.ts`, `buscarSaldo` (linhas 336–341) | ESCOPO 5.2 (saldo de PATRIMONIAL); CA-F4 | Saldo de produto PATRIMONIAL = quantidade de bens daquele produto no estoque, por situação | Responde 400 ("é contado pelos bens"); a contagem só existe na tela de Bens | v2: `movimentacoes.estado.spec.ts`, teste CT-F-07 (falha). Na v1 havia um teste **passando** que esperava o 400 | Suspeita — dúvida nº 10, aguarda a equipe decidir se é defeito ou decisão de projeto |

Correção sugerida para D-01: na checagem, usar o valor de `dto` sempre que a chave vier no corpo (`'tombamento' in dto ? dto.tombamento : bem.tombamento`), ou converter `null` em "não informado" no DTO. Não foi corrigido nesta sprint: a Parte 2 trata de refatoração (sem mudar comportamento).

## Suspeitas sem teste

| ID | Local | Requisito | Esperado pelo requisito | Comportamento atual | Como apareceu | Status |
| --- | --- | --- | --- | --- | --- | --- |
| S-02 | `operacoes.service.ts`, `criarEmprestimo` | ESCOPO 5.4 ("setorProprietario = GERINFRA (ou o setor dono do estoque)"); CA-D1 | Bem do setor dono do estoque também pode ser emprestado | Só aceita `setorProprietario` = GERINFRA; o estoque não tem campo de setor dono no modelo | Nenhum teste da v1 cobre a exceção, e a v2 também não tem caso para ela: o modelo não tem o dado. Dúvida nº 7 da matriz | Aguardando equipe |
