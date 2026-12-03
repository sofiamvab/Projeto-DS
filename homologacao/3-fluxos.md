# Fluxos e comportamentos esperados

Tags:
- **CONFIRMADO**: lido no código (front e back, quando houver os dois) ou confirmado pelo time/cliente.
- **PARCIALMENTE CONFIRMADO**: lido em parte do código; falta conferir na tela.
- **VALIDAR**: existe no código, mas precisa de decisão do time ou do cliente sobre se é o esperado.

---

**F01 — Login e perfil (CONFIRMADO)**
Sem token, a API responde 401 "Token de acesso ausente.". Usuário desativado recebe 403 "Usuário desativado.". O usuário é criado no primeiro login e só é regravado quando nome, e-mail ou username mudam.

**F02 — Perfil do usuário em cache (VALIDAR)**
O perfil (papéis e estoques) fica em cache por 5 minutos no front (`frontend/src/auth/usuario.ts:19`). Mudança de permissão só aparece depois desse prazo ou ao recarregar a página. Decidir se é aceitável para o cliente.

**F03 — Matriz de permissões por estoque (CONFIRMADO)**
Admin tem GERENCIAR em todos os estoques. Gestor e consulta têm o maior nível entre os grupos. Sem nenhum vínculo no estoque, a API responde 404 "Estoque não encontrado.", para não revelar a existência do estoque. Só consulta que tenta escrever recebe 403 "Você só tem permissão de consulta neste estoque.".

**F04 — gestor_consulta (CONFIRMADO no back; VALIDAR no catálogo)**
O papel `gestor_consulta` lê todos os estoques e não altera nada. No catálogo (categorias e produtos), o back exige pelo menos um vínculo com estoque para leitura (`catalogo.guard.ts:38-44`). Isso contraria a regra de consulta global. Ver TG-022.

**F05 — Catálogo global (CONFIRMADO)**
Categorias e produtos não pertencem a um estoque. Quem gerencia algum estoque altera o catálogo inteiro. Essa é a decisão registrada em `decisoes-tecnicas.md` (Frente 2). Impacto: um gestor do Laboratório pode editar um produto usado pelo Almoxarifado.

**F06 — Produto com histórico não troca de tipo (CONFIRMADO)**
Trocar CONSUMO ↔ PATRIMONIAL só é possível sem bens e sem movimentações. Mensagem: "Não é possível alterar o tipo de controle de produto com bens ou movimentações.".

**F07 — Exclusão protegida por vínculos (CONFIRMADO)**
Produto, categoria e estoque em uso não são excluídos (FK do banco). A mensagem genérica é "Registro relacionado não existe ou ainda está em uso.". Pode ser pouco clara para o usuário. Decidir se a mensagem deve ser trocada.

**F08 — Estoque mínimo (CONFIRMADO)**
O mínimo é por produto e por estoque. Só produto de CONSUMO recebe mínimo na tela. A API aceita mínimo para produto PATRIMONIAL ou inativo, porque o service só checa se o produto existe (`estoques-minimos.service.ts:53-56`). Regra só no front.

**F09 — Saldo de consumo (CONFIRMADO)**
Saldo = soma de ENTRADA e AJUSTE_CONTAGEM, menos SAIDA, BAIXA e TRANSFERENCIA enviada, mais TRANSFERENCIA recebida. Movimentação estornada é ignorada. Exemplo: entrada 10, saída 3 → saldo 7.

**F10 — Contagem grava a diferença (CONFIRMADO)**
A contagem grava a diferença (contado − saldo atual), que pode ser negativa ou zero, e guarda o valor contado à parte. Exemplo: saldo 7, contado 4 → diferença −3. A regra "quantidade maior que zero" do ESCOPO 4 não vale para contagem. Decidir se o texto do ESCOPO deve ser ajustado.

**F11 — Transferência (CONFIRMADO)**
A origem precisa de GERENCIAR e o destino precisa ser outro estoque ativo. O saldo da origem não pode ficar negativo.

**F12 — Estorno (CONFIRMADO)**
Só ENTRADA, SAIDA e TRANSFERENCIA são estornáveis. Estorno de ENTRADA exige que o saldo atual cubra a quantidade. Estorno de transferência só aparece para o estoque de origem. Contagem não é estornada.

**F13 — Data de movimentação (CONFIRMADO)**
Data futura é recusada em entrada, saída e transferência. Contagem não tem data informada pelo usuário.

**F14 — Água mineral (CONFIRMADO)**
ENTRADA de produto da categoria Água mineral exige nota fiscal e fornecedor. A comparação de categoria ignora acento e maiúsculas. Outras categorias não exigem.

**F15 — Alerta de estoque baixo (CONFIRMADO)**
Alerta quando saldo ≤ mínimo (ESCOPO 5.6). Produto sem movimentação conta saldo zero. Bem patrimonial nunca gera alerta.

**F16 — Alertas desligados (CONFIRMADO)**
Com `alertasAtivos` falso, o Dashboard não lista alertas, mesmo com saldo abaixo do mínimo.

**F17 — Bem patrimonial (CONFIRMADO)**
Tombamento ou número de série é obrigatório. O cadastro de bem da GERINFRA gera ENTRADA de 1 unidade. Bem de outro setor (setor proprietário diferente de GERINFRA) é apenas guardado: não é movimentado nem emprestado pela GERINFRA.

**F18 — Edição de bem (CONFIRMADO)**
Bem emprestado não é editado (EMPRESTADO é recusado). Bem com histórico não troca de produto. Trocar de estoque gera TRANSFERENCIA. Mudar para BAIXADO gera BAIXA. DOADO não gera movimentação.

**F19 — Limpeza de tombamento e número de série (CONFIRMADO)**
Um dos dois pode ser apagado pela tela, desde que o outro fique preenchido. Apagar os dois é recusado.

**F20 — Saldo patrimonial (CONFIRMADO)**
Para produto PATRIMONIAL, o saldo é a contagem de bens por situação, com as 7 situações sempre presentes (zeradas quando não há bens). O total inclui BAIXADO, DOADO e EMPRESTADO.

**F21 — Histórico do bem some após transferência (VALIDAR)**
O histórico filtra as movimentações pelos estoques visíveis ao usuário (`operacoes.service.ts:301`). Depois que o bem sai para um estoque que o usuário não vê, o histórico antigo deixa de aparecer para ele. Decidir se o histórico deve mostrar tudo que o usuário já teve acesso.

**F22 — Empréstimo: regras (CONFIRMADO)**
Ordem de validação: tomador acessível; estoque ativo; bens disponíveis, da GERINFRA e do estoque; prazo indefinido só para SERVIDOR; prazo a partir de hoje (fuso America/Recife). Prazo omitido usa o padrão da configuração (7 dias de fábrica).

**F23 — Prazo indefinido (CONFIRMADO)**
Permitido só para SERVIDOR. Termo mostra "INDEFINIDO" no lugar da data.

**F24 — Atraso (CONFIRMADO)**
Empréstimo está atrasado quando não está devolvido, tem prazo, e o prazo é anterior a hoje (em Recife). No dia do prazo ainda não está atrasado. Empréstimo devolvido parcialmente com prazo vencido conta como atrasado.

**F25 — Status de devolução parcial (CONFIRMADO)**
Após uma devolução, se restam bens sem devolução, o status é DEVOLVIDO_PARCIAL; senão DEVOLVIDO. Bem devolvido volta a DISPONIVEL.

**F26 — Atraso parcial sem rótulo (VALIDAR)**
Empréstimo parcialmente devolvido e atrasado aparece só como "Em atraso"; não há rótulo separado para a devolução parcial.

**F27 — Termos: numeração (CONFIRMADO no código; VALIDAR com a GERINFRA)**
Numeração NNN/AAAA, reinicia a cada ano, pelo maior número do ano + 1, com trava de unicidade e transação serializável. O reinício anual e o formato dependem de confirmação institucional (ESCOPO 12).

**F28 — Termo: campos por vínculo (CONFIRMADO)**
ALUNO: nome, CPF, curso, telefone, e-mail. SERVIDOR: nome, SIAPE, lotação, cargo. CELETISTA/TERCEIRIZADO: nome, CPF, lotação, cargo, e-mail. O PDF mostra só o que o vínculo pede (SERVIDOR não leva CPF).

**F29 — Termo assinado: formato (CONFIRMADO)**
Aceita PDF, JPEG e PNG, validados pelo conteúdo do arquivo (assinatura binária), não pela extensão nem pelo tipo MIME. Limite de 10 MB. Um novo upload substitui o anterior, sem histórico.

**F30 — Termo assinado: acesso (CONFIRMADO)**
Baixar, gerar PDF e anexar exigem GERENCIAR no estoque do empréstimo. Download vem como anexo.

**F31 — Mensagem do limite de 10 MB (VALIDAR)**
A mensagem exata que o back devolve ao passar de 10 MB não foi confirmada no código. O front mostra "O limite é de 10 MB." antes de enviar. Registrar o texto exibido no TG-088.

**F32 — CPF e telefone mascarados (CONFIRMADO)**
Vê completo: admin, quem cadastrou o tomador, e quem gerencia algum estoque com empréstimo desse tomador. Os demais veem `***.***.***-**` e `(**) *****-****`. SIAPE, e-mail e curso nunca são mascarados. O PDF leva CPF e telefone completos, e é gerado só para quem gerencia.

**F33 — Editar tomador de outro gestor (VALIDAR)**
A tela de tomadores mostra o botão Editar para tomador com CPF mascarado, e o formulário abre com a máscara. O back recusa a edição com 403. A UX é confusa; decidir se o botão deve sumir (`frontend/src/paginas/tomadores/Tomadores.tsx:107-110`).

**F34 — Tomador com empréstimo não é excluído (CONFIRMADO)**
A API recusa a exclusão. A tela não tem o botão (gap conhecido).

**F35 — Link "Termo" do empréstimo (VALIDAR)**
O link leva para `/termos` sem filtrar pelo empréstimo (`frontend/src/paginas/gestao/Emprestimos.tsx:123`). O usuário precisa procurar o termo na lista.

**F36 — Dashboard: números (VALIDAR)**
- "Produtos" conta produtos com bens, mesmo que os bens estejam baixados ou doados (`dashboard.service.ts:51`).
- "Movimentações hoje" não conta a transferência recebida no destino (`dashboard.service.ts:43-48`).
- "Termos pendentes" inclui empréstimos já devolvidos sem termo assinado (`dashboard.service.ts:62-66`). Decidir se é intencional.

**F37 — Estoque inativo conta como acesso (VALIDAR)**
Ao montar o resumo de permissões, um estoque inativo ainda entra como acessível (`permissoes-estoque.service.ts:104-116`). Decidir se deve sair da lista.

**F38 — Excluir estoque apaga permissões (VALIDAR)**
Excluir um estoque remove em cascata as permissões dos grupos, sem aviso (`schema.prisma`, relação de `PermissaoEstoque`). Decidir se a exclusão deve ser bloqueada ou avisada.

**F39 — Auditoria (CONFIRMADO no código; VALIDAR com a GERINFRA)**
Só escritas bem-sucedidas são registradas (usuário, método e caminho). Tentativas que falham não ficam registradas, e o recurso afetado não é gravado. O ESCOPO 11 pede "quem fez e quando". Decidir se o registro atual atende.

**F40 — Erros de validação em inglês (VALIDAR)**
Mensagens de validação de DTO (ex.: campo obrigatório, tamanho máximo, enum) caem nos textos padrão do class-validator, que estão em inglês. Verificar no roteiro quais campos exibem texto em inglês e decidir se as mensagens devem ser traduzidas.

**F41 — Texto livre em campos (CONFIRMADO)**
Campos de texto em branco são gravados como string vazia em alguns cadastros (ex.: descrição de estoque, marca e modelo de produto). Não gera erro, mas o dado fica vazio em vez de nulo.

---

## Documentação que contradiz o código

- **ESCOPO 4 (movimentações):** diz `quantidade (>0)`, mas a contagem grava diferença que pode ser zero ou negativa. O código e o comentário em `movimentacoes.service.ts` seguem a contagem; o texto do ESCOPO não foi atualizado. Ver F10.
- **ESCOPO 5.4 (empréstimo):** permite bens do "setor dono do estoque", mas o modelo não tem esse dado. Ver S-02 em `docs/testes/defeitos.md`.
- **ESCOPO 11 (auditoria):** pede usuário e data de toda escrita. Tentativas com erro não são gravadas. Ver F39.
- **ESCOPO 12 (título e numeração do termo):** em aberto no escopo; a demonstração usa "Termo de Responsabilidade" e NNN/AAAA. Ver F27.
