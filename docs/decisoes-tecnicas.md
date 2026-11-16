# Decisões técnicas

Registra as decisões **em uso** no código e o motivo de cada uma. As decisões abaixo refletem a implementação local; a aprovação formal da equipe ainda está pendente (tabela "Decisões para a equipe confirmar" no documento de status da Sprint 2). Quando este arquivo e o [`ESCOPO.md`](ESCOPO.md) divergirem, vale o ESCOPO até a equipe decidir. As decisões do modelo de dados estão em [`modelo-de-dados.md`](modelo-de-dados.md), marcadas como **(a confirmar)**.

## Arquitetura e ferramentas

| Tema | Decisão | Por quê |
| --- | --- | --- |
| Base do projeto | Criado do zero com as CLIs oficiais (`@nestjs/cli` 11 e `create-vite`), sem o template CInCoders | A equipe não teve acesso ao template; o ESCOPO (seção 2) define a stack |
| Docker | Não usado; PostgreSQL e Keycloak instalados localmente | ESCOPO, seções 2 e 8 |
| Repositório | Monorepo com `backend/` (um serviço NestJS), `frontend/` e `docs/` | Um serviço só; não há orquestração a versionar |
| Back-end | NestJS 11 (a 12 já existe) | Versão fixada no ESCOPO |
| Banco e ORM | PostgreSQL + Prisma 7.10.1 | Sugestão do ESCOPO. A tag `latest` do Prisma apontava para um RC da 8 |
| Prisma no NestJS | Cliente gerado em CommonJS (`moduleFormat = "cjs"`) e conexão pelo adapter `@prisma/adapter-pg` | O NestJS compila para CommonJS; o Prisma 7 exige driver adapter |
| Regras no banco | Checks e índice parcial escritos à mão no fim da migration `schema_v1` | O Prisma não gera esse tipo de regra (ver `modelo-de-dados.md`) |
| Front-end | React 19 + Vite, React Router, TanStack Query, `keycloak-js` | Sugestão do ESCOPO (seção 2) |
| Lint | ESLint + Prettier nos dois projetos (o modelo do Vite vinha com oxlint) | ESCOPO, seção 11 |
| Testes | Jest no backend, rodado com `node --experimental-vm-modules`; Vitest no frontend | O Prisma 7 e o `jose` (usado pelo `jwks-rsa`) carregam módulos ESM, que o Jest só aceita com essa opção |
| Testes e2e | Com PostgreSQL real; só a validação do token é substituída por identidades de teste | Exercita guards, sincronização de usuários e permissões de verdade |
| CI | GitHub Actions: lint, testes e build do backend e do frontend | ESCOPO, seção 8 ("GitHub Actions simples") |

## Autenticação e autorização

| Tema | Decisão | Por quê |
| --- | --- | --- |
| Validação do token | O backend confere assinatura (chaves públicas do realm via JWKS), validade, emissor e client (`azp`) com `jsonwebtoken` + `jwks-rsa` | ESCOPO, seção 2: o backend valida o JWT do Keycloak |
| Usuário no banco | Criado no primeiro acesso a partir do token; só regravado quando nome, e-mail ou username mudam | Evita uma escrita por requisição |
| Desenvolvimento sem Keycloak | `AUTH_DEV_USUARIO=admin`, `gestor` ou `consulta`; a API não sobe se estiver ligado com `NODE_ENV=production` | ESCOPO, seção 9: usuário fixo nunca ativo em produção |
| Keycloak local | Realm `estoque-cin` em `docs/keycloak/realm-dev.json`, um usuário de teste por perfil | ESCOPO, seção 2 |
| Permissão por estoque | Fica no banco (grupos → `PermissaoEstoque`), verificada por `@PermissaoEstoque()` e pelos filtros do `PermissoesEstoqueService` | ESCOPO, seções 2 e 5.1 |
| Papel `gestor_consulta` | Consulta **todos** os estoques, só leitura, sem precisar de grupo (decidido em 21/10/2026) | É um papel global da chefia (ESCOPO, seção 3) |
| Estoque sem acesso | Responde 404, como se não existisse; quem só consulta e tenta alterar recebe 403 | Não revela estoques de outros setores |
| Erros do banco | Filtro global: duplicado → 409, inexistente → 404, relacionamento inválido → 400 | Mensagens claras sem tratamento em cada service |
| CPF e telefone do tomador | Completos para o admin, para quem gerencia o estoque de algum empréstimo do tomador e para quem o cadastrou (`Tomador.criadoPorId`); mascarados para os demais. Quem pode editar é exatamente quem vê sem máscara (decidido em 15/11/2026) | ESCOPO, seção 11 (LGPD). O cadastrante entra na regra porque, sem ele, corrigir um erro de digitação dependeria de um admin. Alinhar edição e leitura evita que a tela grave a máscara por cima do telefone real |
| Cabeçalhos de segurança | `helmet` no `configurarApp`, com CSP liberando inline para o Swagger UI e `crossOriginResourcePolicy: cross-origin` para o front baixar PDFs | ESCOPO, seção 11. **Protege as respostas desta API, não as telas em React**, que são servidas de outro endereço e precisam do próprio CSP |
| Documentação da API | `/api/docs` só fora de `NODE_ENV=production` | As rotas do Swagger ficam fora dos guards do Nest e descrevem toda a API |
| Limite de requisições | `@nestjs/throttler` como guard global, 300 por minuto por IP, configurável por `RATE_LIMIT_MAXIMO` e `RATE_LIMIT_JANELA_MS` | ESCOPO, seção 11. Padrão folgado de propósito: a suíte e2e dispara mais de 170 requisições do mesmo IP |
| Termo assinado | Devolvido como `attachment`, não aberto na origem da API | É arquivo enviado por usuário |

## Catálogo compartilhado — Frente 2

Para os CRUDs de categorias e produtos, mantém-se o modelo v1: ambos são
cadastros globais, sem adicionar relação direta produto–estoque. O contrato
definido é: admin consulta e altera; quem possui `GERENCIAR` em algum estoque
também altera o catálogo global; quem possui `CONSULTAR` ou `GERENCIAR` em algum
estoque consulta. Sem vínculo de permissão, inclusive com papel global de
consulta, o acesso é negado. A autorização é reavaliada a cada requisição.

O guard fica em `backend/src/modules/catalogo/`, compartilhado pelos dois
módulos da Frente 2, sem modificar a autenticação da Frente 1. As respostas
incluem somente os cadastros e a categoria do produto; saldos, mínimos, bens
e movimentações não são expostos por esses endpoints globais.

A troca de tipo de controle fica bloqueada quando o produto tem bens ou
movimentações, preservando o significado do histórico. A verificação e a
atualização usam uma transação serializável. As FKs existentes impedem
excluir cadastros em uso. Produtos podem ser desativados. Não há mudança de
schema, dependências ou variáveis de ambiente nesta entrega.

## Pontos em aberto

- **`gestor_consulta` no catálogo:** o papel consulta todos os estoques, mas o catálogo (acima) ainda exige vínculo com algum grupo. Na prática, a chefia sem grupo vê os estoques e recebe 403 em categorias e produtos. A equipe precisa decidir se mantém essa exceção ou libera a leitura do catálogo para o papel.
- **Login na apresentação da Sprint 2:** demonstrar o Keycloak local ou só o usuário fixo de desenvolvimento.
- **Termo:** título ("Termo de Responsabilidade" para todos ou "Termo de Acautelamento Provisório" para servidor e celetista) e se a numeração reinicia todo ano (ESCOPO, seção 12).
- **Saldo de produto patrimonial (S-01, dúvida nº 10 da matriz):** o ESCOPO 5.2 diz que o saldo de um produto PATRIMONIAL é "a quantidade de `Bem` daquele produto naquele estoque, separado por situação". O código não faz isso: `buscarSaldo` responde **400** ("é contado pelos bens") e `listarSaldos` filtra só produtos de consumo, então patrimonial não aparece na tela de Saldos — a contagem existe apenas na tela de Bens. Decidir entre: **(a)** implementar o 5.2, fazendo `buscarSaldo` contar os bens por situação e incluir patrimonial na listagem; ou **(b)** registrar como decisão de projeto e corrigir o ESCOPO 5.2. O caso de teste `CT-F-07` já está escrito esperando a opção (a) e é a **única falha** da suíte v2 hoje. Estimativa da opção (a): ~1h. Recomendação da equipe técnica: (a), porque fecha o MVP-07 e o teste já existe.
- **Setor dono do estoque (S-02, dúvida nº 7 da matriz):** o ESCOPO 5.4 permite emprestar bens cujo `setorProprietario` seja a GERINFRA "ou o setor dono do estoque". Só a primeira metade existe: `criarEmprestimo` aceita apenas `GERINFRA`, porque **o modelo não tem o dado** — a tabela `Estoque` não guarda qual setor é dono dela. Por isso a exceção não tem teste em nenhuma das duas suítes. Decidir: cada estoque tem um setor dono? Se sim, é preciso uma migration acrescentando o campo em `Estoque` e ajustar a regra de empréstimo (~2h). Se não, remover a exceção do ESCOPO 5.4. **Perguntar à GERINFRA**, porque depende de como os laboratórios tratam os próprios equipamentos.

Já respondidas pelo ESCOPO: o isolamento por estoque está implementado (seção 5.1); só bens patrimoniais são emprestados (seção 5.4); o alerta de estoque baixo dispara com saldo **menor ou igual** ao mínimo (seção 5.6).


## Atualização para a demonstração de 22/10/2026

- O núcleo de patrimônio, empréstimo e devolução foi integrado em operacoes, usando o schema existente para Bem, Emprestimo, EmprestimoItem e Movimentacao.
- Configuracao passou a ser uma tabela de registro único; substitui a proposta anterior de prazo e unidade apenas no .env.
- Auditoria guarda o usuário e o instante das escritas HTTP sem copiar dados pessoais dos corpos das requisições.
- O PDF usa PDFKit, já presente no projeto. A numeração NNN/AAAA e o título Termo de Responsabilidade foram adotados para demonstração; validação institucional continua pendente.
- A demonstração usa banco separado na porta 55432 e seed idempotente que recusa bancos sem o sufixo _demo.
- Não houve validação do LDAP institucional ou integração remota de PR/CI nesta máquina.

- A pré-visualização usa PDF.js com worker local para exibir o PDF em canvas, independentemente do visualizador nativo do navegador. O módulo é carregado apenas ao abrir a prévia.
