# Defeitos — Sprint 3

> Defeitos reais encontrados pelas suítes de teste. Cada item confirmado vira um item de backlog.
> Oráculo: `docs/ESCOPO.md` e `docs/referencias/Sprint1_GERINFRA.md`.

## Suíte v1 (LLM) — execução em 14/11/2026

A v1 rodou com **179 testes, 179 passando e 0 falhando**. Como nenhum teste falhou, a execução da v1 **não revelou nenhum defeito**.

## Suíte v2 (revisada) — execução em 14/11/2026

A v2 rodou com **242 testes, 240 passando e 2 falhando**. As duas falhas vêm de testes cujo resultado esperado sai do requisito. Nos dois casos, o código diverge do requisito.

> **Atualização de 15/11/2026.** Ao investigar o D-01 apareceram mais dois defeitos com a mesma raiz (D-02 e D-03), e os três foram corrigidos. A v2 ganhou os casos CT-C-22 a CT-C-27 e passou a **248 testes, 247 passando e 1 falhando** — resta só o CT-F-07, que depende da decisão de requisito do S-01.

| ID | Local | Requisito | Comportamento esperado | Comportamento atual | Encontrado por | Status |
| --- | --- | --- | --- | --- | --- | --- |
| D-01 | `operacoes.service.ts`, `validarEdicaoDoBem` | ESCOPO 4 ("tombamento OU número de série é obrigatório"); CA-C8 | Edição que deixa o bem sem tombamento e sem número de série é recusada (400) | Com `{ "tombamento": null }` num bem que só tem tombamento, a checagem `!(dto.tombamento ?? bem.tombamento)` troca o `null` pelo valor antigo e passa. O `update` grava `tombamento: null` e o bem fica sem identificação. O DTO aceita `null` porque o campo é `@IsOptional()` | v2: `operacoes.lacunas.spec.ts`, testes CT-C-17, CT-C-22 e CT-C-25 | **Corrigido** em 15/11/2026, commit `33ec370` |
| D-02 | `operacoes.dto.ts`, `tombamento` e `numeroSerie` | ESCOPO 4; CA-C8 | O usuário consegue limpar o tombamento ou o número de série pela tela, desde que sobre um dos dois | O formulário envia `Record<string, string>`, então campo limpo chega como `""`. O `limparTexto` transformava `""` em `undefined`, o Prisma ignorava o campo e a tela mostrava sucesso **sem gravar nada**. Na prática era impossível apagar esses dois campos pela interface | v2: `operacoes.lacunas.spec.ts`, testes CT-C-23 e CT-C-24. Apareceu ao reproduzir o D-01 pelo caminho da tela | **Corrigido** em 15/11/2026, commit `33ec370` |
| D-03 | `operacoes.dto.ts`, `AtualizarBemDto` | Modelo de dados (colunas NOT NULL); ESCOPO 11 (erros claros) | `null` em `produtoId`, `estoqueId`, `situacao` ou `setorProprietario` é recusado com 400 | `@IsOptional()` pula a validação para `null` e para `undefined`, e o `PartialType` aplica esse decorator em todo campo herdado. O `null` atravessava o DTO e só quebrava no Prisma, como `PrismaClientValidationError` — tipo que o `PrismaErrosFilter` não trata, virando **500** | v2: `operacoes.lacunas.spec.ts`, testes CT-C-26 e CT-C-27. Mesma raiz do D-01, achado na mesma investigação | **Corrigido** em 15/11/2026, commit `ceaa4fd` |
| S-01 | `movimentacoes.service.ts`, `buscarSaldo` e `listarSaldos` | ESCOPO 5.2 (saldo de PATRIMONIAL); CA-F4 | Saldo de produto PATRIMONIAL = quantidade de bens daquele produto no estoque, por situação | Consulta individual e listagem contam os bens e retornam `porSituacao`; relatório exibe a separação | CT-F-07, teste da listagem na v2 e `saldos-patrimoniais.e2e-spec.ts` | **Corrigido** conforme instrução do usuário; a suíte v1 congelada mantém a expectativa histórica de 400 |

> **Correção do S-01.** Os números de 247 passando/1 falhando acima registram a medição anterior à correção. A consulta de patrimônio passa a cumprir o ESCOPO 5.2; o CT-F-07 deixa de ser uma falha esperada. Não foram tratados S-02 nem os outros itens do passo 6.

### Como os três foram corrigidos

A raiz é a mesma nos três: **`@IsOptional()` trata `null` e `undefined` como a mesma coisa**, e o service repassava o DTO inteiro para o `update` do Prisma. Daí os três sintomas: campo anulável gravado como `null` sem validação (D-01), campo que a tela não conseguia limpar (D-02) e coluna NOT NULL quebrando no banco em vez de no DTO (D-03).

1. `valorFinal(bem, dto, campo)` usa `campo in dto` no lugar do `??`, separando "não veio no corpo" de "veio para ser apagado";
2. `limparTextoAnulavel` faz `""` virar `null` em `tombamento` e `numeroSerie`, para que o que a tela envia e o que a API aceita signifiquem a mesma coisa;
3. `AtualizarBemDto` sobrescreve os quatro campos NOT NULL com `@ValidateIf(valor !== undefined)`, mantendo "ausente = não mexer" e mandando o `null` para a validação herdada.

A v1 continua em **179/179** depois da correção: nenhum teste dela dependia do comportamento defeituoso.

## Suspeitas sem teste

| ID | Local | Requisito | Esperado pelo requisito | Comportamento atual | Como apareceu | Status |
| --- | --- | --- | --- | --- | --- | --- |
| S-02 | `operacoes.service.ts`, `criarEmprestimo` | ESCOPO 5.4 ("setorProprietario = GERINFRA (ou o setor dono do estoque)"); CA-D1 | Bem do setor dono do estoque também pode ser emprestado | Só aceita `setorProprietario` = GERINFRA; o estoque não tem campo de setor dono no modelo | Nenhum teste da v1 cobre a exceção, e a v2 também não tem caso para ela: o modelo não tem o dado. Dúvida nº 7 da matriz | Aguardando equipe |
