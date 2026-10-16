# Estoque CIn

Sistema de controle de estoque, patrimônio e empréstimos para setores e laboratórios do CIn/UFPE.

## Objetivo da Sprint 2

Entregar uma primeira versão funcional para cadastrar e consultar itens, sinalizar estoque baixo, registrar empréstimos, controlar atrasos e registrar devoluções.

## Stack definida

- **Back-end:** NestJS com Node.js 24.
- **Front-end:** React.
- **Autenticação:** Keycloak federado via LDAP institucional.

## Estrutura do repositório

```text
backend/       serviços da API NestJS
frontend/      aplicação React
docs/          decisões técnicas e modelo de dados
CONTRIBUTING.md
```

## Estado atual

O repositório tem a estrutura e a documentação inicial do projeto. As aplicações do `backend/` e do `frontend/` ainda precisam ser implementadas; por isso, a execução do sistema ainda não está disponível.

## Fluxo mínimo previsto

1. Cadastrar item com nome, categoria, quantidade, quantidade mínima e localização.
2. Listar itens e sinalizar estoque baixo quando `quantidade_disponivel <= quantidade_minima`.
3. Registrar empréstimo com item, responsável, quantidade, data de saída e prazo, reduzindo o saldo disponível.
4. Listar empréstimos como ativo, atrasado ou devolvido. O atraso é calculado pelo prazo enquanto o item não for devolvido.
5. Registrar devolução e repor o saldo do item.

## Critérios de pronto

- O item cadastrado aparece na listagem.
- Itens no mínimo ou abaixo ficam sinalizados.
- O empréstimo reduz o saldo e não permite retirar mais que o disponível.
- A devolução repõe o saldo uma única vez.
- Empréstimos vencidos aparecem como atrasados.
- Outra pessoa consegue instalar e executar o sistema seguindo esta documentação.

## Instalação e execução

Os comandos abaixo criam os esqueletos iniciais das aplicações e instalam suas dependências npm. Eles ainda não implementam o fluxo de estoque e empréstimos.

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
npx @nestjs/cli@11 new api --package-manager npm --skip-git
cd api
npm run start:dev
```

O servidor de desenvolvimento fica disponível em `http://localhost:3000`.

### Front-end — React com Vite

Abra outro terminal na raiz do repositório:

```bash
cd frontend
npm create vite@latest web -- --template react-ts
cd web
npm install
npm run dev
```

O Vite mostra no terminal o endereço local da aplicação, normalmente `http://localhost:5173`.

### Autenticação

O Keycloak federado ao LDAP é institucional e não precisa ser instalado junto com as aplicações. A integração local depende do endereço do realm e das configurações de cliente fornecidas pela equipe responsável. Não coloque credenciais ou segredos no repositório.

As dependências geradas ficam nos `package.json` de cada aplicação. Adicione novas bibliotecas ao manifesto correspondente quando forem escolhidas para implementar as funcionalidades do projeto.

## Documentação

- [`CONTRIBUTING.md`](CONTRIBUTING.md): regras de contribuição.
- [`docs/modelo-de-dados.md`](docs/modelo-de-dados.md): entidades e regras de consistência.
- [`docs/decisoes-tecnicas.md`](docs/decisoes-tecnicas.md): decisões e pontos pendentes de arquitetura.
