# Deploy no Render (plano gratuito) — Sistema de Estoque e Empréstimos

> Status: pronto para executar, com os pontos **[CONFIRMAR]** checados no painel do Render antes de cada passo. Os limites do plano gratuito estão na seção 2; leia antes de decidir.

## 1. O que vai rodar e o que é o Keycloak

Quatro peças no Render:

| Peça | Tipo no Render (gratuito) | Função |
|---|---|---|
| Banco da aplicação | PostgreSQL gratuito | Dados do sistema, inclusive os termos assinados |
| API | Web Service (Node) | `backend/`: regras, PDF do termo, validação do login |
| Front | Static Site | `frontend/`: as telas em React |
| Keycloak | Web Service (Docker) + banco próprio | Tela de login, contas e papéis |

Fluxo de um acesso:
1. O usuário abre o front. O front redireciona para o Keycloak, que mostra a tela de login.
2. Depois de entrar, o Keycloak devolve ao front um **token** (um crachá digital assinado).
3. O front manda o token em cada chamada à API. A API confere a assinatura do token com as chaves públicas do Keycloak e só então atende.

### O que é o Keycloak

O Keycloak é um servidor de identidade de código aberto, mantido pela Red Hat. Ele cuida de três coisas que a aplicação não precisa programar:
- **Login:** tela de usuário e senha, recuperação de senha, e às vezes login único entre vários sistemas.
- **Contas e papéis:** quem é cada pessoa e que papel ela tem (no nosso caso, `admin` e `gestor_consulta`).
- **Tokens:** emite o crachá assinado que a API aceita sem precisar guardar senhas.

No nosso sistema, o Keycloak tem o *realm* `estoque-cin`, que é um espaço separado de contas. O *client* é a configuração que diz quais aplicações podem usar esse realm (o nosso front). Os grupos de estoque e as permissões por estoque **não** ficam no Keycloak: ficam no banco do sistema, na tela de Usuários e Permissões.

Por que não programar login próprio: login mal feito é uma das falhas de segurança mais comuns. O Keycloak já resolve isso com padrões testados. O custo é mais uma peça para hospedar, que é o motivo deste documento existir.

## 2. Limites do plano gratuito (o que muda na prática)

Confirmar cada item no painel antes de anunciar a data de uso **[CONFIRMAR]**:

| Limite | Efeito no sistema |
|---|---|
| **Web Service dorme após ~15 min sem acesso** | O primeiro acesso depois de um tempo parado demora (ordem de segundos a um minuto). Acessar a API ou o Keycloak uns minutos antes da demonstração. |
| **PostgreSQL gratuito expira em 30 dias** | Depois de 30 dias o banco é apagado, a menos que seja promovido a plano pago. Não é adequado para dados reais. |
| **Sem disco persistente** | Por isso os termos assinados foram para o banco (ver seção 3). |
| **Sem *pre-deploy command*** | A migração roda no início da API (comando `start:render`). |
| **Memória de 512 MB por serviço** | Keycloak é pesado: é o serviço com mais risco de falhar por falta de memória. |
| **Sem backup automático** | Exportar os dados do banco periodicamente (seção 7). |

Em resumo: o plano gratuito serve para **homologação e apresentação**. Para uso real pela GERINFRA, o banco precisa de um plano pago ou de hospedagem institucional. Vale dizer isso à equipe antes do deploy.

## 3. Ajustes já feitos no código

- **Termos assinados no banco.** A coluna `arquivoTermoConteudo` (tipo `BYTEA`) guarda o arquivo. Migração: `backend/prisma/migrations/20261202120000_termo_assinado_no_banco`. Termos anexados antes desta mudança precisam ser anexados de novo. Os testes de termos passam (9 de 9). **[CONFIRMAR]** a migração num banco real antes da primeira publicação, porque ela foi escrita à mão e ainda não rodou contra o PostgreSQL.
- **`trust proxy`** ligado em `backend/src/main.ts`. O limite de requisições passa a valer por IP real, e não pelo IP do proxy do Render.
- **Script `start:render`** em `backend/package.json`: roda `prisma migrate deploy` e depois sobe a API.
- **`UPLOADS_DIR` removida** da documentação e do `.env.example`.

Ainda falta, antes do deploy:
- `HOST` precisa ser `0.0.0.0` no Render (padrão do código é `127.0.0.1`). Definir a variável no painel.
- Projeto em Node 22 (`.nvmrc`). Os testes de autenticação foram ajustados para rodar nele.

## 4. Ordem do deploy

### 4.1 Banco da aplicação
1. Criar um PostgreSQL gratuito, nome `estoque-cin-db`, na região mais próxima.
2. Copiar a *Internal Database URL* (ela vai para a API).

### 4.2 Keycloak
Como o plano gratuito não tem disco, o realm precisa estar **dentro da imagem**. Por isso o Keycloak sai de um `Dockerfile` pequeno no repositório.

1. Já existem no repositório: `keycloak/Dockerfile` e `keycloak/realm-estoque-cin.json` (gerado de `docs/keycloak/realm-dev.json`, sem usuários de teste, sem redirect de localhost e com `sslRequired=external`). Não editar a versão de desenvolvimento para produção.
2. Criar um Web Service, tipo Docker, apontando para o repositório, com diretório `keycloak`.
3. Variáveis de ambiente:

| Variável | Valor | Por quê |
|---|---|---|
| `KC_BOOTSTRAP_ADMIN_USERNAME` | usuário administrador inicial | conta de administração do Keycloak (não é a conta do sistema) |
| `KC_BOOTSTRAP_ADMIN_PASSWORD` | senha forte | trocar depois do primeiro acesso |
| `KC_DB` | `postgres` | banco externo |
| `KC_DB_URL` | URL do banco do Keycloak | ver nota abaixo |
| `KC_DB_USERNAME` / `KC_DB_PASSWORD` | do banco do Keycloak | |
| `KC_HOSTNAME` | URL pública do Keycloak (`https://...onrender.com`) | os tokens trazem esse endereço |
| `KC_PROXY_HEADERS` | `xforwarded` | o Render fica na frente do serviço |
| `KC_HTTP_ENABLED` | `true` | o Render encerra o HTTPS |
| `KC_HEALTH_ENABLED` | `true` | permite o health check |
| `PORT` | `8080` | porta do Keycloak dentro do container |

4. Health check: `/health/ready` **[CONFIRMAR]** a porta de gestão.

O `keycloak/Dockerfile` usa a imagem 26.4 **[CONFIRMAR]** a versão estável mais recente, copia o realm para a pasta de importação e sobe em modo `start` (produção). O `--import-realm` só importa na primeira subida.

**Nota sobre o banco do Keycloak:** o plano gratuito limita o número de bancos. Uma opção é usar o mesmo PostgreSQL da aplicação, com `KC_DB_SCHEMA=keycloak` para separar as tabelas. **[CONFIRMAR]** se o Keycloak aceita essa variável na versão escolhida.

5. Depois de subir: abrir o console em `https://<url-keycloak>/admin`, criar as contas reais e os papéis `admin` e `gestor_consulta`, e conferir que o client do front existe com as URLs de redirecionamento abaixo.

**Client do front (no realm):**
- Tipo: público, com PKCE (Standard flow).
- *Valid redirect URIs*: `https://<url-do-front>/*`
- *Web origins*: `https://<url-do-front>`

### 4.3 API
- Tipo: Web Service, runtime Node, diretório `backend`.
- Build command: `npm ci && npm run build`
- Start command: `npm run start:render` (roda a migração e depois a API)
- Health check path: `/api/health`

Variáveis:

| Variável | Valor |
|---|---|
| `NODE_ENV` | `production` |
| `NODE_VERSION` | `22` (igual ao `.nvmrc`) |
| `HOST` | `0.0.0.0` |
| `DATABASE_URL` | URL interna do banco da aplicação |
| `KEYCLOAK_URL` | URL pública do Keycloak |
| `KEYCLOAK_REALM` | `estoque-cin` |
| `KEYCLOAK_CLIENT_ID` | id do client do front |
| `RATE_LIMIT_MAXIMO` | `300` |
| `RATE_LIMIT_JANELA_MS` | `60000` |

Não definir `AUTH_DEV_USUARIO` e não definir `PORT` (o Render injeta).

### 4.4 Front
- Tipo: Static Site, diretório `frontend`.
- Build command: `npm ci && npm run build`
- Publish directory: `dist`
- Regras (aba *Redirects/Rewrites*):
  1. Origem `/api/*` → Destino `https://<url-da-api>/api/*`, ação **Rewrite** (proxy, para o navegador não ver outro domínio e não precisar de CORS). **[CONFIRMAR]** que a ação é *Rewrite* e não *Redirect*.
  2. Origem `/*` → Destino `/index.html`, ação **Rewrite**.

Variáveis (são lidas no build; mudar exige novo build):

| Variável | Valor |
|---|---|
| `VITE_KEYCLOAK_URL` | URL pública do Keycloak |
| `VITE_KEYCLOAK_REALM` | `estoque-cin` |
| `VITE_KEYCLOAK_CLIENT_ID` | id do client do front |

## 5. Primeira publicação

1. Subir o banco da aplicação e anotar a URL.
2. Subir o Keycloak, importar o realm e criar a conta do responsável pela GERINFRA com papel `admin`.
3. Subir a API e conferir o log: a migração deve aplicar as três migrações novas sem erro, e a API deve responder em `/api/health`.
4. Subir o front e conferir as regras de rewrite.
5. Abrir o front, entrar com o admin e confirmar que a API responde sem erro de CORS (o pedido vai para `/api` no mesmo domínio).
6. Criar, como admin, os estoques e grupos reais. **Não rodar o seed de demonstração** (ele recusa bancos sem o sufixo `_demo`, mas mesmo assim não se usa em produção).
7. Rodar o roteiro de homologação (`homologacao/1-roteiro-interno.md`) com contas e dados fictícios antes de cadastrar dados reais.

## 6. Problemas esperados e como lidar

- **Primeiro acesso lento:** normal depois de inatividade. Acessar antes da apresentação.
- **Keycloak sem memória:** o serviço reinicia sem aviso. Sintoma: login não carrega. Ver os logs do serviço no painel.
- **Token rejeitado pela API (401 "Token emitido para outro cliente.")**: o `KEYCLOAK_CLIENT_ID` da API não bate com o client do front.
- **Login redireciona e dá erro de URL inválida:** o *Valid redirect URIs* do client no Keycloak não tem a URL do front. Conferir `https://` e a barra final.
- **`/api/...` retorna 404 no front:** regra de rewrite ausente ou na ordem errada.
- **Variáveis `VITE_*` não surtem efeito:** é preciso um novo build do Static Site depois de mudar a variável.

## 7. Antes de usar com dados reais

- **Backup:** exportar o banco periodicamente (`pg_dump` pela URL externa do banco) e guardar fora do Render. Sem plano pago, não há backup automático.
- **Banco expira em 30 dias** no gratuito: decidir antes se os dados reais ficam em plano pago ou em hospedagem institucional.
- **Logs:** conferir que nenhum log grava CPF nem telefone (ESCOPO 11).
- **Contas reais:** senhas fortes; desativar contas de teste no Keycloak.
- **Documentos:** o termo assinado fica no banco, então entra no backup do banco.

## 8. Checklist

- [ ] Banco da aplicação criado, URL anotada
- [ ] `keycloak/Dockerfile` e realm sem usuários de teste
- [ ] Keycloak no ar, contas reais criadas, client com as URLs do front
- [ ] API no ar com `HOST=0.0.0.0`, `NODE_ENV=production`, sem `AUTH_DEV_USUARIO`
- [ ] Migrações aplicadas (log do `start:render`)
- [ ] `/api/health` responde
- [ ] Front no ar, rewrites `/api/*` e `/*` configurados
- [ ] Login funciona de ponta a ponta
- [ ] Roteiro de homologação rodado com dados fictícios
- [ ] Backup manual definido
