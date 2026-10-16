# Estoque CIn

Sistema de controle de estoque, patrimônio e empréstimos para setores e laboratórios do CIn/UFPE.

## Objetivo da Sprint 2

Entregar uma primeira versão funcional para cadastrar e consultar itens, sinalizar estoque baixo, registrar empréstimos, controlar atrasos e registrar devoluções.

## Stack definida

- **Back-end:** NestJS com Node.js 24.
- **Front-end:** React.
- **Autenticação:** Keycloak federado via LDAP institucional.
- **Deploy:** serviços em contêineres, executados com Docker Compose ou Docker Swarm.

## Estrutura do repositório

```text
backend/       serviços da API NestJS
frontend/      aplicação React
deploy/        configuração para executar e coordenar os serviços em contêineres
docs/          decisões técnicas e modelo de dados
CONTRIBUTING.md
```

A pasta `deploy/` deve receber arquivos como `compose.yaml`, usados para iniciar os serviços e suas dependências em conjunto. Ela ainda não contém uma configuração de deploy.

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

Ainda não há comandos de instalação e execução: as aplicações e a configuração do Docker Compose serão adicionadas nas próximas etapas. Quando estiverem prontas, esta seção será atualizada com os comandos e variáveis necessários.

## Documentação

- [`CONTRIBUTING.md`](CONTRIBUTING.md): regras de contribuição.
- [`docs/modelo-de-dados.md`](docs/modelo-de-dados.md): entidades e regras de consistência.
- [`docs/decisoes-tecnicas.md`](docs/decisoes-tecnicas.md): decisões e pontos pendentes de arquitetura.
