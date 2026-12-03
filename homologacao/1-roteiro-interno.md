# Roteiro de homologação interna — Sistema de Estoque e Empréstimos (GERINFRA/CIn)

- **Data de montagem:** 02/12/2026
- **Referência do código:** commit `27e149c` (branch `main`, último merge: PR #38)
- **Escopo:** MVP completo (MVP-01 a MVP-11) e as correções da Sprint 3. Extras (previsão de consumo, QR code, aviso de atraso por e-mail, assinatura eletrônica, importação das planilhas reais) ficam fora desta rodada. Ver "Fora do escopo desta rodada" no fim.
- **Fontes:** `docs/ESCOPO.md`, `docs/decisoes-tecnicas.md`, código de `backend/src` e `frontend/src`. Onde o código e a documentação divergem, o caso aparece em `3-fluxos.md`, seção "Documentação que contradiz o código".

---

## Preparação

### Ambiente
- Backend: NestJS + Prisma 7 + PostgreSQL local (sem Docker, conforme `decisoes-tecnicas.md`). Subir com `npm run start:dev` em `backend/`.
- Frontend: React + Vite em `frontend/` (`npm run dev`, porta 5173). O Vite faz proxy de `/api` para o backend.
- Autenticação: Keycloak local com o realm `estoque-cin` (`docs/keycloak/realm-dev.json`). Alternativa para testes de tela: `AUTH_DEV_USUARIO=admin|gestor|consulta` no `.env` do backend, nunca com `NODE_ENV=production`.
- Banco de homologação: uma base limpa, sem dados reais. Não usar o banco de demonstração do seed sem checar o sufixo.

### Contas (uma por perfil)
Criar no Keycloak local (ou usar os usuários do `realm-dev.json`). Todas com senha de teste, nunca de produção.

| Conta | Perfil no sistema | Como ficar com esse perfil |
|---|---|---|
| Admin | `admin` (papel global) | papel `admin` no Keycloak |
| Gestor A | gestor no **Estoque Almoxarifado** | grupo "Almoxarifado" com permissão GERENCIAR nesse estoque |
| Gestor B | gestor no **Estoque Laboratório** | grupo "Laboratório" com permissão GERENCIAR nesse estoque |
| Consulta | consulta no **Estoque Almoxarifado** | grupo "Consulta Almox" com permissão CONSULTAR nesse estoque |
| Chefia | `gestor_consulta` (papel global, sem grupo) | papel `gestor_consulta`, sem grupo |
| Sem grupo | nenhum acesso | usuário sem papel e sem grupo |

Criar, como Admin, os estoques **Almoxarifado** e **Laboratório** e as categorias **Expediente**, **Água mineral** e **Equipamentos de TI** antes da rodada.

### Dados fictícios
- Produto de consumo: "Papel A4" (CONSUMO, unidade `resma`, categoria Expediente, código `A001`).
- Produto de consumo: "Galão de água 20L" (CONSUMO, unidade `galão 20L`, categoria Água mineral).
- Produto patrimonial: "Notebook Dell 14" (PATRIMONIAL, unidade `und`, categoria Equipamentos de TI).
- Bens: 3 notebooks no Almoxarifado, com tombamentos fictícios `TB-0001`, `TB-0002`, `TB-0003`. Um deles com setor proprietário "Gerência de Sistemas" (bem de outro setor).
- Tomadores fictícios: um ALUNO, um SERVIDOR e um CELETISTA_TERCEIRIZADO. CPF e telefone inventados (ex.: CPF `000.000.000-00`). Não usar dados reais de pessoas.
- Um PDF de exemplo e uma imagem JPEG/PNG para o termo assinado, e um arquivo `.txt` renomeado para `.pdf` (teste negativo).

### Regras de processo
- Bug encontrado vira **registro** no roteiro (ficha de Reprovado), não correção no meio da rodada.
- Quem executa anota: resultado, perfil usado, passos feitos e print quando o resultado for Reprovado.
- Um teste por conta: não trocar de perfil no meio de um caso, exceto quando o caso pedir.

---

## Bloco A — Acesso, usuários e grupos

**TG-001 — Entrar com perfil admin** · Perfil: Admin.
1. Abrir o sistema e fazer login pelo Keycloak.
2. Confirmar que o menu mostra Dashboard, Estoques, Produtos, Movimentações, Empréstimos, Termos, Tomadores, Relatórios, Usuários e Permissões, e Configurações.

Resultado: [ ] Aprovado [ ] Reprovado [ ] Bloqueado [ ] Não se aplica

**TG-002 — Usuário sem grupo entra e não vê nada** · Perfil: Sem grupo.
1. Fazer login.
2. Confirmar que o menu mostra "Sem acesso a estoques" e que nenhuma tela de gestão aparece.
3. Tentar abrir `/estoques` pela barra de endereço.

Esperado: redireciona para o Dashboard.

Resultado: [ ] Aprovado [ ] Reprovado [ ] Bloqueado [ ] Não se aplica

**TG-003 — Gestor não acessa a tela de usuários** · Perfil: Gestor A.
1. Tentar abrir `/usuarios` pela barra de endereço.
2. Procurar o item "Usuários e Permissões" no menu.

Esperado: redireciona para o Dashboard; o item não aparece no menu.

Resultado: [ ] Aprovado [ ] Reprovado [ ] Bloqueado [ ] Não se aplica

**TG-004 — Consulta não acessa Movimentações** · Perfil: Consulta.
1. Abrir `/movimentacoes` pela barra de endereço.

Esperado: redireciona para o Dashboard.

Resultado: [ ] Aprovado [ ] Reprovado [ ] Bloqueado [ ] Não se aplica

**TG-005 — Criar grupo** · Perfil: Admin.
1. Abrir Usuários e Permissões > aba Grupos > "Novo grupo".
2. Preencher nome "Teste grupo" e salvar.
3. Repetir criando outro grupo com o mesmo nome "Teste grupo".

Esperado: o primeiro aparece na lista com 0 membros. O segundo mostra "Já existe um registro com esses dados." e não é criado.

Resultado: [ ] Aprovado [ ] Reprovado [ ] Bloqueado [ ] Não se aplica

**TG-006 — Adicionar membro e definir permissão** · Perfil: Admin.
1. Abrir o grupo "Almoxarifado" e adicionar o usuário Gestor A.
2. Em Permissões, definir o estoque Almoxarifado como GERENCIAR.
3. Conferir que aparece o nível GERENCIAR na lista do grupo.

Resultado: [ ] Aprovado [ ] Reprovado [ ] Bloqueado [ ] Não se aplica

**TG-007 — Remover permissão de um estoque** · Perfil: Admin.
1. No grupo "Consulta Almox", remover a permissão do estoque Almoxarifado.
2. Logar como Consulta e abrir `/estoques`.

Esperado: o estoque Almoxarifado some da lista da Consulta.

Resultado: [ ] Aprovado [ ] Reprovado [ ] Bloqueado [ ] Não se aplica

**TG-008 — Desativar usuário** · Perfil: Admin.
1. Na aba Usuários, desativar o usuário Consulta.
2. Tentar desativar o próprio usuário Admin.
3. Logar como Consulta.

Esperado no passo 2: "Você não pode desativar a si mesmo." Esperado no passo 3: o login não entra (aparece erro de acesso desativado).

Resultado: [ ] Aprovado [ ] Reprovado [ ] Bloqueado [ ] Não se aplica

**TG-009 — Excluir grupo** · Perfil: Admin.
1. Excluir o grupo "Teste grupo" (confirmar a exclusão).
2. Conferir que ele sai da lista.

Resultado: [ ] Aprovado [ ] Reprovado [ ] Bloqueado [ ] Não se aplica

**TG-010 — Permissão nova não aparece sem recarregar** · Perfil: Admin e Gestor A.
1. Logado como Gestor A, deixar o menu aberto.
2. Como Admin, remover a permissão GERENCIAR do Gestor A no Almoxarifado.
3. Voltar à aba do Gestor A sem recarregar a página, aguardar alguns minutos e navegar para Estoques.

Bug provável: o perfil do usuário fica em cache por 5 minutos (`frontend/src/auth/usuario.ts:19`). O menu pode continuar mostrando os botões de gestão até recarregar a página.

Resultado: [ ] Aprovado [ ] Reprovado [ ] Bloqueado [ ] Não se aplica

---

## Bloco B — Estoques, categorias, produtos e estoque mínimo

**TG-011 — Criar estoque como Admin** · Perfil: Admin.
1. Em Estoques, clicar em "Novo estoque", preencher nome "Estoque Teste", localização "Bloco A, sala 2" e salvar.
2. Conferir o card e a mensagem "Estoque salvo com sucesso.".

Resultado: [ ] Aprovado [ ] Reprovado [ ] Bloqueado [ ] Não se aplica

**TG-012 — Estoque com nome repetido** · Perfil: Admin.
1. Criar outro estoque com o nome "Estoque Teste".

Esperado: "Já existe um registro com esses dados.".

Resultado: [ ] Aprovado [ ] Reprovado [ ] Bloqueado [ ] Não se aplica

**TG-013 — Gestor não cria estoque** · Perfil: Gestor A.
1. Abrir Estoques.

Esperado: não aparece o botão "Novo estoque" nem "Editar".

Resultado: [ ] Aprovado [ ] Reprovado [ ] Bloqueado [ ] Não se aplica

**TG-014 — Consulta vê o estoque, sem gestão** · Perfil: Consulta.
1. Abrir Estoques.

Esperado: o card do Almoxarifado mostra "Somente consulta"; não há botões de criar ou editar.

Resultado: [ ] Aprovado [ ] Reprovado [ ] Bloqueado [ ] Não se aplica

**TG-015 — Estoque sem botão de excluir (gap conhecido)** · Perfil: Admin.
A rota de exclusão de estoque existe no back, mas a tela não tem o botão. Ver decisão em "Gaps conhecidos".

Resultado: [ ] Não se aplica (gap conhecido)

**TG-016 — Criar categoria e produto** · Perfil: Gestor A.
1. Em Produtos > Catálogo, clicar em "Nova categoria" e criar "Limpeza".
2. Clicar em "Novo produto" e criar "Detergente", categoria Limpeza, unidade `und`, tipo CONSUMO.
3. Confirmar que o produto aparece na lista com o filtro "Todos".

Resultado: [ ] Aprovado [ ] Reprovado [ ] Bloqueado [ ] Não se aplica

**TG-017 — Produto com código repetido** · Perfil: Gestor A.
1. Criar produto "Outro papel" com código `A001` (já usado por Papel A4).

Esperado: "Já existe um registro com esses dados.".

Resultado: [ ] Aprovado [ ] Reprovado [ ] Bloqueado [ ] Não se aplica

**TG-018 — Não trocar o tipo de controle com histórico** · Perfil: Gestor A.
1. Editar o produto "Papel A4" (já tem movimentações) e mudar o tipo para PATRIMONIAL.

Esperado: "Não é possível alterar o tipo de controle de produto com bens ou movimentações.".

Resultado: [ ] Aprovado [ ] Reprovado [ ] Bloqueado [ ] Não se aplica

**TG-019 — Excluir produto em uso** · Perfil: Admin.
1. Tentar excluir o produto "Papel A4" (que tem movimentações).

Esperado: o sistema recusa e a mensagem deixa claro que o item está em uso. Mensagem de referência: "Registro relacionado não existe ou ainda está em uso.".

Resultado: [ ] Aprovado [ ] Reprovado [ ] Bloqueado [ ] Não se aplica

**TG-020 — Desativar produto** · Perfil: Gestor A.
1. Editar "Detergente", marcar como inativo e salvar.
2. Tentar registrar uma entrada desse produto (ver TG-030).

Esperado: o produto some da seleção de movimentação.

Resultado: [ ] Aprovado [ ] Reprovado [ ] Bloqueado [ ] Não se aplica

**TG-021 — Consulta não altera o catálogo** · Perfil: Consulta.
1. Abrir Produtos pela barra de endereço.

Esperado: redireciona para o Dashboard (a tela é só para Admin e Gestor).

Resultado: [ ] Aprovado [ ] Reprovado [ ] Bloqueado [ ] Não se aplica

**TG-022 — Chefia sem grupo no catálogo** · Perfil: Chefia (gestor_consulta).
1. Logar e tentar abrir Produtos.

Esperado (decisão pendente, ver `3-fluxos.md`): o front não mostra a tela para o perfil consulta, e o back responde 403 "É necessário acesso a ao menos um estoque para consultar o catálogo.". Registrar o que aparece na tela.

Resultado: [ ] Aprovado [ ] Reprovado [ ] Bloqueado [ ] Não se aplica

**TG-023 — Definir estoque mínimo** · Perfil: Gestor A.
1. Em Produtos > Estoque mínimo, escolher Almoxarifado e o produto "Papel A4", quantidade mínima 5, e salvar.
2. Conferir "Mínimo atualizado." e a linha na tabela com Mínimo 5.

Resultado: [ ] Aprovado [ ] Reprovado [ ] Bloqueado [ ] Não se aplica

**TG-024 — Mínimo não some ao trocar de estoque** · Perfil: Gestor A.
1. Depois de salvar o mínimo (TG-023), trocar o estoque no seletor, sem mudar o produto.

Esperado: a mensagem "Mínimo atualizado." some ao trocar estoque, produto ou quantidade. Corrigido em 02/12/2026 (`frontend/src/paginas/gestao/Produtos.tsx`). Registrar se ainda persistir.

Resultado: [ ] Aprovado [ ] Reprovado [ ] Bloqueado [ ] Não se aplica

**TG-025 — Mínimo negativo** · Perfil: Gestor A.
1. Tentar salvar o mínimo com quantidade `-1`.

Esperado: recusado. Registrar a mensagem exibida.

Resultado: [ ] Aprovado [ ] Reprovado [ ] Bloqueado [ ] Não se aplica

**TG-026 — Gestor de outro estoque não altera o mínimo** · Perfil: Gestor B.
1. Tentar definir o mínimo do produto no Almoxarifado (o Gestor B não tem acesso a esse estoque).

Esperado: o estoque não aparece no seletor. Se forçado pela API, responde 404 "Estoque não encontrado.".

Resultado: [ ] Aprovado [ ] Reprovado [ ] Bloqueado [ ] Não se aplica

---

## Bloco C — Movimentações e saldo

**TG-027 — Saldo de consumo começa em zero** · Perfil: Gestor A.
1. Abrir Movimentações, escolher Almoxarifado.
2. Conferir o saldo de "Papel A4" no formulário de entrada.

Esperado: 0 (ou o saldo da rodada, se já houve movimentação).

Resultado: [ ] Aprovado [ ] Reprovado [ ] Bloqueado [ ] Não se aplica

**TG-028 — Entrada com quantidade zero** · Perfil: Gestor A.
1. Registrar entrada de "Papel A4" com quantidade `0`.

Esperado: recusado. A quantidade deve ser maior que zero.

Resultado: [ ] Aprovado [ ] Reprovado [ ] Bloqueado [ ] Não se aplica

**TG-029 — Entrada normal** · Perfil: Gestor A.
1. Registrar entrada de "Papel A4", quantidade `10`, fornecedor "Papelaria Teste".
2. Conferir o saldo no formulário: 10.

Resultado: [ ] Aprovado [ ] Reprovado [ ] Bloqueado [ ] Não se aplica

**TG-030 — Água mineral exige nota fiscal e fornecedor** · Perfil: Gestor A.
1. Registrar entrada de "Galão de água 20L", quantidade `5`, sem nota fiscal nem fornecedor.

Esperado: "Nota fiscal e fornecedor são obrigatórios na categoria Água mineral.".
2. Repetir com nota fiscal `NF-123` e fornecedor "Água Teste". Esperado: aceito.

Resultado: [ ] Aprovado [ ] Reprovado [ ] Bloqueado [ ] Não se aplica

**TG-031 — Água mineral: outras categorias não exigem** · Perfil: Gestor A.
1. Registrar entrada de "Detergente" (categoria Limpeza), quantidade `2`, sem nota fiscal nem fornecedor.

Esperado: aceito.

Resultado: [ ] Aprovado [ ] Reprovado [ ] Bloqueado [ ] Não se aplica

**TG-032 — Saída acima do saldo** · Perfil: Gestor A.
1. Com saldo de "Papel A4" em 10, registrar saída de `11`.

Esperado: "Saldo insuficiente: há 10 resma neste estoque.".

Resultado: [ ] Aprovado [ ] Reprovado [ ] Bloqueado [ ] Não se aplica

**TG-033 — Saída dentro do saldo** · Perfil: Gestor A.
1. Registrar saída de `3`.
2. Conferir o saldo: 7.

Resultado: [ ] Aprovado [ ] Reprovado [ ] Bloqueado [ ] Não se aplica

**TG-034 — Contagem com diferença negativa** · Perfil: Gestor A.
1. Com saldo 7, abrir a aba Contagens e informar contado `4`.
2. Conferir a prévia: "Saldo 7 → contado 4: diferença de -3.".
3. Confirmar o registro e conferir o saldo: 4.

Resultado: [ ] Aprovado [ ] Reprovado [ ] Bloqueado [ ] Não se aplica

**TG-035 — Contagem com diferença positiva** · Perfil: Gestor A.
1. Com saldo 4, informar contado `10`. Prévia esperada: diferença de +6. Confirmar; saldo 10.

Resultado: [ ] Aprovado [ ] Reprovado [ ] Bloqueado [ ] Não se aplica

**TG-036 — Contagem igual ao saldo** · Perfil: Gestor A.
1. Com saldo 10, informar contado `10`.

Esperado: prévia "Bate com o saldo (10).". Ao confirmar, o registro é gravado com diferença zero.

Resultado: [ ] Aprovado [ ] Reprovado [ ] Bloqueado [ ] Não se aplica

**TG-037 — Transferência para o mesmo estoque** · Perfil: Gestor A.
1. Registrar transferência de "Papel A4", quantidade `2`, destino Almoxarifado (o mesmo de origem).

Esperado: "O estoque de destino deve ser diferente do de origem.".

Resultado: [ ] Aprovado [ ] Reprovado [ ] Bloqueado [ ] Não se aplica

**TG-038 — Transferência entre estoques** · Perfil: Gestor A (origem) e Gestor B (destino).
1. Com Gestor A (GERENCIAR no Almoxarifado), transferir `2` de "Papel A4" do Almoxarifado para o Laboratório.
2. Conferir: origem 8 (com saldo 10 antes da transferência, da entrada do TG-029 e sem saídas), destino 2 no Laboratório.
3. Registrar se o Gestor A consegue ver o saldo do Laboratório. A transferência não exige GERENCIAR no destino; a visibilidade do destino fica a critério da tela (ver F11).

Resultado: [ ] Aprovado [ ] Reprovado [ ] Bloqueado [ ] Não se aplica

**TG-039 — Transferência acima do saldo** · Perfil: Gestor A.
1. Transferir `100` de "Papel A4" para o Laboratório.

Esperado: "Saldo insuficiente: há 8 resma neste estoque.".

Resultado: [ ] Aprovado [ ] Reprovado [ ] Bloqueado [ ] Não se aplica

**TG-040 — Movimentação com data futura** · Perfil: Gestor A.
1. Registrar entrada de "Papel A4" com data amanhã.

Esperado: "A data da movimentação não pode ser no futuro.".

Resultado: [ ] Aprovado [ ] Reprovado [ ] Bloqueado [ ] Não se aplica

**TG-041 — Estornar uma entrada** · Perfil: Gestor A.
1. Em Movimentações, escolher a entrada de 10 de Papel A4 e clicar em Estornar, com motivo "Lançamento errado".
2. Conferir o saldo: volta ao valor anterior à entrada.

Resultado: [ ] Aprovado [ ] Reprovado [ ] Bloqueado [ ] Não se aplica

**TG-042 — Estornar entrada com saldo consumido** · Perfil: Gestor A.
Pré-condição: entrada de 10, saída de 8 (saldo 2).
1. Estornar a entrada de 10.

Esperado: "Saldo insuficiente: há 2 resma neste estoque.". Nada é estornado.

Resultado: [ ] Aprovado [ ] Reprovado [ ] Bloqueado [ ] Não se aplica

**TG-043 — Estorno já feito** · Perfil: Gestor A.
1. Tentar estornar de novo a entrada do TG-041.

Esperado: "Esta movimentação já foi estornada.".

Resultado: [ ] Aprovado [ ] Reprovado [ ] Bloqueado [ ] Não se aplica

**TG-044 — Contagem não é estornada** · Perfil: Gestor A.
1. Tentar estornar uma contagem.

Esperado: "Contagem não é estornada: registre uma nova contagem.".

Resultado: [ ] Aprovado [ ] Reprovado [ ] Bloqueado [ ] Não se aplica

**TG-045 — Estorno de transferência** · Perfil: Gestor A.
1. Estornar a transferência do TG-038.
2. Conferir: origem volta ao saldo anterior; destino volta a zero.

Resultado: [ ] Aprovado [ ] Reprovado [ ] Bloqueado [ ] Não se aplica

**TG-046 — Consulta não registra movimentação** · Perfil: Consulta.
1. Abrir Movimentações pela barra de endereço.

Esperado: redireciona para o Dashboard (a tela não existe para o perfil consulta).
2. Chamar a API de entrada diretamente (ex.: pelo Swagger em `/api/docs`, fora de produção) como Consulta.

Esperado: 403 "Você só tem permissão de consulta neste estoque.".

Resultado: [ ] Aprovado [ ] Reprovado [ ] Bloqueado [ ] Não se aplica

**TG-047 — Filtro de movimentações por período** · Perfil: Gestor A.
1. Filtrar de `2026-12-10` até `2026-12-01`.

Esperado: "A data inicial não pode ser depois da data final.".

Resultado: [ ] Aprovado [ ] Reprovado [ ] Bloqueado [ ] Não se aplica

**TG-048 — Alerta de estoque baixo** · Perfil: Gestor A.
Pré-condição: mínimo do Papel A4 = 5 (TG-023).
1. Com saldo 6, conferir que não há alerta.
2. Saída de 1 (saldo 5). Conferir que aparece "Estoque baixo" no formulário e no Dashboard.

Esperado: alerta com saldo igual ao mínimo (regra "menor ou igual", ESCOPO 5.6).

Resultado: [ ] Aprovado [ ] Reprovado [ ] Bloqueado [ ] Não se aplica

**TG-049 — Alertas desligados** · Perfil: Admin.
1. Em Configurações, desligar "Alertas de estoque baixo" e salvar.
2. Abrir o Dashboard como Gestor A.

Esperado: a seção de alertas não lista nada, mesmo com saldo abaixo do mínimo.

Resultado: [ ] Aprovado [ ] Reprovado [ ] Bloqueado [ ] Não se aplica

---

## Bloco D — Bens patrimoniais

**TG-050 — Cadastrar bem com tombamento** · Perfil: Gestor A.
1. Em Produtos > Bens patrimoniais, cadastrar "Notebook Dell 14", tombamento `TB-0001`, estoque Almoxarifado, situação DISPONIVEL, setor GERINFRA.
2. Conferir que aparece na lista.
3. Em Movimentações, conferir uma ENTRADA de quantidade 1 com a observação "Cadastro de bem patrimonial".

Resultado: [ ] Aprovado [ ] Reprovado [ ] Bloqueado [ ] Não se aplica

**TG-051 — Bem sem tombamento e sem número de série** · Perfil: Gestor A.
1. Cadastrar bem sem tombamento e sem número de série.

Esperado: "Informe tombamento ou número de série.".

Resultado: [ ] Aprovado [ ] Reprovado [ ] Bloqueado [ ] Não se aplica

**TG-052 — Bem com número de série** · Perfil: Gestor A.
1. Cadastrar bem sem tombamento, com número de série `SN-998877`.

Esperado: aceito.

Resultado: [ ] Aprovado [ ] Reprovado [ ] Bloqueado [ ] Não se aplica

**TG-053 — Tombamento repetido** · Perfil: Gestor A.
1. Cadastrar outro bem com tombamento `TB-0001`.

Esperado: "Os dados foram alterados durante a operação ou já estão em uso. Atualize e tente novamente." (texto genérico de conflito; registrar se a mensagem é clara para o usuário).

Resultado: [ ] Aprovado [ ] Reprovado [ ] Bloqueado [ ] Não se aplica

**TG-054 — Apagar o tombamento pela tela** · Perfil: Gestor A.
Pré-condição: bem com tombamento e número de série.
1. Editar o bem e apagar o campo tombamento. Salvar.

Esperado: o campo fica vazio após salvar (o número de série mantém o bem identificado).

Resultado: [ ] Aprovado [ ] Reprovado [ ] Bloqueado [ ] Não se aplica

**TG-055 — Apagar tombamento e número de série juntos** · Perfil: Gestor A.
1. Em um bem que tem os dois, apagar ambos e salvar.

Esperado: "Informe tombamento ou número de série.".

Resultado: [ ] Aprovado [ ] Reprovado [ ] Bloqueado [ ] Não se aplica

**TG-056 — Bem de outro setor não é movimentado** · Perfil: Gestor A.
1. Tentar mudar a situação ou o estoque do bem `TB-0003` (setor proprietário "Gerência de Sistemas").

Esperado: "Bem de outro setor está apenas sob guarda e não pode ser movimentado pela GERINFRA.".

Resultado: [ ] Aprovado [ ] Reprovado [ ] Bloqueado [ ] Não se aplica

**TG-057 — Bem emprestado não é editado** · Perfil: Gestor A.
Pré-condição: bem `TB-0001` emprestado (ver TG-070).
1. Tentar editar o bem.

Esperado: o botão "Editar" não aparece; se forçado, "Devolva o bem antes de alterar seu cadastro.".

Resultado: [ ] Aprovado [ ] Reprovado [ ] Bloqueado [ ] Não se aplica

**TG-058 — Dar baixa em bem** · Perfil: Gestor A.
1. Editar `TB-0002` e mudar a situação para BAIXADO.
2. Conferir em Movimentações uma movimentação do tipo BAIXA.

Resultado: [ ] Aprovado [ ] Reprovado [ ] Bloqueado [ ] Não se aplica

**TG-059 — Histórico do bem** · Perfil: Gestor A.
1. Abrir o histórico de `TB-0001`.

Esperado: a lista mostra o cadastro (ENTRADA) e, depois, o empréstimo (TG-070).

Resultado: [ ] Aprovado [ ] Reprovado [ ] Bloqueado [ ] Não se aplica

**TG-060 — Consulta vê bens, sem editar** · Perfil: Consulta.
1. Abrir a lista de bens do Almoxarifado pela tela permitida.

Esperado: a tela de bens só existe dentro de Produtos, que o perfil consulta não acessa (ver TG-021). Não há botão de cadastro para este perfil. Registrar se algum caminho diferente mostra o botão.

Resultado: [ ] Aprovado [ ] Reprovado [ ] Bloqueado [ ] Não se aplica

**TG-061 — Busca de bem por tombamento** · Perfil: Gestor A.
1. Digitar `TB-0002` no campo de busca.

Esperado: só o bem `TB-0002` aparece.

Resultado: [ ] Aprovado [ ] Reprovado [ ] Bloqueado [ ] Não se aplica

---

## Bloco E — Tomadores e empréstimos

**TG-062 — Cadastrar tomador ALUNO** · Perfil: Gestor A.
1. Em Tomadores, criar ALUNO com nome, CPF `000.000.000-00`, curso, telefone e e-mail.
2. Conferir que o tomador aparece na lista.

Resultado: [ ] Aprovado [ ] Reprovado [ ] Bloqueado [ ] Não se aplica

**TG-063 — Campos obrigatórios por vínculo** · Perfil: Gestor A.
1. Criar ALUNO sem curso.

Esperado: mensagem de campos obrigatórios que cita "curso".
2. Criar SERVIDOR sem SIAPE. Esperado: campos obrigatórios que citam "siape".
3. Criar CELETISTA_TERCEIRIZADO com CPF de 10 dígitos.

Esperado: "CPF deve conter 11 dígitos.".

Resultado: [ ] Aprovado [ ] Reprovado [ ] Bloqueado [ ] Não se aplica

**TG-064 — E-mail inválido** · Perfil: Gestor A.
1. Criar ALUNO com e-mail `teste@`.

Esperado: "Informe um e-mail válido.".

Resultado: [ ] Aprovado [ ] Reprovado [ ] Bloqueado [ ] Não se aplica

**TG-065 — CPF repetido** · Perfil: Gestor A.
1. Criar outro ALUNO com o mesmo CPF.

Esperado: "Já existe um registro com esses dados.".

Resultado: [ ] Aprovado [ ] Reprovado [ ] Bloqueado [ ] Não se aplica

**TG-066 — Máscara de CPF para quem não gerencia** · Perfil: Consulta (sem acesso a Tomadores pelo menu; testar pela API) e Gestor B.
1. Com Gestor B, abrir o tomador ALUNO cadastrado pelo Gestor A, sem empréstimo no Laboratório.

Esperado: CPF e telefone mascarados (`***.***.***-**`). SIAPE, e-mail e curso aparecem.

Resultado: [ ] Aprovado [ ] Reprovado [ ] Bloqueado [ ] Não se aplica

**TG-067 — Editar tomador de outro gestor** · Perfil: Gestor B.
1. Tentar editar o tomador do TG-066.

Esperado: recusado, com "Você só pode editar tomadores que cadastrou ou que tenham empréstimo num estoque que você gerencia.".

Resultado: [ ] Aprovado [ ] Reprovado [ ] Bloqueado [ ] Não se aplica

**TG-068 — Tomador com empréstimo não é excluído** · Perfil: Admin.
Pré-condição: tomador com empréstimo (TG-070).
1. Tentar excluir o tomador pela API (a tela não tem o botão; ver gaps).

Esperado: "Tomador com empréstimos não pode ser excluído.".

Resultado: [ ] Aprovado [ ] Reprovado [ ] Bloqueado [ ] Não se aplica

**TG-069 — Excluir tomador sem empréstimo (gap conhecido)** · Perfil: Admin.
A tela de tomadores não tem botão de excluir. Não há caso de tela para esta ação.

Resultado: [ ] Não se aplica (gap conhecido)

**TG-070 — Novo empréstimo de bem** · Perfil: Gestor A.
1. Em Empréstimos, criar empréstimo do tomador ALUNO, estoque Almoxarifado, bem `TB-0001`, prazo deixado no padrão.
2. Conferir o número do termo (ex.: `001/2026`) e o prazo: hoje + 7 dias (padrão da configuração).
3. Conferir que o bem `TB-0001` passa para EMPRESTADO.

Resultado: [ ] Aprovado [ ] Reprovado [ ] Bloqueado [ ] Não se aplica

**TG-071 — Prazo indefinido só para SERVIDOR** · Perfil: Gestor A.
1. Criar empréstimo para o ALUNO com "Prazo indefinido" marcado.

Esperado: "Prazo indefinido é permitido somente para servidores.".
2. Repetir com o SERVIDOR. Esperado: aceito, e o termo mostra "INDEFINIDO".

Resultado: [ ] Aprovado [ ] Reprovado [ ] Bloqueado [ ] Não se aplica

**TG-072 — Prazo no passado** · Perfil: Gestor A.
1. Criar empréstimo com prazo de ontem.

Esperado: "O prazo deve ser uma data a partir de hoje.".

Resultado: [ ] Aprovado [ ] Reprovado [ ] Bloqueado [ ] Não se aplica

**TG-073 — Bem já emprestado** · Perfil: Gestor A.
1. Criar outro empréstimo com `TB-0001` (já emprestado).

Esperado: "Escolha apenas bens disponíveis da GERINFRA neste estoque.".

Resultado: [ ] Aprovado [ ] Reprovado [ ] Bloqueado [ ] Não se aplica

**TG-074 — Bem de outro setor não é emprestado** · Perfil: Gestor A.
1. Tentar emprestar `TB-0003`.

Esperado: "Escolha apenas bens disponíveis da GERINFRA neste estoque.".

Resultado: [ ] Aprovado [ ] Reprovado [ ] Bloqueado [ ] Não se aplica

**TG-075 — Devolução parcial** · Perfil: Gestor A.
Pré-condição: empréstimo com 2 bens GERINFRA disponíveis no Almoxarifado (não usar `TB-0003`, que é de outro setor).
1. Devolver só um bem, com "Condição dos bens" "Bom estado".
2. Conferir que o empréstimo fica em "Em aberto" com status parcial e que o bem devolvido volta a DISPONIVEL.
3. Devolver o outro bem.
4. Conferir que o empréstimo passa para "Devolvidos".

Resultado: [ ] Aprovado [ ] Reprovado [ ] Bloqueado [ ] Não se aplica

**TG-076 — Devolver item já devolvido** · Perfil: Gestor A.
1. Tentar devolver de novo o bem já devolvido no TG-075.

Esperado: "Selecione itens deste empréstimo que ainda não foram devolvidos.".

Resultado: [ ] Aprovado [ ] Reprovado [ ] Bloqueado [ ] Não se aplica

**TG-077 — Empréstimo atrasado** · Perfil: Gestor A.
Pré-condição: empréstimo com prazo de ontem. Para testar, criar com prazo de hoje e aguardar a virada do dia, ou ajustar a data do sistema em ambiente de teste.
1. No Dashboard, conferir que o empréstimo aparece em "Empréstimos em atraso".
2. Em Empréstimos, abrir a aba "Em atraso".

Esperado: o empréstimo aparece nas duas. Empréstimo com prazo de hoje ainda não está atrasado.

Resultado: [ ] Aprovado [ ] Reprovado [ ] Bloqueado [ ] Não se aplica

**TG-078 — Consulta não cria empréstimo** · Perfil: Consulta.
1. Abrir Empréstimos pela barra de endereço.

Esperado: redireciona para o Dashboard.

Resultado: [ ] Aprovado [ ] Reprovado [ ] Bloqueado [ ] Não se aplica

**TG-079 — Configurações de empréstimo** · Perfil: Admin.
1. Em Configurações, definir prazo padrão `10` e unidade de acautelamento "Setor Teste". Salvar.
2. Criar novo empréstimo e conferir o prazo (hoje + 10) e a unidade no termo.
3. Tentar salvar prazo `0` e `400`.

Esperado no passo 3: recusado (o prazo vai de 1 a 365).

Resultado: [ ] Aprovado [ ] Reprovado [ ] Bloqueado [ ] Não se aplica

**TG-080 — Gestor não altera configurações** · Perfil: Gestor A.
1. Abrir Configurações pela barra de endereço.

Esperado: redireciona para o Dashboard.

Resultado: [ ] Aprovado [ ] Reprovado [ ] Bloqueado [ ] Não se aplica

---

## Bloco F — Termos de responsabilidade

**TG-081 — Gerar PDF do termo de ALUNO** · Perfil: Gestor A.
1. Em Termos, abrir o termo `001/2026` e pré-visualizar.
2. Conferir: título "TERMO DE RESPONSABILIDADE Nº 001/2026", vínculo "Aluno", CPF e curso.
3. Baixar o PDF.

Resultado: [ ] Aprovado [ ] Reprovado [ ] Bloqueado [ ] Não se aplica

**TG-082 — Termo de SERVIDOR sem CPF** · Perfil: Gestor A.
1. Gerar o termo de um SERVIDOR.

Esperado: vínculo "Servidor público", SIAPE, lotação e cargo. Sem CPF.

Resultado: [ ] Aprovado [ ] Reprovado [ ] Bloqueado [ ] Não se aplica

**TG-083 — Termo de CELETISTA/TERCEIRIZADO** · Perfil: Gestor A.
1. Gerar o termo.

Esperado: vínculo "Celetista / Terceirizado", CPF, lotação e cargo.

Resultado: [ ] Aprovado [ ] Reprovado [ ] Bloqueado [ ] Não se aplica

**TG-084 — Termo com prazo indefinido** · Perfil: Gestor A.
1. Gerar o termo de um empréstimo com prazo indefinido (TG-071).

Esperado: "INDEFINIDO" no lugar da data.

Resultado: [ ] Aprovado [ ] Reprovado [ ] Bloqueado [ ] Não se aplica

**TG-085 — Anexar termo assinado (PDF)** · Perfil: Gestor A.
1. Em Termos, anexar o PDF de exemplo.

Esperado: status muda para assinado; o botão "Ver assinado" baixa o arquivo.

Resultado: [ ] Aprovado [ ] Reprovado [ ] Bloqueado [ ] Não se aplica

**TG-086 — Anexar imagem assinada** · Perfil: Gestor A.
1. Anexar uma imagem JPEG e depois uma PNG, no mesmo termo.

Esperado: as duas aceitas; a segunda substitui a primeira.

Resultado: [ ] Aprovado [ ] Reprovado [ ] Bloqueado [ ] Não se aplica

**TG-087 — Arquivo com extensão falsa** · Perfil: Gestor A.
1. Anexar o `.txt` renomeado para `.pdf`.

Esperado: "Formato inválido. Envie PDF, JPEG ou PNG.".

Resultado: [ ] Aprovado [ ] Reprovado [ ] Bloqueado [ ] Não se aplica

**TG-088 — Arquivo acima de 10 MB** · Perfil: Gestor A.
1. Anexar um PDF de mais de 10 MB.

Esperado: recusado com "O limite é de 10 MB.". Registrar a mensagem exata exibida.

Resultado: [ ] Aprovado [ ] Reprovado [ ] Bloqueado [ ] Não se aplica

**TG-089 — Termo sem arquivo assinado** · Perfil: Gestor A.
1. Em um termo sem assinado, clicar em "Ver assinado".

Esperado: "Termo assinado não anexado.".

Resultado: [ ] Aprovado [ ] Reprovado [ ] Bloqueado [ ] Não se aplica

**TG-090 — Termo restrito ao gestor** · Perfil: Gestor B.
1. Com Gestor B, tentar baixar o termo do Almoxarifado pela API ou pela tela de Termos.

Esperado: sem permissão ("Documentos restritos ao gestor" na tela; 404 ou 403 pela API).

Resultado: [ ] Aprovado [ ] Reprovado [ ] Bloqueado [ ] Não se aplica

**TG-091 — Numeração do termo reinicia por ano** · Perfil: Gestor A.
1. Conferir a numeração dos termos de 2026 (ex.: `001/2026`, `002/2026`).
2. Registrar que o cálculo é pelo maior número do ano (regra de `3-fluxos.md`, F-termo).

Resultado: [ ] Aprovado [ ] Reprovado [ ] Bloqueado [ ] Não se aplica

---

## Bloco G — Dashboard, relatórios e configurações

**TG-092 — Dashboard do admin** · Perfil: Admin.
1. Abrir o Dashboard. Conferir os cards: total de produtos, total de bens, empréstimos em aberto, alertas.
2. Conferir "movimentações hoje" contra a lista de movimentações do dia. Esperado: os dois números batem, inclusive com transferências recebidas (corrigido em 02/12/2026).

Bug provável: "Produtos" conta também produtos que só têm bens baixados ou doados (`backend/src/modules/operacoes/dashboard.service.ts`). Registrar o número exibido e o esperado.

Resultado: [ ] Aprovado [ ] Reprovado [ ] Bloqueado [ ] Não se aplica

**TG-093 — Dashboard filtrado por estoque** · Perfil: Gestor A.
1. Abrir o Dashboard.

Esperado: só dados do Almoxarifado (e outros estoques que o usuário gerencia ou consulta). Nada do Laboratório.

Resultado: [ ] Aprovado [ ] Reprovado [ ] Bloqueado [ ] Não se aplica

**TG-094 — Relatório de saldos** · Perfil: Consulta.
1. Abrir Relatórios, aba Saldos, filtro Almoxarifado.
2. Conferir o saldo de "Papel A4" e a separação do patrimonial por situação.
3. Exportar CSV e abrir no Excel.

Esperado: CSV com separador `;`, acentos corretos e valores iniciados por `=`, `+`, `@` ou `-` com apóstrofo.

Resultado: [ ] Aprovado [ ] Reprovado [ ] Bloqueado [ ] Não se aplica

**TG-095 — Relatório de atrasos e termos pendentes** · Perfil: Admin.
1. Abrir as abas Atrasos e "Termos sem assinatura".

Esperado: os empréstimos atrasados e os termos não assinados aparecem.

Resultado: [ ] Aprovado [ ] Reprovado [ ] Bloqueado [ ] Não se aplica

**TG-096 — Gestor não abre Relatórios** · Perfil: Gestor A.
1. Abrir `/relatorios` pela barra de endereço.

Esperado: redireciona para o Dashboard.

Resultado: [ ] Aprovado [ ] Reprovado [ ] Bloqueado [ ] Não se aplica

**TG-097 — Qualquer usuário lê configurações; só admin altera** · Perfil: Gestor A.
1. Pela API, `GET /api/configuracoes` como Gestor A.

Esperado: 200 com a configuração atual.
2. `PATCH /api/configuracoes` como Gestor A.

Esperado: 403 "Apenas a administração central.".

Resultado: [ ] Aprovado [ ] Reprovado [ ] Bloqueado [ ] Não se aplica

**TG-098 — Consulta de auditoria não é exibida na tela** · Perfil: Admin.
1. Conferir se há tela de auditoria no sistema.

Esperado: não há tela (gap conhecido; o ESCOPO 11 exige que escritas guardem usuário e data).

Resultado: [ ] Não se aplica (gap conhecido)

---

## Fora do escopo desta rodada

- Ordens de Serviço e manutenção predial (ESCOPO 8).
- Previsão de consumo (RF11), QR code e código de barras, aviso de atraso por e-mail, assinatura eletrônica, importação das planilhas reais, exportação em PDF.
- Integração com SIPAC.

## Gaps conhecidos — decidir antes de liberar para o cliente

1. **Setor dono do estoque (S-02):** o ESCOPO 5.4 permite emprestar bens cujo setor proprietário seja "o setor dono do estoque", mas o modelo não guarda esse dado. Hoje só bens da GERINFRA são emprestados. Decisão da equipe pendente.
2. **Excluir estoque, tomador e categoria pela tela:** as rotas existem no back; as telas não têm o botão. Decidir se entram nesta entrega.
3. **Chefia sem grupo no catálogo (TG-022):** o back recusa o catálogo ao `gestor_consulta` sem grupo, contrariando a regra de consulta global do papel. Decisão pendente (`decisoes-tecnicas.md`, "Pontos em aberto").
4. **Título do termo e numeração anual:** "Termo de Responsabilidade" para todos e reinício por ano foram adotados para a demonstração; a validação institucional segue pendente (ESCOPO 12).
5. **Histórico de auditoria:** o sistema grava usuário e método nas escritas bem-sucedidas, mas não grava tentativas com erro nem o recurso afetado.

## Fechamento (o que registrar ao final da rodada)

- Ambiente e referência do código (`27e149c` ou commit atual).
- Para cada Reprovado: caso, perfil, passos, print e mensagem exata exibida.
- Para cada Bloqueado: o que faltou para executar.
- Bugs prováveis (marcados "Bug provável" neste roteiro): confirmados ou não, com o que a tela mostrou.
- Decisões pendentes, listadas nos gaps, antes da rodada do cliente.
