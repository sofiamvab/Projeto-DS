# ESCOPO — Sistema de Estoque e Empréstimos (P02 · Equipe 11 · CIn/UFPE)

> Documento de referência para a equipe **e para a IA de código**.
> Se algo não estiver aqui ou estiver ambíguo, **pergunte antes de inventar** (campos, regras, telas).
> Itens marcados com **[A DECIDIR]** ainda não foram fechados pela equipe.

---

## 0. Como usar este documento com a IA

1. Este arquivo fica em `docs/ESCOPO.md` no repositório. Os arquivos de apoio ficam em `docs/referencias/`.
2. Ao abrir uma conversa com a IA, diga **qual frente** (seção 9) e **qual tarefa** você está fazendo, por exemplo:
   *"Leia @docs/ESCOPO.md. Sou da Frente 3 (Movimentações). Implemente o registro de ENTRADA no backend, seguindo as regras da seção 5.3."*
3. A IA deve:
   - respeitar a stack (seção 2) e o modelo de dados (seção 4); mudanças no modelo precisam ser combinadas com a equipe;
   - trabalhar em passos pequenos (um módulo/endpoint/tela por vez) e explicar o que fez;
   - não adicionar Docker, não trocar bibliotecas principais, não criar funcionalidades fora do escopo sem avisar;
   - escrever código, nomes de entidades e textos de interface em **português** (código pode usar nomes em pt sem acento, ex.: `emprestimo`, `movimentacao`).

---

## 1. Contexto

O tema do projeto é o **P02 — Controle de estoque + empréstimos** (nível intermediário), aplicado a um cliente real: a **GERINFRA (Gerência de Infraestrutura) do CIn/UFPE**.

**Problema:** setores e laboratórios controlam materiais em planilhas soltas (patrimônio, água mineral, copa, expediente), sem rastreabilidade de quem tirou o quê e quando. Os termos de empréstimo de bens (notebooks, projetores, equipamentos) são preenchidos à mão em Word, com três modelos diferentes conforme o tipo de pessoa, e os prazos de devolução não são acompanhados.

**Objetivo:** sistema **multiestoque** com:
- controle de acesso **por estoque**, via grupos de pessoas;
- tipos/categorias de produto;
- **tombamento patrimonial** para bens;
- registro de entrada e saída e saldo por estoque;
- **módulo de empréstimo** que gera o **Termo de Responsabilidade** (termo de responsabilidade de guarda e uso) vinculado a cada empréstimo;
- alerta de estoque baixo.

### Arquivos de apoio (colocar em `docs/referencias/`)
| Arquivo | O que tem | Uso |
|---|---|---|
| `mockup-abas.html` | Protótipo navegável das telas, com troca de perfil | Referência visual e de navegação do front |
| `Especificacao_de_Requisitos_GERINFRA.pdf` | Necessidades levantadas pela GERINFRA | Requisitos do cliente |
| `Sprint1_GERINFRA.md` | Problema + histórias de usuário RF01–RF27 | Requisitos e numeração RF |
| `Termo_Acautelamento_Aluno.docx`, `..._Servidor_2021.docx`, `..._Funcionario_FADE_2021.docx` | Modelos atuais dos termos | Layout e campos do termo gerado |
| `Planilha_Controle_estoque_Gerinfra_2024-2026.xlsx` | Cadastro de materiais (código, descrição, unidade, estoque mínimo, saldo), entradas, saídas por dia, copa, equipamentos da Gerência de Sistemas | Modelo de dados + carga inicial |
| `Controle_Agua_Mineral_2024-2026.xlsx` | Entregas de água 20 L por data, quantidade, nº da nota, fornecedor | Modelo de entrada com nota fiscal |

---

## 2. Stack e decisões técnicas

| Camada | Decisão |
|---|---|
| Back-end | **Node.js 24 + NestJS 11** (TypeScript) |
| Front-end | **React** (TypeScript). Sugestão: Vite, React Router, TanStack Query, `keycloak-js` |
| Autenticação | **Keycloak federado ao LDAP institucional** (OIDC). O backend valida o JWT do Keycloak |
| Banco de dados | **[A DECIDIR]**. Sugestão: **PostgreSQL** (relacional, bom para saldo/histórico e transações) |
| ORM | **[A DECIDIR]**. Sugestão: **Prisma** (migrations simples, tipagem forte, boa integração com NestJS). Alternativa: TypeORM |
| Docker | **Não usar por enquanto.** Postgres e Keycloak instalados localmente; o README deve explicar como subir tudo sem Docker |
| Geração de PDF | Sugestão: `pdfmake` no backend (sem dependência de navegador headless) |
| Validação | `class-validator` / `class-transformer` nos DTOs do NestJS |
| Documentação da API | Swagger (`@nestjs/swagger`) em `/api/docs` |

### Autenticação × autorização (importante)
- **Keycloak cuida de QUEM é o usuário** (login via LDAP) e de **papéis globais** (realm roles): `admin` e `gestor_consulta`.
- **O banco da aplicação cuida de O QUE o usuário pode fazer em cada estoque** (grupos → estoques). Isso não fica no Keycloak, porque muda com frequência e é regra de negócio.
- No primeiro acesso, o backend cria/atualiza o registro `Usuario` a partir do token (`sub`, nome, e-mail, username).
- **Ambiente de desenvolvimento:** sem acesso ao LDAP da UFPE, usar um realm local do Keycloak com usuários de teste (um por perfil). Documentar no README e exportar o realm em `docs/keycloak/realm-dev.json`.

### Estrutura de repositório sugerida
```
/backend      NestJS (src/modules/<modulo>/...)
/frontend     React
/docs         ESCOPO.md, referencias/, keycloak/
README.md     como instalar e rodar (sem Docker)
```
Módulos NestJS: `auth`, `usuarios`, `grupos`, `estoques`, `categorias`, `produtos`, `bens`, `movimentacoes`, `tomadores`, `emprestimos`, `termos`, `alertas`, `relatorios`.

---

## 3. Perfis de usuário

| Perfil | Como é definido | O que faz |
|---|---|---|
| **Administração central** (Responsável pela GERINFRA) | role `admin` no Keycloak | Tudo: cria estoques, grupos e permissões, vê todos os estoques, configurações |
| **Gestor de estoque** (almoxarife, responsável de laboratório) | membro de um grupo com permissão `GERENCIAR` em um estoque | Cadastra produtos/bens, registra movimentações e empréstimos **somente nos estoques do seu grupo** |
| **Consulta** (gestor/chefia) | role `gestor_consulta` ou grupo com permissão `CONSULTAR` | Vê saldos, empréstimos, relatórios; não altera nada |
| **Tomador / requisitante** | registro em `Tomador`; não precisa ter login no MVP | Pessoa que leva o item e assina o termo |

> O mockup tem um perfil "Solicitante interno" ligado a Ordens de Serviço. **OS está fora do MVP** (ver seção 8).

---

## 4. Modelo de dados (proposta inicial)

> Nomes indicativos. Toda tabela tem `id`, `criadoEm`, `atualizadoEm`. Toda ação de escrita registra **quem fez** (`usuarioId`).

**Acesso**
- `Usuario`: keycloakId (único), nome, email, username, ativo.
- `Grupo`: nome, descrição.
- `GrupoMembro`: grupoId, usuarioId.
- `PermissaoEstoque`: grupoId, estoqueId, nivel (`GERENCIAR` | `CONSULTAR`). Único por (grupo, estoque).

**Estoque e catálogo**
- `Estoque`: nome (ex.: Almoxarifado Central, Laboratório de Redes, Secretaria), descrição, localização (bloco/sala), ativo.
- `Categoria`: nome (ex.: Equipamentos de TI, Expediente, Copa e cozinha, Água mineral, Limpeza).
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
  - "Em atraso" **não é gravado**: é calculado (`status != DEVOLVIDO` e `prazoDevolucao < hoje`).

---

## 5. Regras de negócio

### 5.1 Controle de acesso
- Todo endpoint que lê ou altera dados de um estoque verifica a permissão do usuário naquele estoque (guard/decorator reutilizável, ex.: `@PermissaoEstoque('GERENCIAR')`).
- `admin` passa em todas as verificações.
- Listagens de dados por estoque retornam **apenas** os estoques (e seus bens, saldos, movimentações e empréstimos) que o usuário pode ver.
- **Catálogo compartilhado:** categorias e produtos são cadastros globais, sem vínculo direto com um estoque no modelo v1. `admin` pode consultar e alterar; usuários com `GERENCIAR` em algum estoque podem alterar esses cadastros globais; usuários com `CONSULTAR` ou `GERENCIAR` em algum estoque podem consultar. O catálogo não expõe dados operacionais dos estoques. O papel global `gestor_consulta` sem vínculo não libera o catálogo.
- O front esconde menus e botões sem permissão, mas **a regra vale no backend** (o front não é proteção).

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

### 5.5 Termo de Responsabilidade (PDF)
- Gerado a partir dos dados do empréstimo, seguindo o layout dos modelos `.docx`:
  1. Cabeçalho com o texto da IN nº 205/88 (copiar dos modelos).
  2. Título: "Termo de Responsabilidade Nº {numero}" **[A DECIDIR: os modelos de Servidor e Celetista usam o título "Termo de Acautelamento Provisório"]**.
  3. Dados do tomador conforme o tipo (seção 4).
  4. Unidade de acautelamento, data de abertura, data prevista de fechamento (ou "INDEFINIDO").
  5. Tabela "Bens Acautelados": Tombamento/Nº de Série | Denominação (descrição, marca, modelo).
  6. Declaração de Responsabilidade (texto fixo dos modelos).
  7. Assinaturas: **Detentor** (tomador) e **Servidor responsável** (usuário que registrou).
- O PDF pode ser baixado de novo a qualquer momento (gerado sob demanda a partir dos dados gravados).

### 5.6 Alerta de estoque baixo
- Quando o saldo de um produto em um estoque ficar **≤ estoque mínimo**, o item aparece em "Alertas de estoque baixo" (dashboard e listagem de produtos com etiqueta "Baixo").
- No MVP o alerta é **dentro do sistema** (calculado na consulta). E-mail fica nos extras.

---

## 6. Requisitos

### 6.1 MVP (obrigatório)
| ID | Requisito | Relação com GERINFRA |
|---|---|---|
| MVP-01 | Cadastro de múltiplos estoques | — |
| MVP-02 | Controle de acesso por estoque via grupos (gerenciar/consultar) | — |
| MVP-03 | Cadastro de categorias de produto | — |
| MVP-04 | Cadastro de produtos (consumo × patrimonial) | RF10, RF12 |
| MVP-05 | Bens com tombamento/nº de série, localização, situação, observações, setor proprietário | RF01–RF04, RF15 |
| MVP-06 | Registro de entrada, saída, ajuste de contagem e transferência | RF08, RF10, RF12, RF13 |
| MVP-07 | Consulta de saldo por estoque | RF09 |
| MVP-08 | Empréstimo: bens, tomador, retirada, prazo, devolução | RF06 |
| MVP-09 | Geração do Termo de Responsabilidade em PDF conforme o tipo de tomador + upload do assinado | RF05 |
| MVP-10 | Alerta de estoque baixo com mínimo por estoque | RF14 |
| MVP-11 | Lista de empréstimos em atraso no dashboard | RF07 |

### 6.2 Extras (em ordem de prioridade sugerida)
1. **Histórico completo de um item**: de qual estoque veio, movimentações, quem já pegou emprestado (é quase de graça com o livro-razão).
2. **Relatório de empréstimos em atraso** (filtro + exportação).
3. **Média de consumo mensal e previsão de reposição** (RF11): média das SAÍDAS dos últimos N meses e estimativa de quando o saldo atinge o mínimo.
4. **Leitura de código de barras/QR** para localizar bem pelo tombamento e agilizar movimentações (câmera do celular no front).
5. **Exportação PDF/planilha** dos relatórios (RF27).
6. **Aviso de atraso por e-mail**.
7. **Assinatura eletrônica do termo**.
8. **Importação das planilhas atuais** (script de seed com os produtos do `cadrasto e resumo`: código, descrição, unidade, mínimo, saldo inicial como ENTRADA). Prioridade alta se o cliente quiser testar com dados reais.

---

## 7. Telas (seguir o visual do `mockup-abas.html`)

| Tela | Conteúdo | Quem vê |
|---|---|---|
| Login | Redireciona para o Keycloak | Todos |
| Dashboard | Cards (total de itens, emprestados, estoque baixo, movimentações hoje), saldo por estoque, empréstimos em atraso, últimos empréstimos, alertas | Todos (filtrado pelos estoques permitidos) |
| Estoques | Cards dos estoques com gestores e total de itens; criar/editar (admin) | admin, gestores, consulta |
| Produtos | Busca por nome/tombamento; filtros Todos/Patrimoniais/Consumo; saldo e situação; detalhe com histórico | Gestores, admin |
| Movimentações | Lista filtrável por tipo, item, período; formulário rápido de entrada/saída/contagem | Gestores, admin |
| Empréstimos | Filtros Em uso/Em atraso/Devolvidos; novo empréstimo (escolher tomador, bens, prazo); devolução | Gestores, admin |
| Termos de Responsabilidade | Lista com nº, item, tomador, situação; pré-visualização; baixar PDF; enviar assinado | Gestores, admin |
| Relatórios | Saldo por estoque, movimentações por período, termos pendentes, atrasos (extras) | admin, consulta |
| Usuários e Permissões | Usuários, grupos, membros, permissões por estoque | admin |
| Configurações | Prazo padrão de devolução, unidade de acautelamento padrão, liga/desliga alertas | admin |

Interface em pt-BR, datas `dd/mm/aaaa`, fuso `America/Recife`, layout responsivo (o mockup já tem quebra para celular).

---

## 8. Fora do escopo (por enquanto)
- **Ordens de Serviço / manutenção predial** (Módulo 3 da GERINFRA, RF16–RF23): está no mockup e no documento da GERINFRA, mas **não faz parte do P02**. Deixar a aba fora do MVP; se sobrar tempo, vira uma fase 2 combinada com o professor.
- Integração com SIPAC/Arquimedes.
- Docker, deploy em nuvem e CI/CD complexo (um GitHub Actions simples rodando lint e testes já basta).
- App mobile nativo.

---

## 9. Divisão da equipe (5 pessoas)

Divisão **por fatia vertical**: cada pessoa cuida do back **e** do front do seu módulo, para ninguém ficar bloqueado esperando outra camada. A Frente 5 cuida da base do front e das telas transversais.

| Frente | Responsável | Back-end | Front-end | Depende de |
|---|---|---|---|---|
| **1. Base, autenticação e acesso** | Pessoa A | Setup do NestJS, ORM e migrations, integração com Keycloak (validação do JWT), sincronização de `Usuario`, grupos, `PermissaoEstoque`, guard de permissão por estoque | Tela Usuários e Permissões | — (é a primeira a andar) |
| **2. Estoques, catálogo e bens** | Pessoa B | CRUD de estoques, categorias, produtos, estoque mínimo, bens (tombamento, situação, setor proprietário) | Telas Estoques e Produtos (cadastro e detalhe) | Frente 1 (guard) |
| **3. Movimentações, saldo e alertas** | Pessoa C | Movimentações (entrada, saída, contagem, transferência, estorno), cálculo de saldo, alerta de estoque baixo, script de importação da planilha | Tela Movimentações e formulários rápidos | Frente 2 (produtos/estoques) |
| **4. Empréstimos e termo** | Pessoa D | Tomadores, empréstimos, devolução, numeração do termo, PDF dos 3 tipos, upload do assinado, cálculo de atraso | Telas Empréstimos e Termos | Frentes 2 e 3 (bens e movimentação) |
| **5. Front base, dashboard e relatórios** | Pessoa E | Endpoints agregados do dashboard e dos relatórios | Projeto React, login com `keycloak-js`, layout/menu por perfil, componentes reutilizáveis (tabela, formulário, etiquetas de status), Dashboard, Relatórios, Configurações | Frente 1 (login); consome as outras |

**Responsabilidades compartilhadas**
- **Modelo de dados (seção 4):** fechado em conjunto no começo da Sprint 2. Mudanças depois disso passam por todos.
- **Revisão de código:** todo PR revisado por pelo menos uma pessoa de outra frente.
- **Testes:** cada frente escreve testes unitários das próprias regras (no mínimo: saldo, permissões, criação de empréstimo e devolução).
- **Enquanto a Frente 1 não terminar o login**, as outras usam um usuário fixo de desenvolvimento (flag no `.env`, nunca ativa em produção).

---

## 10. Planejamento por sprint (ajustar às datas da disciplina)

| Sprint | Entregas |
|---|---|
| **1 (concluída)** | Problema, requisitos (RF01–RF27), protótipo de telas em HTML |
| **2 — Fundação** | Repositório e README; banco e ORM decididos; modelo de dados v1 + migrations; Keycloak local com usuários de teste; layout React com login e menu por perfil; CRUD de estoques, categorias e produtos; permissões por estoque funcionando |
| **3 — Núcleo de estoque** | Bens patrimoniais; movimentações e saldo; estoque mínimo e alertas; tela de Movimentações; importação da planilha (se aprovada); dashboard com dados reais de estoque |
| **4 — Empréstimos** | Tomadores; empréstimo e devolução; PDF do termo (3 tipos); upload do termo assinado; empréstimos em atraso no dashboard. **Fim do MVP** |
| **5 — Extras e entrega** | Histórico do item; relatório de atrasos; média de consumo/previsão; QR code; exportação; testes, correções e apresentação |

---

## 11. Requisitos não funcionais
- **Segurança:** todas as rotas exigem token válido, exceto healthcheck. Permissão verificada no backend.
- **Privacidade (LGPD):** CPF e telefone de tomadores visíveis só para quem gerencia o estoque do empréstimo; nunca aparecem em logs.
- **Auditoria:** toda escrita guarda usuário e data/hora; movimentações são imutáveis.
- **Configuração:** variáveis em `.env` (com `.env.example` versionado): URL do banco, URL/realm/client do Keycloak, prazo padrão.
- **Qualidade:** ESLint + Prettier nos dois projetos; Swagger atualizado.

---

## 12. Questões em aberto (resolver com a equipe ou com a GERINFRA)
1. Banco e ORM (sugestão: PostgreSQL + Prisma).
2. Título do termo: usar "Termo de Responsabilidade" para todos (nome do P02) ou manter "Termo de Acautelamento Provisório" para servidor e celetista, como nos modelos atuais?
3. Formato da numeração do termo (`NNN/AAAA`, reinicia todo ano?).
4. Quais atributos o LDAP entrega ao Keycloak (nome, e-mail, matrícula/SIAPE?). Dá para preencher o tomador automaticamente quando ele também for usuário?
5. Tomadores precisam fazer login para ver os próprios empréstimos? (No MVP, não.)
6. A aba de Ordens de Serviço do mockup entra em alguma fase?
7. Água mineral: precisa controlar os galões em comodato (vasilhames) ou só a quantidade de água entregue/consumida?
8. Datas e quantidade de sprints da disciplina.
