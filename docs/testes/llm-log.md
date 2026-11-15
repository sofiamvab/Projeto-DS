# Log de interação com a LLM — Sprint 3

| Item | Valor |
| --- | --- |
| LLM e modelo | Claude Opus 5.5 (`claude-opus-5-5`), via Claude Code |
| Data de uso | 12/11/2026 (Etapa 2) |
| Framework de teste | Jest 30 + ts-jest, `PrismaService` mockado (testes unitários, sem banco) |

## Etapa 2 — Geração da v1

| Rodada | Prompt (texto completo) | Resumo da resposta | Problemas observados |
| --- | --- | --- | --- |
| 1 | Ver "Rodada 1 — prompt completo" abaixo. | 3 arquivos em `backend/test/v1-llm/` (`movimentacoes`, `operacoes`, `estoques-minimos`; 2.330 linhas), 179 testes: 179 passando, 0 falhando, 0 sem compilar. Nenhuma rodada extra e nenhuma edição manual (commit `0072dc7`). | A LLM leu ESCOPO, código e spec de exemplo na mesma sessão (não foi chamada isolada à API). Na revisão: regra fora do ESCOPO (bloqueio de cadastro como EMPRESTADO/BAIXADO); teste de estorno que confere o `where` do Prisma em vez do saldo; teste "mínimo por estoque" com `? 4 : 4` (mesmo saldo nos dois estoques); exceção "ou o setor dono do estoque" (ESCOPO 5.4) sem teste. |

### Rodada 1 — prompt completo

````markdown
Você é um engenheiro de testes. Gere uma suíte de testes unitários em TypeScript com **Jest + ts-jest**
para o backend NestJS descrito abaixo (sistema de estoque e empréstimos da GERINFRA/CIn-UFPE).

## O que testar (user stories selecionadas)
1. MVP-06 — Registro de entrada, saída, ajuste de contagem e transferência (`MovimentacoesService`).
2. Estorno de movimentação (`MovimentacoesService.estornar`) — ESCOPO 5.2 ("para corrigir, cria-se um ESTORNO").
3. MVP-05 — Cadastro e edição de bens com tombamento/nº de série, situação e setor proprietário (`OperacoesService.criarBem` / `atualizarBem`).
4. MVP-08 — Empréstimo e devolução: bens, tomador, prazo, devolução (`OperacoesService.criarEmprestimo` / `devolver`).
5. MVP-10 — Alerta de estoque baixo com mínimo por estoque (`MovimentacoesService` alertas/saldos e `EstoquesMinimosService`).
6. MVP-07 — Consulta de saldo por estoque (fórmula do ESCOPO 5.2).

## Requisitos e critérios (copiados do docs/ESCOPO.md e do docs/referencias/Sprint1_GERINFRA.md)

### ESCOPO — seção 4 (trechos do modelo de dados)
- `Produto` (item de catálogo): codigo (ex.: `A001`, opcional e único), descricao, unidade (`und`, `cx`, `resma`, `galão 20L`...), categoriaId, **tipoControle** (`CONSUMO` | `PATRIMONIAL`), marca, modelo, ativo.
- `EstoqueMinimo`: produtoId, estoqueId, quantidadeMinima. (O mínimo é **por estoque**, não global.)
**Bens patrimoniais** (unidades individuais de produtos `PATRIMONIAL`)
- `Bem`: produtoId, **tombamento** (único, opcional), **numeroSerie** (opcional), estoqueId (onde está guardado), localizacao (bloco/sala/lab), codigoUnidadeSipac, unidadeAdministrativa, responsavelDireto (texto ou usuarioId), **situacao**, setorProprietario (padrão "GERINFRA"), observacoes.
  - Regra: **tombamento OU número de série é obrigatório** (alguns itens de TI ainda não têm plaqueta).
  - `situacao`: `DISPONIVEL`, `EM_USO`, `EMPRESTADO`, `EM_TRANSITO`, `DOADO`, `AGUARDANDO_BAIXA`, `BAIXADO`.
  - `setorProprietario` diferente de GERINFRA indica **bem de outro setor apenas guardado** no estoque (ex.: equipamentos da Gerência de Sistemas). Esses bens aparecem marcados e **não podem ser emprestados nem movimentados** pela GERINFRA (RF15).

**Movimentações** (livro-razão: o saldo é sempre calculado a partir delas)
- `Movimentacao`: tipo, produtoId, bemId (quando patrimonial), estoqueId, estoqueDestinoId (transferência), quantidade (>0), dataHora, usuarioId, observacao, notaFiscal, fornecedor, emprestimoId (quando ligada a empréstimo), movimentacaoEstornadaId.
  - `tipo`: `ENTRADA`, `SAIDA`, `AJUSTE_CONTAGEM`, `TRANSFERENCIA`, `EMPRESTIMO`, `DEVOLUCAO`, `BAIXA`, `ESTORNO`.
**Empréstimos e termo**
- `Tomador`: nome, tipoVinculo (`ALUNO` | `SERVIDOR` | `CELETISTA_TERCEIRIZADO`), cpf, siape, curso, lotacao, cargo, telefone, email.
  - Campos obrigatórios por tipo (vêm dos modelos de termo):
    - **ALUNO:** nome, CPF, curso, telefone, e-mail.
    - **SERVIDOR:** nome, SIAPE, lotação, cargo.
    - **CELETISTA/TERCEIRIZADO (FADE etc.):** nome, CPF, lotação, cargo, e-mail.
- `Emprestimo`: numeroTermo (sequencial por ano, ex.: `012/2026`), tomadorId, estoqueId, unidadeAcautelamento (padrão "DIRETORIA DO CENTRO DE INFORMÁTICA - CIN"), dataRetirada, prazoDevolucao (**pode ser nulo = "INDEFINIDO"**, permitido só para SERVIDOR), status (`ABERTO` | `DEVOLVIDO_PARCIAL` | `DEVOLVIDO`), statusTermo (`GERADO` | `ASSINADO`), arquivoTermoAssinado (upload), usuarioResponsavelId (servidor que registrou), observacoes.
- `EmprestimoItem`: emprestimoId, bemId, dataDevolucao, estadoDevolucao, observacaoDevolucao.
  - **Um termo pode ter vários bens** (os modelos têm tabela "Bens Acautelados").

### ESCOPO — seção 5 (regras de negócio 5.2, 5.3, 5.4 e 5.6)
### 5.2 Saldo
- Saldo de produto `CONSUMO` em um estoque = soma das ENTRADAS e TRANSFERÊNCIAS recebidas − SAÍDAS, TRANSFERÊNCIAS enviadas e BAIXAS, considerando AJUSTES e ESTORNOS.
- Saldo de produto `PATRIMONIAL` em um estoque = quantidade de `Bem` daquele produto naquele estoque, separado por situação (disponível, emprestado...).
- **Saldo nunca fica negativo:** uma SAÍDA maior que o saldo é recusada.
- Movimentações **não são editadas nem apagadas**. Para corrigir, cria-se um `ESTORNO` que referencia a original.
- Operações que alteram saldo rodam dentro de **transação** no banco.

### 5.3 Movimentações
- **ENTRADA:** produto, estoque, quantidade, data, observação; nota fiscal e fornecedor opcionais (obrigatórios na categoria Água mineral, como na planilha atual).
- **SAIDA:** consumo ou baixa de material de consumo; observação opcional (ex.: setor que recebeu).
- **AJUSTE_CONTAGEM:** conferência física (RF13). O usuário informa a quantidade contada; o sistema grava a diferença e marca o registro como contagem, para não ser confundido com entrada.
- **TRANSFERENCIA:** entre estoques; exige `GERENCIAR` no estoque de origem.
- Bem patrimonial: ENTRADA cria o `Bem`; BAIXA muda a situação para `BAIXADO`; EMPRESTIMO e DEVOLUCAO são gerados automaticamente pelo módulo de empréstimo.

### 5.4 Empréstimo
- Só se empresta **bem patrimonial** com situação `DISPONIVEL` e `setorProprietario` = GERINFRA (ou o setor dono do estoque).
- Ao criar o empréstimo: situação dos bens → `EMPRESTADO`; cria uma movimentação `EMPRESTIMO` por bem; gera o número do termo; o termo fica disponível em PDF.
- Prazo padrão de devolução configurável (padrão **7 dias**, como no mockup).
- **Devolução** pode ser parcial (item a item). Ao devolver: situação → `DISPONIVEL`, movimentação `DEVOLUCAO`, registro do estado do bem.
- Termo assinado: no MVP, o gestor imprime, colhe a assinatura em papel e **faz upload do PDF/foto escaneado**; o `statusTermo` passa a `ASSINADO`. A assinatura eletrônica fica para os extras.

### 5.6 Alerta de estoque baixo
- Quando o saldo de um produto em um estoque ficar **≤ estoque mínimo**, o item aparece em "Alertas de estoque baixo" (dashboard e listagem de produtos com etiqueta "Baixo").
- No MVP o alerta é **dentro do sistema** (calculado na consulta). E-mail fica nos extras.

---

### ESCOPO — seção 6.1 (linhas selecionadas)
| ID | Requisito | Relação com GERINFRA |
|---|---|---|
| MVP-05 | Bens com tombamento/nº de série, localização, situação, observações, setor proprietário | RF01–RF04, RF15 |
| MVP-06 | Registro de entrada, saída, ajuste de contagem e transferência | RF08, RF10, RF12, RF13 |
| MVP-07 | Consulta de saldo por estoque | RF09 |
| MVP-08 | Empréstimo: bens, tomador, retirada, prazo, devolução | RF06 |
| MVP-10 | Alerta de estoque baixo com mínimo por estoque | RF14 |

### Sprint1_GERINFRA — histórias de usuário relacionadas
> **RF01 —** *Como **responsável pela GERINFRA***, quero cadastrar um
> bem informando número de tombamento, número serial, descrição
> completa, marca, modelo, código da unidade no SIPAC, unidade
> administrativa e localidade exata (bloco, sala, laboratório ou
> almoxarifado), para manter um inventário completo e rastreável.
>
> **RF02 —** *Como **responsável pela GERINFRA***, quero registrar o
> responsável direto por cada bem, para saber quem está com o item a
> qualquer momento.
>
> **RF03 —** *Como **responsável pela GERINFRA***, quero classificar a
> situação cadastral de cada bem (Em uso, Emprestado/Acautelado, Doado,
> Em trânsito, Aguardando baixa/descarte), para refletir o ciclo de vida
> real do item.
>
> **RF04 —** *Como **responsável pela GERINFRA***, quero registrar
> observações técnicas e histórico de cada bem, para manter um registro
> de manutenções e ocorrências anteriores.
>
> **RF05 —** *Como **responsável pela GERINFRA***, quero que o sistema
> gere e preencha automaticamente o Termo de Acautelamento adequado
> conforme o tipo de solicitante — Aluno, Servidor Público ou
> Celetista/Terceirizado —, para eliminar o preenchimento manual e
> reduzir erros.
>
> **RF06 —** *Como **gestor***, quero que o sistema controle a vigência
> e o prazo limite de devolução de cada bem emprestado, para acompanhar
> o cumprimento dos acordos de empréstimo.
>
> **RF07 —** *Como **gestor***, quero receber alertas automáticos de
> equipamentos com devolução em atraso, para agir rapidamente na

**Módulo 2 — Controle de Estoque e Almoxarifado**

> **RF08 —** *Como **almoxarife***, quero registrar as entregas
> programadas de água mineral (2 remessas semanais) e as baixas por
> consumo, para manter o saldo sempre atualizado.
>
> **RF09 —** *Como **almoxarife***, quero visualizar o saldo em tempo
> real de água mineral, para saber quando repor.
>
> **RF10 —** *Como **almoxarife***, quero registrar entradas e saídas de
> materiais de copa e cozinha (descartáveis, café, açúcar, adoçante
> etc.), para manter o controle físico do estoque.
>
> **RF11 —** *Como **gestor***, quero que o sistema calcule
> automaticamente a média de consumo mensal de materiais de copa e
> cozinha, para subsidiar novos pedidos de compra.
>
> **RF12 —** *Como **almoxarife***, quero registrar entradas e saídas de
> materiais de expediente e escritório de forma rápida, para agilizar o
> controle diário.
>
> **RF13 —** *Como **almoxarife***, quero que o sistema identifique se
> um registro de material de expediente se refere a uma entrada de
> insumos ou a uma contagem periódica de conferência física, para
> diferenciar os tipos de movimentação.
>
> **RF14 —** *Como **gestor***, quero definir um estoque mínimo para
> cada item de expediente e receber alerta de reposição quando esse
> limite for atingido, para evitar desabastecimento.
>
> **RF15 —** *Como **responsável pela GERINFRA***, quero identificar
> separadamente os bens da Gerência de Sistemas que estão apenas
> fisicamente guardados no almoxarifado da GERINFRA, mantendo clara a
> responsabilidade de movimentação do setor de origem, para não
> confundi-los com o patrimônio ou estoque próprio da GERINFRA.


## Código fornecido como contexto (anexado na íntegra)
- backend/src/modules/movimentacoes/movimentacoes.service.ts
- backend/src/modules/movimentacoes/dto/*.ts (registrar-entrada, registrar-saida, registrar-contagem, registrar-transferencia, estornar-movimentacao, listar-saldos, listar-movimentacoes, parametros-movimentacao)
- backend/src/modules/operacoes/operacoes.service.ts e backend/src/modules/operacoes/operacoes.dto.ts
- backend/src/modules/estoques-minimos/estoques-minimos.service.ts e dto/*.ts
- backend/src/modules/tomadores/tomadores.service.ts (função exportada `validarTomador`)
- backend/src/modules/auth/usuario-autenticado.ts (tipo `UsuarioAutenticado`)
- Exemplo de padrão de mock: backend/src/modules/movimentacoes/movimentacoes.service.spec.ts
  (PrismaService substituído por objeto com `jest.fn()`, `$transaction` chamando o callback com o próprio mock,
  `PermissoesEstoqueService` substituído por `{ verificar, estoquesVisiveis }`, serviço instanciado com `new`).

## O que eu quero
- Testes **unitários, sem banco**, seguindo o mesmo padrão de mock do exemplo.
- Arquivos em `backend/test/v1-llm/` (imports relativos a partir dessa pasta, ex.: `../../src/modules/...`).
  Um arquivo por service: `movimentacoes.service.spec.ts`, `operacoes.service.spec.ts`, `estoques-minimos.service.spec.ts`.
- Aplique explicitamente:
  - **particionamento em classes de equivalência** (partições válidas e inválidas de cada entrada);
  - **análise de valor-limite** (os dois lados de cada fronteira: ex. quantidade 0/1, saída = saldo / saldo+1,
    saldo = mínimo / mínimo±1, prazo ontem/hoje/amanhã);
  - **cobertura dos critérios de aceitação** das user stories acima.
- O oráculo (resultado esperado) deve vir do **requisito** acima, não do comportamento atual do código.
- Em **cada** teste, um comentário no formato `// Técnica: <partição|valor-limite|critério> — Requisito: <ID/seção>`.
- Validações declaradas nos DTOs (class-validator) podem ser testadas com `plainToInstance` + `validate`.
- Use datas determinísticas (relógio falso do Jest) quando o resultado depender de "hoje".
- Não instale nenhuma biblioteca nova; use só o que o projeto já tem (jest, ts-jest, class-validator, class-transformer, @nestjs/common).
- Responda apenas com o código dos três arquivos.
````

## Etapa 4 — Melhoria da v2

A v2 também foi escrita com a LLM (Claude Opus 5.5, `claude-opus-5-5`, via Claude Code, 14/11/2026). A diferença em relação à Etapa 2: aqui a LLM **viu a matriz**, a medição da v1 (`indicadores.md`) e o código, e cada teste novo precisou citar o caso da matriz (CT-x-nn) de onde vem o resultado esperado.

| Rodada | Prompt (texto completo) | Resumo da resposta | Problemas observados |
| --- | --- | --- | --- |
| 1 | "Leia @PLANO-SPRINT3.md e execute [a Fase 4]" → "mantem como duvida e siga. Tente fazer logo tudo que falta pro projeto" (as dúvidas da matriz ficam com o resultado que a matriz já usa) | Copiou a v1 para `test/v2/`, removeu os 2 testes de oráculo errado ou detalhe de implementação, corrigiu 3 (2 triviais e o mock `? 4 : 4`), rotulou nos comentários os 20 testes que vêm de dúvidas e escreveu 65 testes novos (`movimentacoes.estado.spec.ts`, `operacoes.lacunas.spec.ts`) e um banco em memória (`apoio/banco-em-memoria.ts`). Resultado: 242 testes, 2 falhas esperadas. | Ao ler `atualizarBem` para escrever o CT-C-18, a LLM percebeu que `null` passa pela checagem de tombamento/série; o teste CT-C-17 com `null` confirmou o defeito D-01. O banco em memória reproduz só as consultas que o service faz; se a consulta mudar (ex.: refatoração do `where`), o falso precisa acompanhar. 1 erro de lint (`prefer-promise-reject-errors`) corrigido na mesma rodada. |
