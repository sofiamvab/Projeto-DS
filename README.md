# Estoque CIn

Sistema de controle de estoque, patrimônio e empréstimos para setores e laboratórios do CIn/UFPE.

## Stack definida

- **Back-end:** NestJS com Node.js 24.
- **Front-end:** React.
- **Autenticação:** Keycloak federado via LDAP institucional.

## Estrutura do repositório

```text
backend/       serviços da API NestJS
frontend/      aplicação React
docs/          escopo, decisões técnicas, modelo de dados e referências
CONTRIBUTING.md
```

## Estado atual

O `backend/` tem API NestJS 11, PostgreSQL com Prisma 7, autenticação, grupos e
permissões por estoque. A entrega de backend da Frente 2 para a Sprint 2 inclui
CRUD de estoques, categorias e produtos e configuração de mínimo por produto
e estoque, com testes e documentação no Swagger. Contratos e regras de acesso
estão em [`backend/README.md`](backend/README.md).

O `frontend/` tem a base React da Frente 5, com login e menu por perfil. As telas
da Frente 2 ainda estão em construção. Bens patrimoniais, movimentações, cálculo
de saldo e alertas fazem parte das próximas sprints. Escopo e divisão da equipe estão em
[`docs/ESCOPO.md`](docs/ESCOPO.md).

## Fluxo mínimo previsto

Os requisitos do MVP (estoques, permissões, produtos, bens, movimentações, empréstimos e termo) estão na seção 6.1 do [`docs/ESCOPO.md`](docs/ESCOPO.md).

## Critérios de pronto

- O item cadastrado aparece na listagem.
- Itens no mínimo ou abaixo ficam sinalizados.
- O empréstimo reduz o saldo e não permite retirar mais que o disponível.
- A devolução repõe o saldo uma única vez.
- Empréstimos vencidos aparecem como atrasados.
- Outra pessoa consegue instalar e executar o sistema seguindo esta documentação.

## Instalação e execução

Os comandos abaixo executam a API e os cadastros já implementados. O fluxo de
movimentações e empréstimos será entregue nas próximas sprints.

### Pré-requisitos

- Instale o [Node.js 24 LTS](https://nodejs.org/en/download). O npm é instalado junto com o Node.js.
- Instale PostgreSQL 16 ou mais novo, crie o banco `estoque_cin` e configure
  `DATABASE_URL` em `backend/.env` a partir do `.env.example`. O passo a passo
  está em [`backend/README.md`](backend/README.md).
- Confira as versões no terminal:

```bash
node --version
npm --version
```

### Clone do repositório

```bash
git clone https://github.com/sofiamvab/Projeto-DS.git
cd Projeto-DS
```

Como o repositório é privado, é necessário ter acesso à conta GitHub para cloná-lo.

### Back-end — NestJS 11

No terminal, a partir da raiz do repositório:

```bash
cd backend
npm ci
npx prisma migrate deploy
npm run start:dev
```

A API usa o prefixo `/api`; o Swagger fica em `http://localhost:3000/api/docs`
e o healthcheck em `http://localhost:3000/api/health`. Banco, variáveis e login:
[`backend/README.md`](backend/README.md).

### Front-end — React com Vite

Em outro terminal, a partir da raiz do repositório:

```bash
cd frontend
cp .env.example .env.local
npm ci
npm run dev
```

Abra `http://localhost:5173`. Login e variáveis: [`frontend/README.md`](frontend/README.md).

### Autenticação

Em produção, o login usa o Keycloak institucional federado ao LDAP. Em desenvolvimento, sem acesso ao LDAP da UFPE, a equipe usa um Keycloak local com um usuário de teste por perfil: instalação e senhas em [`docs/keycloak/README.md`](docs/keycloak/README.md). Não coloque credenciais reais ou segredos no repositório.

Para desenvolver os cadastros sem Keycloak, configure `AUTH_DEV_USUARIO=admin`
no `.env`, conforme [`backend/README.md`](backend/README.md). Esse modo é
exclusivo de desenvolvimento e não pode ser usado com `NODE_ENV=production`.

As dependências geradas ficam nos `package.json` de cada aplicação. Adicione novas bibliotecas ao manifesto correspondente quando forem escolhidas para implementar as funcionalidades do projeto.

## Documentação

- [`docs/ESCOPO.md`](docs/ESCOPO.md): escopo, modelo de dados, regras de negócio e divisão da equipe (fonte de verdade).
- [`CONTRIBUTING.md`](CONTRIBUTING.md): regras de contribuição.
- [`docs/modelo-de-dados.md`](docs/modelo-de-dados.md): entidades e regras de consistência.
- [`docs/decisoes-tecnicas.md`](docs/decisoes-tecnicas.md): decisões e pontos pendentes de arquitetura.
- [`docs/revisao-sprint2-frente2.md`](docs/revisao-sprint2-frente2.md): revisão do backend da Frente 2, correções e resultados de validação.
