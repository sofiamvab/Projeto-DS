# Indicadores — suítes v1 (LLM) e v2 (revisada)

> **Após a correção do S-01:** a suíte v2 passa a 249/249 testes, incluindo o
> CT-F-07 e uma verificação adicional da listagem patrimonial. A medição abaixo
> e os relatórios/PDFs da Sprint 3 são históricos, anteriores a essa correção.
> A v1 permanece congelada: a expectativa de 400 para patrimônio e o mock da
> listagem não representam o contrato corrigido. Resultados da correção ficam
> registrados separadamente no PR do S-01, sem reescrever o experimento.

> Medição refeita em 15/11/2026, com `npm run test:v1` e `npm run test:v2`.
> Ferramentas: **Jest 30 + ts-jest** para execução e **istanbul** (cobertura embutida no Jest, repórteres `html`, `text-summary` e `json-summary`).
> Cobertura restrita aos services das user stories escolhidas (`backend/test/jest-sprint3.json`):
> `movimentacoes.service.ts`, `operacoes.service.ts`, `estoques-minimos.service.ts`,
> `dashboard.service.ts` e `prisma/transacao.ts`.
> Relatório HTML: `docs/testes/relatorios/v1/index.html`.
> Cobertura de requisitos, partições e limites: inspeção manual da v1 contra `matriz-rastreabilidade.md` (coluna "Coberto pela v1?").
>
> **Por que os números mudaram em relação à medição de 14/11.** A tabela anterior foi
> tirada antes da Parte 2: media só 3 arquivos, porque `dashboard.service.ts` e
> `prisma/transacao.ts` ainda não existiam (vieram das refatorações DT-08 e DT-04) e
> foram acrescentados ao `collectCoverageFrom` depois, sem nova medição. Além disso,
> a correção do defeito D-01 mudou o código medido. As duas suítes foram reexecutadas
> no mesmo commit e no mesmo escopo de arquivos, então a comparação v1 × v2 continua
> medindo só a diferença entre as suítes.

## Tabela de indicadores

| Indicador | v1 (LLM) | v2 (revisada) |
| --- | --- | --- |
| Testes gerados | 179 (3 arquivos, 2.330 linhas) | 248 (177 da v1, sendo 3 corrigidos; 2 da v1 substituídos; 71 novos) |
| Testes passando | 179 | 247 |
| Testes falhando | 0 | 1 (de propósito: documenta S-01) |
| Testes que não compilam / suítes que não carregam | 0 / 0 | 0 / 0 |
| Cobertura de linhas | 85,71% (306/357), com 0 falhas | 95,23% (340/357), com 1 falha |
| Cobertura de branches | 77,55% (235/303), com 0 falhas | 88,11% (267/303), com 1 falha |
| Cobertura de requisitos (CAs) | 57,1% (28/49) por completo; 89,8% (44/49) com ao menos um caso | 100% (49/49) |
| Cobertura de partições | 81,6% (84/103); 89,3% (92/103) contando as parciais | 100% (103/103) |
| Cobertura de valores-limite | 76,9% (20/26); 96,2% (25/26) contando os parciais | 100% (26/26) |
| Casos de teste da matriz cobertos | 80,6% (104/129); 23 parciais, 12 não cobertos | 100% (129/129), mais os 6 casos acrescentados em 15/11 (CT-C-22 a CT-C-27), fora do projeto manual |
| Testes sem asserção | 0 | 0 |
| Testes com asserção trivial | 2 | 0 |
| Testes com asserção sobre detalhe de implementação | 5 | 4 (mantidos da v1; o CA de cada um agora também tem teste de comportamento) |
| Testes com oráculo copiado do código | 21 (1 contradiz o ESCOPO) | 20, todos rotulados no comentário como "dúvida nº N" ou "regra do código, fora do ESCOPO"; 0 contradizem o ESCOPO |
| Defeitos reais encontrados | 0 | 3 confirmados (D-01, D-02, D-03) + 1 suspeita (S-01) |

Como contar:

- **Teste** = caso executado pelo Jest (cada linha de `it.each` conta uma vez). Por arquivo: `movimentacoes` 82, `operacoes` 82, `estoques-minimos` 15.
- **CA coberto por completo** = todos os casos da matriz daquele CA marcados "Sim". **Com ao menos um caso** = pelo menos um "Sim" ou "Parcial".
- **Parcial** = o teste exercita a partição, mas não confere o resultado esperado da matriz (ex.: confere o `where` do Prisma em vez do saldo) ou usa um valor que não é o limite.

## Cobertura por arquivo

| Arquivo | Linhas | Branches | Funções |
| --- | --- | --- | --- |
| `estoques-minimos.service.ts` | 95,83% (23/24) | 81,25% (13/16) | 100% (6/6) |
| `movimentacoes.service.ts` | 92,85% (143/154) | 77,96% (92/118) | 94,11% (32/34) |
| `operacoes.service.ts` | 91,97% (126/137) | 87,59% (120/137) | 87,09% (27/31) |
| `dashboard.service.ts` | 0% (0/27) | 0% (0/20) | 0% (0/12) |
| `prisma/transacao.ts` | 93,33% (14/15) | 83,33% (10/12) | 100% (4/4) |
| **Total** | **85,71% (306/357)** | **77,55% (235/303)** | **79,31% (69/87)** |

O que ficou sem execução:

- `dashboard.service.ts`: o arquivo inteiro, inclusive a regra de `alertasAtivos` do CA-E7 (linha 60). Na medição de 14/11 este código ainda estava dentro de `operacoes.service.ts` e aparecia diluído no total; depois do DT-08 ele é um arquivo próprio, e o 0% deixa a lacuna da v1 explícita.
- `operacoes.service.ts`: `historicoBem`, `listarBens` e `salvarConfiguracao`.
- `prisma/transacao.ts`: o tratamento de conflito de serialização.
- `movimentacoes.service.ts`: `listarMovimentacoes` (fora das US) e o `minimos.map` de `listarSaldos`: a listagem de saldos nunca foi chamada com um mínimo configurado, então a etiqueta "Baixo" (CA-E5) só foi exercida por `buscarSaldo`.

Exemplos de **linha coberta com branch não coberto** (para a pergunta 3 da Etapa 4):

- `operacoes.service.ts:88-90` (`validarEdicaoDoBem`): a condição de bem BAIXADO/DOADO roda (teste "não permite reativar bem BAIXADO"), mas só pelo lado `mudaSituacao`; o lado `mudaEstoque(bem, dto)` nunca é avaliado como verdadeiro.
- `movimentacoes.service.ts:287`: `...(busca ? { OR: [...] } : {})` executa em todo `listarSaldos`, mas a v1 nunca passa `busca`; o ramo do filtro fica sem teste.

## Falhas

Nenhum teste falhou e nenhuma suíte deixou de carregar. Por isso não há falha para classificar como "erro do teste" ou "defeito real". Isso **não** quer dizer que o código está de acordo com o requisito: a v1 confirma o comportamento atual, inclusive onde ele diverge do ESCOPO (ver "Oráculos copiados do código" e `defeitos.md`).

## Qualidade das asserções

**Sem asserção:** nenhum. Todo teste tem pelo menos um `expect` (194 no total).

**Asserção trivial (2)**, só verificam que a promessa resolveu:

| Arquivo | Teste | Asserção |
| --- | --- | --- |
| `operacoes` | aceita prazo de amanhã | `resolves.toBeDefined()` |
| `operacoes` | usa o dia de Recife para decidir o que é "hoje" | `resolves.toBeDefined()` |

**Asserção sobre detalhe de implementação (5)**, conferem como o Prisma foi chamado, não o resultado que o requisito pede:

| Arquivo | Teste | O que confere | O que deveria conferir |
| --- | --- | --- | --- |
| `movimentacoes` | desconsidera movimentações estornadas | `where.estorno` igual a `{ is: null }` | saldo com uma movimentação estornada (CT-B-05, CT-F-02) |
| `movimentacoes` | roda dentro de uma transação | `$transaction` chamado uma vez | (é regra do ESCOPO 5.2, mas a asserção não mostra atomicidade) |
| `estoques-minimos` | o mínimo é gravado por estoque | `where` do `upsert` | alerta em um estoque e não em outro (CT-E-06) |
| `estoques-minimos` | redefinir o mínimo atualiza o valor existente | argumento `update` do `upsert` | valor lido depois da redefinição |
| `estoques-minimos` | remover apaga o mínimo configurado | `where` do `deleteMany` | mínimo deixa de existir |

**Asserção que só confere o eco do mock (13, observação).** Os mocks de `bem.create` e `bem.update` devolvem o próprio `data` recebido. Testes como "aceita bem só com tombamento" ou "permite classificar a situação como %s" conferem que o campo voltou igual ao enviado. O que eles provam de fato é que o service **não lançou erro**, e isso já é o oráculo da partição; por isso não entram como triviais. São eles: aceita só tombamento, só série, os dois; `it.each` DISPONIVEL/EM_USO no cadastro (2); observações; responsável direto; `it.each` das 4 situações; troca de tombamento; observação em bem de outro setor.

**Mock que não distingue o caso testado (1).** "O mínimo é por estoque" monta o saldo com `where.estoqueId === 1 ? 4 : 4`: os dois estoques têm o mesmo saldo e só o mínimo varia. O ternário não tem efeito, e o isolamento do saldo por estoque (CT-F-06) fica sem teste.

## Oráculos copiados do código (21)

Testes cujo resultado esperado vem do comportamento do código e não de uma regra escrita no ESCOPO. O comentário `Requisito:` deles cita uma seção que não traz a regra. Quase todos batem com as **dúvidas** já listadas na matriz; a diferença é que a v1 tratou as dúvidas como requisito, sem sinalizar.

| # | Regra testada | Testes | Seção citada pela v1 | Dúvida da matriz |
| --- | --- | --- | --- | --- |
| 1 | `buscarSaldo` recusa produto PATRIMONIAL (400) | 1 | ESCOPO 5.2 | nº 10 — **contradiz o 5.2**, que manda contar os bens por situação |
| 2 | data futura é recusada (entrada, saída, transferência) | 3 | ESCOPO 5.3 (data) | nº 1 |
| 3 | estoque/produto desativado é recusado (entrada ×2, contagem, destino da transferência, cadastro de bem, troca de estoque do bem, empréstimo) | 7 | MVP-05 / MVP-06 / MVP-08 | nº 2 |
| 4 | não se estorna ESTORNO nem AJUSTE_CONTAGEM; contagem posterior bloqueia o estorno | 3 | ESCOPO 5.2 / RF13 | nº 3 |
| 5 | cadastro de bem recusa situação EMPRESTADO ou BAIXADO | 2 | ESCOPO 5.3/5.4 | nº 5 |
| 6 | prazo de devolução no passado ou fora de `aaaa-mm-dd` é recusado | 2 | RF06 | nº 6 |
| 7 | bem EMPRESTADO não pode ser editado; bem BAIXADO não volta a outra situação (409) | 2 | ESCOPO 5.4 / RF03 | — (nova) |
| 8 | violação de índice único `P2002` vira 409 | 1 | ESCOPO 5.2 | — (detalhe do Prisma) |

Não entram na contagem: regras que o ESCOPO traz (ex.: GERENCIAR só na origem da transferência, §5.3; fuso America/Recife, §7) e limites de DTO que a matriz também usa (inteiro de 32 bits).

**Requisito escrito sem teste:** a exceção "ou o setor dono do estoque" do ESCOPO 5.4 (dúvida nº 7) não tem nenhum teste na v1.

## v2 — medição de 15/11/2026 (`npm run test:v2`)

Relatório HTML: `docs/testes/relatorios/v2/index.html`.

| Arquivo | Linhas v1 → v2 | Branches v1 → v2 | Funções v1 → v2 |
| --- | --- | --- | --- |
| `estoques-minimos.service.ts` | 95,83% → 95,83% | 81,25% → 81,25% | 100% → 100% |
| `movimentacoes.service.ts` | 92,85% → 93,50% | 77,96% → 81,35% | 94,11% → 97,05% |
| `operacoes.service.ts` | 91,97% → 95,62% | 87,59% → 94,89% | 87,09% → 93,54% |
| `dashboard.service.ts` | 0% → 100% | 0% → 80,00% | 0% → 91,66% |
| `prisma/transacao.ts` | 93,33% → 100% | 83,33% → 100% | 100% → 100% |
| **Total** | **85,71% → 95,23%** | **77,55% → 88,11%** | **79,31% → 95,40%** |

Composição da v2 (`backend/test/v2/`):

| Arquivo | Testes | Origem |
| --- | --- | --- |
| `movimentacoes.service.spec.ts` | 80 | v1 sem os 2 testes substituídos; mínimo por estoque corrigido; comentários das dúvidas rotulados |
| `operacoes.service.spec.ts` | 82 | v1 com as 2 asserções triviais trocadas pelo prazo gravado; comentários rotulados |
| `estoques-minimos.service.spec.ts` | 15 | v1 sem mudança |
| `movimentacoes.estado.spec.ts` | 37 | novo: saldo, estorno, alertas e etiqueta "Baixo" sobre um banco em memória (`apoio/banco-em-memoria.ts`) |
| `operacoes.lacunas.spec.ts` | 34 | novo: edição de bens, empréstimo com vários bens, numeração 099/100, devolução do último item, dashboard; mais CT-C-22 a CT-C-27, acrescentados em 15/11 ao investigar o D-01 |

O que continua sem execução está fora das user stories escolhidas: `listarMovimentacoes` (histórico com filtros), `historicoBem`, `salvarConfiguracao` e o filtro por estoque de `listarBens`.

O teste que falha é uma falha **esperada**: o resultado vem do requisito e o código diverge dele (CT-F-07, suspeita S-01; ver `defeitos.md`). Ele não está marcado como `it.failing` para que a falha apareça na execução. Os testes de D-01, D-02 e D-03 falhavam pelo mesmo motivo até 15/11 e passaram a verde com a correção.

## Resumo para a Etapa 4

- 100% dos testes passam e a cobertura de linhas é alta (85,7%), mas só 57% dos CAs estão cobertos por completo.
- As lacunas se concentram no que precisa de **estado** para conferir: saldo depois de entrada/transferência/estorno (CT-A-02, CT-A-22, CT-B-05, CT-F-02), isolamento por estoque (CT-F-06, CT-E-06) e o `dashboard` (CT-E-15/16).
- A v1 não achou nenhum defeito porque os oráculos vieram do código. O único ponto em que o código diverge do ESCOPO (saldo de patrimonial) aparece como teste **passando**.
