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

O `backend/` tem a API com banco (PostgreSQL + Prisma), login pelo Keycloak, grupos e permissões por estoque. O `frontend/` tem a base React com login, menu por perfil e as telas ainda em construção. Escopo, modelo de dados, regras e divisão da equipe estão em [`docs/ESCOPO.md`](docs/ESCOPO.md).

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

Os comandos abaixo instalam e executam o que já existe. Eles ainda não implementam o fluxo de estoque e empréstimos.

### Pré-requisitos

- Instale o [Node.js 24 LTS](https://nodejs.org/en/download). O npm é instalado junto com o Node.js.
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
npm install
npm run start:dev
```

O servidor de desenvolvimento fica disponível em `http://localhost:3000`. Banco, variáveis e login: [`backend/README.md`](backend/README.md).

O npm 11 mostra avisos `allow-scripts` durante a instalação; por enquanto podem ser ignorados.

### Front-end — React com Vite

Em outro terminal, a partir da raiz do repositório:

```bash
cd frontend
cp .env.example .env.local
npm install
npm run dev
```

Abra `http://localhost:5173`. Login e variáveis: [`frontend/README.md`](frontend/README.md).

### Autenticação

Em produção, o login usa o Keycloak institucional federado ao LDAP. Em desenvolvimento, sem acesso ao LDAP da UFPE, a equipe usa um Keycloak local com um usuário de teste por perfil: instalação e senhas em [`docs/keycloak/README.md`](docs/keycloak/README.md). Não coloque credenciais reais ou segredos no repositório.

As dependências geradas ficam nos `package.json` de cada aplicação. Adicione novas bibliotecas ao manifesto correspondente quando forem escolhidas para implementar as funcionalidades do projeto.

## Documentação

- [`docs/ESCOPO.md`](docs/ESCOPO.md): escopo, modelo de dados, regras de negócio e divisão da equipe (fonte de verdade).
- [`CONTRIBUTING.md`](CONTRIBUTING.md): regras de contribuição.
- [`docs/modelo-de-dados.md`](docs/modelo-de-dados.md): entidades e regras de consistência.
- [`docs/decisoes-tecnicas.md`](docs/decisoes-tecnicas.md): decisões e pontos pendentes de arquitetura.
