# Defeitos — Sprint 3

> Defeitos reais encontrados pelas suítes de teste. Cada item confirmado vira um item de backlog.
> Oráculo: `docs/ESCOPO.md` e `docs/referencias/Sprint1_GERINFRA.md`.

## Suíte v1 (LLM) — execução em 14/11/2026

A v1 rodou com **179 testes, 179 passando e 0 falhando**. Como nenhum teste falhou, a execução da v1 **não revelou nenhum defeito**.

| ID | Local | Requisito | Comportamento esperado | Comportamento atual | Encontrado por | Status |
| --- | --- | --- | --- | --- | --- | --- |
| — | — | — | — | — | — | Nenhum defeito encontrado pela v1 |

## Suspeitas encontradas na inspeção (aguardam decisão da equipe)

Não vieram de teste falhando. Surgiram ao comparar a v1 com a matriz. Só viram defeito se a equipe confirmar que a regra é requisito.

| ID | Local | Requisito | Esperado pelo requisito | Comportamento atual | Como apareceu | Status |
| --- | --- | --- | --- | --- | --- | --- |
| S-01 | `movimentacoes.service.ts`, `buscarSaldo` | ESCOPO 5.2 (saldo de PATRIMONIAL); CA-F4 | Saldo de produto PATRIMONIAL = quantidade de bens daquele produto no estoque, por situação | Responde 400 ("é contado pelos bens"); a contagem só existe na tela de Bens | A v1 tem um teste **passando** que espera o 400 (oráculo copiado do código). Dúvida nº 10 da matriz | Aguardando equipe |
| S-02 | `operacoes.service.ts`, `criarEmprestimo` | ESCOPO 5.4 ("setorProprietario = GERINFRA (ou o setor dono do estoque)"); CA-D1 | Bem do setor dono do estoque também pode ser emprestado | Só aceita `setorProprietario` = GERINFRA; o estoque não tem campo de setor dono no modelo | Nenhum teste da v1 cobre a exceção. Dúvida nº 7 da matriz | Aguardando equipe |
