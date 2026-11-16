# Matriz de rastreabilidade — Sprint 3, Etapa 1 (projeto manual)

> Gabarito feito **antes** da geração da suíte pela LLM. Não mostrar este arquivo à LLM na Etapa 2.
> O resultado esperado vem do requisito (`docs/ESCOPO.md` e `docs/referencias/Sprint1_GERINFRA.md`), não do código.
> Casos marcados com **(dúvida)** dependem de uma regra que o requisito não fixa. Ver a seção "Dúvidas para a equipe" no fim.

## Totais

| Item | Total |
| --- | --- |
| User stories selecionadas | 6 |
| Critérios de aceitação (CAs) | 49 |
| Casos de teste esperados | 129 |
| Partições (válidas + inválidas) | 103 (54 válidas, 49 inválidas) |
| Valores-limite | 26 |
| CAs marcados como dúvida | 7 |

> Os números acima são o **projeto manual da Etapa 1**, commitado em `7d564b7`, antes de qualquer geração — e é contra eles que a cobertura da v1 é medida nas duas tabelas seguintes.
>
> Em 15/11/2026, ao investigar o defeito D-01, foram acrescentados **6 casos** ao CA-C8 e ao modelo de dados (CT-C-22 a CT-C-27: 4 partições inválidas, 1 válida e 1 valor-limite). Eles **não** fazem parte do projeto manual e por isso ficam fora das contagens de 129/103/26; estão marcados com a data na coluna da v2 e todos já têm teste na v2. Com eles, a matriz tem hoje 135 casos.

### Cobertura da matriz pela v1 (inspeção da Etapa 3)

| Item | Sim | Parcial | Não | % Sim |
| --- | --- | --- | --- | --- |
| Casos de teste | 104 | 23 | 12 | 80,6% (104/129) |
| Partições válidas | 40 | 6 | 8 | 74,1% (40/54) |
| Partições inválidas | 44 | 2 | 3 | 89,8% (44/49) |
| Valores-limite | 20 | 5 | 1 | 76,9% (20/26) |
| CAs (todos os casos "Sim") | 28 | 16 | 5 | 57,1% (28/49) |

CAs sem nenhum caso coberto: CA-B7, CA-E3, CA-E7, CA-F3 e CA-F4. "Parcial" = o teste exercita a partição, mas não confere o resultado esperado aqui ou não usa o valor-limite. Detalhes em `indicadores.md`.

### Cobertura da matriz pela v2 (Etapa 4)

| Item | Sim | % |
| --- | --- | --- |
| Casos de teste | 129 | 100% |
| Partições (válidas + inválidas) | 103 | 100% |
| Valores-limite | 26 | 100% |
| CAs | 49 | 100% |

A meta mínima da Etapa 4 é medida contra o projeto manual: **100% dos 129 casos, das 103 partições, dos 26 limites e dos 49 CAs**. Os 6 casos acrescentados em 15/11 (CT-C-22 a CT-C-27) também estão cobertos pela v2, mas entram como acréscimo, não como parte da meta.

Na coluna v2, "Sim (v1)" quer dizer que o teste da v1 foi mantido como está. As outras entradas dizem o que a v2 acrescentou ou corrigiu e em qual arquivo. O CT-F-07 falhava por causa do S-01 e passa com a correção do saldo patrimonial por situação. O CT-C-17 também falhava, pelo defeito D-01, e passou a verde com a correção de 15/11/2026; os casos CT-C-22 a CT-C-27 foram acrescentados na mesma investigação. Ver `defeitos.md`. As contagens originais abaixo permanecem como registro do projeto manual.

Como contar: cada linha da tabela é um caso de teste. A coluna "Partição ou limite" começa com **PV** (partição válida), **PI** (partição inválida) ou **L** (valor-limite). Uma linha **L** é uma fronteira; quando ela traz os dois lados (ex.: `L: 0 | 1`), o caso de teste verifica os dois valores. Linhas do mesmo CA contam o CA uma vez.

**Nível do teste.** As validações de formato (quantidade ≥ 1, mínimo ≥ 0, campos obrigatórios do corpo) ficam nos DTOs (`class-validator`) e não no service. Esses casos estão marcados com `[DTO]` e são testados validando o DTO, como em `src/modules/produtos/dto/produto.dto.spec.ts`. Os demais são testes do service com o `PrismaService` mockado.

**Escopo de cobertura** (`backend/test/jest-sprint3.json`): `movimentacoes.service.ts`, `operacoes.service.ts` e `estoques-minimos.service.ts`.

## User stories selecionadas

| ID | User story | Requisitos de origem | Código principal |
| --- | --- | --- | --- |
| US-A | MVP-06 Registro de entrada, saída, contagem e transferência | RF08, RF10, RF12, RF13; ESCOPO §4, §5.2, §5.3 | `movimentacoes.service.ts` (`registrarEntrada`, `registrarSaida`, `registrarContagem`, `registrarTransferencia`) |
| US-B | Estorno de movimentação | ESCOPO §5.2, §5.3 | `movimentacoes.service.ts` (`estornar`) |
| US-C | MVP-05 Bens patrimoniais | RF01–RF04, RF15; ESCOPO §4, §5.3 | `operacoes.service.ts` (`criarBem`, `atualizarBem`) |
| US-D | MVP-08 Empréstimo e devolução | RF06, RF07; ESCOPO §4, §5.4 | `operacoes.service.ts` (`criarEmprestimo`, `devolver`, `listarEmprestimos`) |
| US-E | MVP-10 Alerta de estoque baixo | RF14; ESCOPO §4, §5.6, §7 | `movimentacoes.service.ts` (`listarAlertas`, `listarSaldos`), `estoques-minimos.service.ts`, `operacoes.service.ts` (`dashboard`) |
| US-F | MVP-07 Saldo por estoque | RF09; ESCOPO §5.2 | `movimentacoes.service.ts` (`buscarSaldo`, `calcularSaldo`) |

## Critérios de aceitação

### US-A — Movimentações de consumo (MVP-06)

- **CA-A1** Dado um produto de consumo ativo e um estoque ativo, quando o gestor registra uma ENTRADA, então a movimentação é gravada com tipo ENTRADA, quantidade e usuário, e o saldo aumenta nessa quantidade (§5.3, §11 Auditoria).
- **CA-A2** Dada qualquer movimentação, quando a quantidade não for um inteiro maior que zero, então o registro é recusado (§4: "quantidade (>0)").
- **CA-A3** Dado um produto da categoria Água mineral, quando a ENTRADA vier sem nota fiscal ou sem fornecedor, então ela é recusada; nas outras categorias os dois campos são opcionais (§5.3, RF08).
- **CA-A4** Dado um saldo S, quando o gestor registra uma SAÍDA de quantidade Q > S, então ela é recusada; com Q ≤ S ela é aceita (§5.2).
- **CA-A5** Dado um saldo S, quando o gestor registra uma contagem física com quantidade contada C, então o sistema grava uma movimentação AJUSTE_CONTAGEM com C e a diferença C − S, sem confundi-la com entrada (§5.3, RF13).
- **CA-A6** Quando o gestor registra uma TRANSFERÊNCIA, então a quantidade sai do estoque de origem e entra no de destino, que deve ser outro estoque (§5.3).
- **CA-A7** Dado um saldo S na origem, quando a transferência tiver quantidade Q > S, então ela é recusada (§5.2: saldo nunca negativo).
- **CA-A8** Dado um produto PATRIMONIAL, quando se tenta movimentá-lo por quantidade, então o registro é recusado: bens se movimentam pelo cadastro do bem e pelo empréstimo (§5.2, §5.3).
- **CA-A9 (dúvida)** Quando a data informada da movimentação for no futuro, então o registro é recusado; sem data, vale o momento atual.
- **CA-A10 (dúvida)** Dado um estoque ou produto desativado, quando se tenta registrar uma movimentação, então ela é recusada.

### US-B — Estorno (ESCOPO §5.2)

- **CA-B1** Quando o gestor estorna uma movimentação, então é criada uma movimentação ESTORNO que referencia a original, e a original não é alterada nem apagada (§5.2).
- **CA-B2** Dada uma movimentação estornada, quando o saldo é calculado, então ela deixa de contar (§5.2: "considerando ... ESTORNOS").
- **CA-B3** Dada uma movimentação já estornada, quando se tenta estorná-la de novo, então o pedido é recusado.
- **CA-B4** Quando o estorno deixaria o saldo negativo (por exemplo, estornar uma entrada já consumida), então ele é recusado (§5.2).
- **CA-B5** Dada uma movimentação de bem patrimonial (EMPRESTIMO, DEVOLUCAO, BAIXA ou entrada de bem), quando se tenta estorná-la por aqui, então o pedido é recusado: ela é gerada pelo módulo de bens ou de empréstimos (§5.3).
- **CA-B6 (dúvida)** Contagem e estorno não podem ser estornados, e uma contagem registrada depois da movimentação impede o estorno dela.
- **CA-B7 (dúvida)** O estorno exige um motivo preenchido.

### US-C — Bens patrimoniais (MVP-05)

- **CA-C1** Quando o gestor cadastra um bem, então o tombamento **ou** o número de série é obrigatório; um dos dois basta (§4).
- **CA-C2** Quando o produto informado não é PATRIMONIAL, então o cadastro do bem é recusado (§4: bens são unidades de produtos PATRIMONIAL).
- **CA-C3** Quando o setor proprietário não é informado, então o bem fica com setor "GERINFRA" (§4).
- **CA-C4** Quando um bem da GERINFRA é cadastrado, então é gerada uma movimentação ENTRADA para ele (§5.3: "ENTRADA cria o Bem").
- **CA-C5** Dado um bem de outro setor (setor ≠ GERINFRA), quando se tenta transferi-lo de estoque ou mudar sua situação, então a operação é recusada (RF15, §4).
- **CA-C6** Quando a edição tenta colocar o bem em situação EMPRESTADO, então ela é recusada: só o módulo de empréstimo empresta (§5.3).
- **CA-C7** Quando a situação de um bem passa a BAIXADO, então é gerada uma movimentação BAIXA (§5.3).
- **CA-C8** Quando a edição deixa o bem sem tombamento e sem número de série, então ela é recusada (§4).
- **CA-C9** Quando a edição muda o estoque de um bem da GERINFRA, então é gerada uma movimentação TRANSFERENCIA de quantidade 1 da origem para o destino (§5.3).
- **CA-C10 (dúvida)** No cadastro, a situação inicial só pode ser DISPONIVEL ou EM_USO.

### US-D — Empréstimo e devolução (MVP-08)

- **CA-D1** Só se emprestam bens com situação DISPONIVEL e setor GERINFRA que estejam no estoque do empréstimo; caso contrário, o empréstimo é recusado (§5.4, RF15).
- **CA-D2** Ao criar o empréstimo, então cada bem passa a EMPRESTADO e é criada uma movimentação EMPRESTIMO por bem; um termo pode ter vários bens (§4, §5.4).
- **CA-D3** O número do termo é sequencial por ano, no formato `NNN/AAAA` (§4; numeração adotada em `docs/APRESENTACAO.md`).
- **CA-D4** Sem prazo informado, então o prazo é hoje + prazo padrão (7 dias, configurável) (§5.4).
- **CA-D5** Prazo nulo ("INDEFINIDO") só é aceito para tomador SERVIDOR (§4).
- **CA-D6 (dúvida)** O prazo informado deve ser uma data válida a partir de hoje.
- **CA-D7** O tomador precisa ter os campos obrigatórios do seu tipo: ALUNO (nome, CPF, curso, telefone, e-mail); SERVIDOR (nome, SIAPE, lotação, cargo); CELETISTA/TERCEIRIZADO (nome, CPF, lotação, cargo, e-mail) (§4).
- **CA-D8** A devolução pode ser parcial: os itens devolvidos voltam a DISPONIVEL, recebem uma movimentação DEVOLUCAO e o estado do bem; o empréstimo fica DEVOLVIDO_PARCIAL até o último item e então DEVOLVIDO (§4, §5.4).
- **CA-D9** Dado um item já devolvido, quando se tenta devolvê-lo de novo, então o pedido é recusado.
- **CA-D10** "Em atraso" é calculado: status ≠ DEVOLVIDO **e** prazo < hoje; prazo INDEFINIDO nunca atrasa (§4, RF07).
- **CA-D11 (dúvida)** Estoque desativado não recebe empréstimos.

### US-E — Alerta de estoque baixo (MVP-10)

- **CA-E1** Quando o saldo de um produto num estoque fica **≤** mínimo, então ele aparece nos alertas; com saldo > mínimo, não aparece (§5.6).
- **CA-E2** O mínimo é por estoque: o mesmo produto pode estar em alerta num estoque e não em outro (§4, RF14).
- **CA-E3** Produto sem mínimo configurado no estoque não gera alerta (§5.6).
- **CA-E4** Produto com mínimo configurado e nunca movimentado (saldo 0) aparece no alerta (§5.6, já que 0 ≤ mínimo).
- **CA-E5** A listagem de saldos marca o produto com a etiqueta "Baixo" (`estoqueBaixo`) pela mesma regra (§5.6).
- **CA-E6** O mínimo é um inteiro ≥ 0 (§4).
- **CA-E7** Com os alertas desligados em Configurações, o dashboard não mostra alertas (§7).

### US-F — Saldo por estoque (MVP-07)

- **CA-F1** Saldo de consumo = ENTRADAS + TRANSFERÊNCIAS recebidas − SAÍDAS − TRANSFERÊNCIAS enviadas − BAIXAS ± AJUSTES, ignorando as movimentações estornadas (§5.2).
- **CA-F2** Produto nunca movimentado no estoque tem saldo 0 (§5.2: saldo calculado a partir das movimentações).
- **CA-F3** O saldo é por estoque: movimentações de outro estoque não entram (§5.2, RF09).
- **CA-F4** Saldo de produto PATRIMONIAL = quantidade de bens daquele produto no estoque, por situação (§5.2).

## Matriz

| Requisito / CA | Variável | Partição ou limite | Caso de teste esperado | Coberto pela v1? | Coberto pela v2? |
| --- | --- | --- | --- | --- | --- |
| US-A CA-A1 | tipo da movimentação | PV: entrada de consumo válida | CT-A-01: saldo 10, entrada de 5 → grava ENTRADA com quantidade 5 e `usuarioId` do gestor | Sim | Sim (v1) |
| US-A CA-A1 | saldo após entrada | PV: saldo cresce | CT-A-02: saldo 10, entrada de 5 → saldo passa a 15 | Não — saldo após a entrada não é verificado | Sim — novo em `movimentacoes.estado.spec.ts` (saldo real depois da entrada) |
| US-A CA-A2 | quantidade | PI: zero | CT-A-03 [DTO]: quantidade 0 → DTO inválido | Sim | Sim (v1) |
| US-A CA-A2 | quantidade | L: 0 \| 1 | CT-A-04 [DTO]: quantidade 1 → DTO válido (lado válido da fronteira) | Sim | Sim (v1) |
| US-A CA-A2 | quantidade | PI: negativa | CT-A-05 [DTO]: quantidade −3 → DTO inválido | Sim | Sim (v1) |
| US-A CA-A2 | quantidade | PI: não inteira | CT-A-06 [DTO]: quantidade 2,5 → DTO inválido | Sim | Sim (v1) |
| US-A CA-A2 | quantidade | L: 2147483647 \| 2147483648 | CT-A-07 [DTO]: 2147483647 → válido; 2147483648 → inválido (limite do inteiro no banco) | Sim | Sim (v1) |
| US-A CA-A3 | categoria × nota/fornecedor | PV: água mineral com nota e fornecedor | CT-A-08: entrada de água com nota "123" e fornecedor "X" → aceita e grava os dois | Sim | Sim (v1) |
| US-A CA-A3 | nota fiscal | PI: água mineral sem nota | CT-A-09: entrada de água sem nota fiscal → recusada (400) | Sim | Sim (v1) |
| US-A CA-A3 | fornecedor | PI: água mineral sem fornecedor | CT-A-10: entrada de água sem fornecedor → recusada (400) | Sim | Sim (v1) |
| US-A CA-A3 | categoria | PV: outra categoria sem nota nem fornecedor | CT-A-11: entrada de papel A4 sem nota nem fornecedor → aceita | Sim | Sim (v1) |
| US-A CA-A3 | tipo da movimentação | PV: saída de água sem nota | CT-A-12: saída de água sem nota nem fornecedor → aceita (a exigência é só na entrada) | Sim | Sim (v1) |
| US-A CA-A4 | quantidade × saldo | PV: Q < S | CT-A-13: saldo 10, saída de 4 → aceita | Sim | Sim (v1) |
| US-A CA-A4 | quantidade × saldo | L: Q = S | CT-A-14: saldo 10, saída de 10 → aceita, saldo final 0 | Sim | Sim (v1) + novo em `movimentacoes.estado.spec.ts` confere saldo final 0 |
| US-A CA-A4 | quantidade × saldo | L: Q = S + 1 | CT-A-15: saldo 10, saída de 11 → recusada (409), nada gravado | Sim | Sim (v1) + novo em `movimentacoes.estado.spec.ts` confere que nada foi gravado |
| US-A CA-A4 | quantidade × saldo | PI: saldo zero | CT-A-16: saldo 0, saída de 1 → recusada (409) | Sim | Sim (v1) |
| US-A CA-A5 | quantidade contada × saldo | PV: C > S | CT-A-17: saldo 10, contagem 13 → AJUSTE_CONTAGEM com `quantidadeContada` 13 e quantidade +3 | Sim | Sim (v1) + novo em `movimentacoes.estado.spec.ts` confere o saldo 13 |
| US-A CA-A5 | quantidade contada × saldo | PV: C < S | CT-A-18: saldo 10, contagem 7 → quantidade −3 | Sim | Sim (v1) |
| US-A CA-A5 | quantidade contada × saldo | L: C = S | CT-A-19: saldo 10, contagem 10 → quantidade 0, contagem registrada mesmo assim | Sim | Sim (v1) + novo em `movimentacoes.estado.spec.ts` confere o saldo mantido |
| US-A CA-A5 | quantidade contada | L: 0 \| −1 | CT-A-20: contagem 0 com saldo 5 → quantidade −5 (aceita); [DTO] contagem −1 → inválida | Sim | Sim (v1) |
| US-A CA-A5 | tipo gravado | PV: contagem ≠ entrada | CT-A-21: contagem maior que o saldo → tipo AJUSTE_CONTAGEM, nunca ENTRADA (RF13) | Sim | Sim (v1) |
| US-A CA-A6 | estoque de destino | PV: destino diferente e ativo | CT-A-22: saldo 10 na origem, transferência de 4 → grava TRANSFERENCIA com `estoqueDestinoId`; origem 6, destino +4 | Parcial — grava a TRANSFERENCIA, mas não confere saldo de origem e destino | Sim — novo em `movimentacoes.estado.spec.ts` (origem 6, destino 4) |
| US-A CA-A6 | estoque de destino | PI: destino = origem | CT-A-23: destino igual à origem → recusada (400) | Sim | Sim (v1) |
| US-A CA-A6 | estoque de destino | PI: destino inexistente | CT-A-24: destino que não existe → recusada (404) | Sim | Sim (v1) |
| US-A CA-A7 | quantidade × saldo da origem | L: Q = S | CT-A-25: saldo 10, transferência de 10 → aceita | Sim | Sim (v1) + novo em `movimentacoes.estado.spec.ts` confere os dois saldos |
| US-A CA-A7 | quantidade × saldo da origem | L: Q = S + 1 | CT-A-26: saldo 10, transferência de 11 → recusada (409) | Sim | Sim (v1) |
| US-A CA-A8 | tipo de controle do produto | PI: produto PATRIMONIAL | CT-A-27: entrada, saída ou contagem de produto patrimonial → recusada (400) | Sim | Sim (v1) |
| US-A CA-A8 | produto | PI: produto inexistente | CT-A-28: produto que não existe → recusada (404) | Sim | Sim (v1) |
| US-A CA-A9 (dúvida) | data/hora | PV: sem data | CT-A-29: entrada sem `dataHora` → gravada com o momento atual | Sim | Sim (v1) |
| US-A CA-A9 (dúvida) | data/hora | PV: data passada | CT-A-30: entrada com data de ontem → aceita com essa data | Sim | Sim (v1) |
| US-A CA-A9 (dúvida) | data/hora | L: agora \| futuro próximo | CT-A-31: data = agora → aceita; data = agora + 1 min → recusada (400) | Sim (agora + 1 ms) | Sim (v1) |
| US-A CA-A10 (dúvida) | estoque | PI: estoque desativado | CT-A-32: entrada em estoque desativado → recusada (400) | Sim | Sim (v1) |
| US-A CA-A10 (dúvida) | produto | PI: produto desativado | CT-A-33: entrada de produto desativado → recusada (400) | Sim | Sim (v1) |
| US-B CA-B1 | movimentação original | PV: entrada estornável | CT-B-01: estornar uma entrada → cria ESTORNO com `movimentacaoEstornadaId` = id da original, mesma quantidade e o motivo; a original não recebe update nem delete | Sim | Sim (v1) + novo em `movimentacoes.estado.spec.ts` confere a original intacta no banco |
| US-B CA-B1 | tipo da original | PV: saída | CT-B-02: estornar uma saída → ESTORNO criado | Sim | Sim (v1) |
| US-B CA-B1 | tipo da original | PV: transferência | CT-B-03: estornar uma transferência com saldo suficiente no destino → ESTORNO criado | Não — só o caso de recusa da transferência | Sim — novo em `movimentacoes.estado.spec.ts` |
| US-B CA-B1 | movimentação original | PI: inexistente ou de outro estoque | CT-B-04: id que não existe no estoque informado → 404 | Sim (só "inexistente") | Sim (v1) + novo em `movimentacoes.estado.spec.ts` cobre "de outro estoque" |
| US-B CA-B2 | saldo | PV: estornada não conta | CT-B-05: entrada 10, saída 3 estornada → saldo 10 | Parcial — confere o `where` do Prisma, não o saldo | Sim — novo em `movimentacoes.estado.spec.ts` (substitui o teste do `where`) |
| US-B CA-B3 | estado da original | PI: já estornada | CT-B-06: segundo estorno da mesma movimentação → recusado (409) | Sim | Sim (v1) + novo em `movimentacoes.estado.spec.ts` com dois estornos reais |
| US-B CA-B4 | saldo × quantidade da entrada | L: saldo = quantidade | CT-B-07: entrada 10, saldo atual 10 → estorno aceito (saldo vai a 0) | Sim | Sim (v1) + novo em `movimentacoes.estado.spec.ts` confere saldo 0 |
| US-B CA-B4 | saldo × quantidade da entrada | L: saldo = quantidade − 1 | CT-B-08: entrada 10, saldo atual 9 → estorno recusado (409) | Sim | Sim (v1) + novo em `movimentacoes.estado.spec.ts` |
| US-B CA-B4 | saldo do destino × transferência | L: saldo do destino = quantidade − 1 | CT-B-09: transferência de 5, destino com saldo 4 → estorno recusado (409) | Parcial — destino com saldo 2 para quantidade 5; não testa o limite quantidade − 1 | Sim — novo em `movimentacoes.estado.spec.ts` (destino 4 recusa; destino 5 aceita) |
| US-B CA-B5 | origem da movimentação | PI: movimentação de bem | CT-B-10: movimentação com `bemId` → recusada (400) | Sim | Sim (v1) |
| US-B CA-B5 | tipo da original | PI: EMPRESTIMO, DEVOLUCAO ou BAIXA | CT-B-11: estornar movimentação desses tipos → recusada (400) | Sim | Sim (v1) |
| US-B CA-B6 (dúvida) | tipo da original | PI: AJUSTE_CONTAGEM | CT-B-12: estornar uma contagem → recusada (400) | Sim | Sim (v1) |
| US-B CA-B6 (dúvida) | tipo da original | PI: ESTORNO | CT-B-13: estornar um estorno → recusado (400) | Sim | Sim (v1) |
| US-B CA-B6 (dúvida) | contagem posterior | PI: há contagem depois | CT-B-14: entrada seguida de contagem do mesmo produto → estorno da entrada recusado (409) | Sim | Sim (v1) + novo em `movimentacoes.estado.spec.ts` |
| US-B CA-B6 (dúvida) | contagem posterior | PV: contagem só antes | CT-B-15: contagem seguida de entrada → estorno da entrada aceito | Não | Sim — novo em `movimentacoes.estado.spec.ts` |
| US-B CA-B7 (dúvida) | motivo | PI: vazio ou só espaços | CT-B-16 [DTO]: motivo "" ou "   " → DTO inválido | Não | Sim — novo em `movimentacoes.estado.spec.ts` (DTO) |
| US-C CA-C1 | tombamento × série | PV: só tombamento | CT-C-01: bem com tombamento e sem série → cadastrado | Sim | Sim (v1) |
| US-C CA-C1 | tombamento × série | PV: só número de série | CT-C-02: bem com série e sem tombamento → cadastrado | Sim | Sim (v1) |
| US-C CA-C1 | tombamento × série | PV: os dois | CT-C-03: bem com tombamento e série → cadastrado | Sim | Sim (v1) |
| US-C CA-C1 | tombamento × série | PI: nenhum | CT-C-04: bem sem tombamento e sem série → recusado (400) | Sim | Sim (v1) |
| US-C CA-C1 | tombamento × série | L: string vazia | CT-C-05: tombamento "" e série "" → recusado (400) | Sim (tombamento "   ") | Sim (v1) |
| US-C CA-C2 | tipo de controle do produto | PI: produto de CONSUMO | CT-C-06: bem de produto de consumo → recusado (400) | Sim | Sim (v1) |
| US-C CA-C2 | produto | PI: produto inexistente | CT-C-07: produto que não existe → recusado (404) | Sim | Sim (v1) |
| US-C CA-C3 | setor proprietário | PV: não informado | CT-C-08: cadastro sem setor → setor "GERINFRA" | Sim | Sim (v1) |
| US-C CA-C3 | setor proprietário | PV: informado | CT-C-09: setor "Gerência de Sistemas" → gravado como informado | Sim | Sim (v1) |
| US-C CA-C4 | setor proprietário | PV: GERINFRA | CT-C-10: bem da GERINFRA → movimentação ENTRADA de quantidade 1 com `bemId` | Sim | Sim (v1) |
| US-C CA-C5 | setor × operação | PI: outro setor, troca de estoque | CT-C-11: bem da Gerência de Sistemas, edição muda o estoque → recusada (400) | Sim | Sim (v1) |
| US-C CA-C5 | setor × operação | PI: outro setor, troca de situação | CT-C-12: bem da Gerência de Sistemas, edição muda a situação → recusada (400) | Sim | Sim (v1) |
| US-C CA-C5 | setor × operação | PV: outro setor, só observação | CT-C-13: bem de outro setor, edição só da observação → aceita | Sim | Sim (v1) |
| US-C CA-C6 | situação nova | PI: EMPRESTADO via edição | CT-C-14: editar situação para EMPRESTADO → recusada (400) | Sim | Sim (v1) |
| US-C CA-C7 | situação nova | PV: BAIXADO | CT-C-15: bem DISPONIVEL editado para BAIXADO → gera movimentação BAIXA | Sim | Sim (v1) + novo em `operacoes.lacunas.spec.ts` confere uma única BAIXA de quantidade 1 |
| US-C CA-C7 | situação nova | PV: outra situação | CT-C-16: bem DISPONIVEL editado para EM_USO → nenhuma movimentação BAIXA | Parcial — edita para EM_USO, mas não verifica a ausência de BAIXA | Sim — novo em `operacoes.lacunas.spec.ts` |
| US-C CA-C8 | tombamento × série na edição | PI: remove os dois | CT-C-17: bem só com tombamento, edição apaga o tombamento → recusada (400) | Sim (apaga os dois) | Sim (v1, com "") + novo em `operacoes.lacunas.spec.ts` com `null`: revelou o **defeito D-01**, verde desde a correção |
| US-C CA-C8 | tombamento × série na edição | PV: remove um, fica o outro | CT-C-18: bem com os dois, edição apaga o tombamento → aceita | Não — só testa trocar o tombamento, não apagar | Sim — novo em `operacoes.lacunas.spec.ts` |
| US-C CA-C8 | tombamento × série na edição | PI: remove o único identificador pelo outro campo | CT-C-22: bem só com número de série, edição apaga o número de série (`null`) → recusada (400) | Não | Sim — novo em `operacoes.lacunas.spec.ts` (15/11, caso simétrico do CT-C-17) |
| US-C CA-C8 | tombamento × série na edição | L: string vazia (caminho da tela) | CT-C-23: bem só com tombamento, edição apaga o tombamento com `""` → recusada (400) | Não | Sim — novo em `operacoes.lacunas.spec.ts` (15/11, revelou o **defeito D-02**) |
| US-C CA-C8 | tombamento × série na edição | PV: remove um pelo caminho da tela | CT-C-24: bem com os dois, edição apaga o número de série com `""` → aceita e grava `null` | Não | Sim — novo em `operacoes.lacunas.spec.ts` (15/11, par válido do CT-C-23) |
| US-C CA-C8 | tombamento × série na edição | PI: remove os dois na mesma edição | CT-C-25: edição com `tombamento` e `numeroSerie` nulos → recusada (400) | Não | Sim — novo em `operacoes.lacunas.spec.ts` (15/11) |
| US-C (modelo de dados) | campos NOT NULL na edição | PI: `null` em campo obrigatório | CT-C-26: `produtoId`, `estoqueId`, `situacao` ou `setorProprietario` nulos → recusados pelo DTO (400) | Não | Sim — novo em `operacoes.lacunas.spec.ts` (15/11, revelou o **defeito D-03**) |
| US-C (modelo de dados) | campos NOT NULL na edição | PV: campo ausente | CT-C-27: edição sem esses campos → aceita pelo DTO | Não | Sim — novo em `operacoes.lacunas.spec.ts` (15/11, par válido do CT-C-26) |
| US-C CA-C9 | estoque na edição | PV: troca de estoque | CT-C-19: bem da GERINFRA do estoque 1 para o 2 → movimentação TRANSFERENCIA de 1 com origem 1 e destino 2 | Sim (quantidade 1 não conferida) | Sim — novo em `operacoes.lacunas.spec.ts` (confere quantidade 1) |
| US-C CA-C10 (dúvida) | situação no cadastro | PV: DISPONIVEL ou EM_USO | CT-C-20: cadastro com situação EM_USO → aceito | Sim | Sim (v1) |
| US-C CA-C10 (dúvida) | situação no cadastro | PI: outra situação | CT-C-21: cadastro com situação BAIXADO → recusado (400) | Sim | Sim (v1) |
| US-D CA-D1 | situação do bem | PV: DISPONIVEL | CT-D-01: bem disponível da GERINFRA no estoque → empréstimo criado | Sim | Sim (v1) |
| US-D CA-D1 | situação do bem | PI: EMPRESTADO | CT-D-02: bem já emprestado → recusado (409) | Sim | Sim (v1) |
| US-D CA-D1 | situação do bem | PI: BAIXADO ou EM_USO | CT-D-03: bem baixado → recusado (409) | Sim | Sim (v1) |
| US-D CA-D1 | setor proprietário | PI: outro setor | CT-D-04: bem da Gerência de Sistemas → recusado (409) (RF15) | Sim | Sim (v1) |
| US-D CA-D1 | estoque do bem | PI: bem de outro estoque | CT-D-05: bem que está em outro estoque → recusado (409) | Sim | Sim (v1) |
| US-D CA-D1 | lista de bens | PI: um válido e um inválido | CT-D-06: dois bens, um disponível e um emprestado → recusado inteiro, nada gravado | Sim | Sim (v1) |
| US-D CA-D2 | quantidade de bens | PV: vários bens | CT-D-07: dois bens → dois itens no termo, os dois bens EMPRESTADO, duas movimentações EMPRESTIMO com `emprestimoId` | Parcial — 3 bens: confere só os tipos das movimentações (não os itens, a situação de cada bem nem o `emprestimoId`) | Sim — novo em `operacoes.lacunas.spec.ts` (itens, situação de cada bem e `emprestimoId`) |
| US-D CA-D3 | número no ano | PV: primeiro do ano | CT-D-08: nenhum empréstimo no ano → número 1, termo "001/AAAA" | Sim | Sim (v1) + novo em `operacoes.lacunas.spec.ts` confere a consulta por ano |
| US-D CA-D3 | número no ano | PV: sequência | CT-D-09: último número do ano 12 → número 13, termo "013/AAAA" | Sim (11 → 012) | Sim (v1) |
| US-D CA-D3 | formatação do número | L: 99 \| 100 | CT-D-10: números 99 e 100 → "099/AAAA" e "100/AAAA" | Não | Sim — novo em `operacoes.lacunas.spec.ts` |
| US-D CA-D4 | prazo | PV: não informado | CT-D-11: sem prazo, padrão 7 → prazo = hoje + 7 dias | Sim | Sim (v1) |
| US-D CA-D4 | prazo padrão | PV: configurado | CT-D-12: sem prazo, configuração com 15 dias → prazo = hoje + 15 dias | Sim | Sim (v1) |
| US-D CA-D5 | prazo nulo × tipo de tomador | PV: SERVIDOR | CT-D-13: prazo null e tomador SERVIDOR → aceito, prazo vazio ("INDEFINIDO") | Sim | Sim (v1) |
| US-D CA-D5 | prazo nulo × tipo de tomador | PI: ALUNO | CT-D-14: prazo null e tomador ALUNO → recusado (400) | Sim | Sim (v1) |
| US-D CA-D5 | prazo nulo × tipo de tomador | PI: CELETISTA_TERCEIRIZADO | CT-D-15: prazo null e tomador celetista → recusado (400) | Sim | Sim (v1) |
| US-D CA-D6 (dúvida) | prazo informado | L: hoje | CT-D-16: prazo = hoje → aceito | Sim | Sim (v1) |
| US-D CA-D6 (dúvida) | prazo informado | L: ontem | CT-D-17: prazo = ontem → recusado (400) | Sim | Sim (v1) |
| US-D CA-D6 (dúvida) | prazo informado | PV: futuro | CT-D-18: prazo = hoje + 30 dias → aceito | Sim (amanhã) | Sim (v1, amanhã) + novo em `operacoes.lacunas.spec.ts` com hoje + 30 |
| US-D CA-D6 (dúvida) | prazo informado | PI: formato inválido | CT-D-19: prazo "2026-13-45" ou "amanhã" → recusado (400) | Sim (só "19/11/2026") | Sim (v1) + novo em `operacoes.lacunas.spec.ts` com "2026-13-45" e "amanhã" (DTO) |
| US-D CA-D7 | tomador | PI: inexistente | CT-D-20: tomador que não existe → 404 | Sim | Sim (v1) |
| US-D CA-D7 | campos do tomador | PI: ALUNO sem curso | CT-D-21: aluno sem curso → recusado (400) citando o campo | Parcial — testa ALUNO sem CPF, não sem curso; não confere o campo citado | Sim — novo em `operacoes.lacunas.spec.ts` (confere o campo na mensagem) |
| US-D CA-D7 | campos do tomador | PI: SERVIDOR sem SIAPE | CT-D-22: servidor sem SIAPE → recusado (400) | Sim | Sim (v1) |
| US-D CA-D7 | campos do tomador | PI: celetista sem e-mail | CT-D-23: celetista sem e-mail → recusado (400) | Sim | Sim (v1) |
| US-D CA-D7 | campos do tomador | PV: completo | CT-D-24: servidor com nome, SIAPE, lotação e cargo, sem CPF → aceito | Sim (implícito: servidor sem CPF no teste de prazo nulo) | Sim — novo em `operacoes.lacunas.spec.ts` (teste explícito) |
| US-D CA-D8 | itens devolvidos | PV: parcial | CT-D-25: termo com 2 bens, devolve 1 → status DEVOLVIDO_PARCIAL; bem devolvido DISPONIVEL; 1 movimentação DEVOLUCAO; estado gravado | Sim (em 3 testes separados) | Sim (v1) + novo em `operacoes.lacunas.spec.ts` com 2 bens |
| US-D CA-D8 | itens devolvidos | PV: total | CT-D-26: termo com 2 bens, devolve os 2 → status DEVOLVIDO | Sim (termo com 1 bem) | Sim (v1) |
| US-D CA-D8 | itens devolvidos | L: último item | CT-D-27: termo DEVOLVIDO_PARCIAL, devolve o item que faltava → status DEVOLVIDO | Parcial — não parte de um termo DEVOLVIDO_PARCIAL | Sim — novo em `operacoes.lacunas.spec.ts` |
| US-D CA-D9 | estado do item | PI: já devolvido | CT-D-28: devolver de novo um item devolvido → recusado (409) | Sim | Sim (v1) |
| US-D CA-D9 | item | PI: item de outro empréstimo | CT-D-29: id de item que não é deste termo → recusado (409) | Sim | Sim (v1) |
| US-D CA-D10 | prazo × hoje | L: prazo = ontem | CT-D-30: aberto com prazo ontem → atrasado | Sim | Sim (v1) + novo em `operacoes.lacunas.spec.ts` no dashboard |
| US-D CA-D10 | prazo × hoje | L: prazo = hoje | CT-D-31: aberto com prazo hoje → não atrasado | Sim | Sim (v1) |
| US-D CA-D10 | status | PV: DEVOLVIDO | CT-D-32: devolvido com prazo ontem → não atrasado | Sim | Sim (v1) |
| US-D CA-D10 | status | PV: DEVOLVIDO_PARCIAL | CT-D-33: parcial com prazo ontem → atrasado | Sim | Sim (v1) |
| US-D CA-D10 | prazo | PV: INDEFINIDO | CT-D-34: aberto sem prazo → não atrasado | Sim | Sim (v1) + novo em `operacoes.lacunas.spec.ts` no dashboard |
| US-D CA-D11 (dúvida) | estoque | PI: desativado | CT-D-35: empréstimo em estoque desativado → recusado (400) | Sim | Sim (v1) |
| US-E CA-E1 | saldo × mínimo | L: saldo = mínimo − 1 | CT-E-01: mínimo 10, saldo 9 → em alerta, falta 1 | Sim | Sim (v1) + novo em `movimentacoes.estado.spec.ts` confere a falta |
| US-E CA-E1 | saldo × mínimo | L: saldo = mínimo | CT-E-02: mínimo 10, saldo 10 → em alerta (≤) | Sim | Sim (v1) |
| US-E CA-E1 | saldo × mínimo | L: saldo = mínimo + 1 | CT-E-03: mínimo 10, saldo 11 → fora do alerta | Sim | Sim (v1) |
| US-E CA-E1 | saldo × mínimo | PV: bem acima | CT-E-04: mínimo 10, saldo 50 → fora do alerta | Não | Sim — novo em `movimentacoes.estado.spec.ts` |
| US-E CA-E1 | mínimo | L: mínimo 0 | CT-E-05: mínimo 0, saldo 0 → em alerta; mínimo 0, saldo 1 → fora | Parcial — só mínimo 0 e saldo 0 | Sim — novo em `movimentacoes.estado.spec.ts` (saldo 0 e saldo 1) |
| US-E CA-E2 | estoque | PV: mesmo produto, mínimos diferentes | CT-E-06: produto com mínimo 10 nos estoques A (saldo 5) e B (saldo 20) → alerta só em A | Parcial — o mock dá o mesmo saldo nos dois estoques (`? 4 : 4`); varia só o mínimo | Sim — corrigido o `? 4 : 4` da v1 + novo em `movimentacoes.estado.spec.ts` |
| US-E CA-E3 | mínimo configurado | PI: sem mínimo | CT-E-07: produto com saldo 0 e sem mínimo → não aparece no alerta | Não | Sim — novo em `movimentacoes.estado.spec.ts` |
| US-E CA-E4 | movimentação | PV: nunca movimentado | CT-E-08: mínimo 5 e nenhuma movimentação → em alerta com saldo 0 | Sim | Sim (v1) + novo em `movimentacoes.estado.spec.ts` |
| US-E CA-E5 | etiqueta Baixo | L: saldo = mínimo | CT-E-09: listagem de saldos, saldo 10 e mínimo 10 → `estoqueBaixo` true | Parcial — via `buscarSaldo`, não pela listagem de saldos | Sim — novo em `movimentacoes.estado.spec.ts` (via `listarSaldos`) |
| US-E CA-E5 | etiqueta Baixo | L: saldo = mínimo + 1 | CT-E-10: saldo 11 e mínimo 10 → `estoqueBaixo` false | Parcial — via `buscarSaldo` | Sim — novo em `movimentacoes.estado.spec.ts` (via `listarSaldos`) |
| US-E CA-E5 | etiqueta Baixo | PI: sem mínimo | CT-E-11: sem mínimo configurado → `estoqueBaixo` false e `quantidadeMinima` null | Parcial — via `buscarSaldo` | Sim — novo em `movimentacoes.estado.spec.ts` (via `listarSaldos`) |
| US-E CA-E6 | mínimo | L: 0 \| −1 | CT-E-12 [DTO]: mínimo 0 → válido; −1 → inválido | Sim | Sim (v1) |
| US-E CA-E6 | mínimo | PI: não inteiro | CT-E-13 [DTO]: mínimo 2,5 → inválido | Sim | Sim (v1) |
| US-E CA-E6 | produto | PI: produto inexistente | CT-E-14: definir mínimo de produto que não existe → 404 | Sim | Sim (v1) |
| US-E CA-E7 | alertas ativos | PI: desligados | CT-E-15: `alertasAtivos` false e produto abaixo do mínimo → dashboard com lista de alertas vazia | Não — `dashboard` sem teste | Sim — novo em `operacoes.lacunas.spec.ts` |
| US-E CA-E7 | alertas ativos | PV: ligados | CT-E-16: `alertasAtivos` true → dashboard mostra o alerta | Não — `dashboard` sem teste | Sim — novo em `operacoes.lacunas.spec.ts` |
| US-F CA-F1 | tipos de movimentação | PV: todos os tipos | CT-F-01: entrada 20, saída 5, transf. enviada 3, transf. recebida 4, ajuste −2 → saldo 14 | Sim | Sim (v1) + novo em `movimentacoes.estado.spec.ts` com os valores da matriz (14) |
| US-F CA-F1 | estorno | PV: estornada ignorada | CT-F-02: entrada 20, saída 5 estornada → saldo 20 | Parcial — confere o `where` do Prisma, não o saldo | Sim — novo em `movimentacoes.estado.spec.ts` (substitui o teste do `where`) |
| US-F CA-F1 | baixa | PV: baixa de consumo | CT-F-03: entrada 10 e BAIXA 4 → saldo 6 | Sim | Sim (v1) + novo em `movimentacoes.estado.spec.ts` |
| US-F CA-F1 | ajuste | PV: ajuste positivo | CT-F-04: entrada 10 e ajuste +3 → saldo 13 | Sim | Sim (v1) |
| US-F CA-F2 | movimentação | PV: nenhuma | CT-F-05: produto de consumo nunca movimentado → saldo 0 (não 404) | Sim | Sim (v1) + novo em `movimentacoes.estado.spec.ts` |
| US-F CA-F3 | estoque | PV: isolamento por estoque | CT-F-06: entrada 10 no estoque A → saldo 0 no estoque B | Não — o mock ignora o `estoqueId` | Sim — novo em `movimentacoes.estado.spec.ts` |
| US-F CA-F4 | tipo de controle | PV: produto PATRIMONIAL | CT-F-07: produto patrimonial com 3 bens no estoque (2 DISPONIVEL, 1 EMPRESTADO) → saldo 3, separado por situação | Não — a v1 afirma o contrário (espera 400) | Sim — `movimentacoes.estado.spec.ts`: **passa após a correção do S-01**, com total e contagens; complementado por e2e com PostgreSQL |
| US-F CA-F1 | produto | PI: produto inexistente | CT-F-08: saldo de produto que não existe → 404 | Sim | Sim (v1) |

## Dúvidas para a equipe

Regras que o código implementa, mas que o ESCOPO não fixa. Antes da Etapa 4, a equipe decide se elas viram requisito. Até lá, o caso fica na matriz com o resultado que parece mais coerente com o ESCOPO, marcado como dúvida.

1. **Data futura (CA-A9).** O §5.3 pede "data" na entrada, mas não proíbe data futura. O código recusa. Isso é requisito?
2. **Estoque ou produto desativado (CA-A10, CA-D11).** O campo `ativo` existe (§4), mas nenhuma regra diz o que ele bloqueia.
3. **Tipos estornáveis e contagem posterior (CA-B6).** O §5.2 só diz que se corrige com estorno. Não diz que contagem e estorno são irreversíveis nem que uma contagem posterior impede o estorno.
4. **Motivo obrigatório no estorno (CA-B7).** O requisito não pede.
5. **Situação inicial do bem (CA-C10).** O código só aceita DISPONIVEL ou EM_USO no cadastro. A RF03 lista outras situações sem dizer quais valem no cadastro.
6. **Prazo no passado (CA-D6).** O §4 define "em atraso" como prazo < hoje, então prazo = hoje é válido. Mas nada proíbe explicitamente cadastrar um prazo já vencido.
7. **Setor dono do estoque (CA-D1).** O §5.4 diz "setorProprietario = GERINFRA (ou o setor dono do estoque)". O código aceita só GERINFRA. O estoque não tem campo de setor dono no modelo v1.
8. **ENTRADA de bem de outro setor (CA-C4).** O §5.3 diz que "ENTRADA cria o Bem". O código não gera ENTRADA quando o bem é de outro setor (RF15). Faz sentido, mas não está escrito.
9. **Maiúsculas no setor.** O código compara `setorProprietario` sem diferenciar maiúsculas ("gerinfra" = "GERINFRA"). O requisito não fala disso.
10. **Saldo de patrimonial (CA-F4): resolvido no S-01.** Por instrução do usuário, consulta individual e listagem passam a contar bens por situação, conforme §5.2. O total inclui todos os estados; a quantidade disponível continua explícita em `porSituacao.DISPONIVEL`.
11. **Numeração do termo (CA-D3).** A questão 3 do §12 está em aberto no ESCOPO. Usamos `NNN/AAAA` reiniciando por ano, como em `docs/APRESENTACAO.md`.
