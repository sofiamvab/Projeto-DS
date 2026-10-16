# Estoque CIn

> Sistema de controle de estoque, patrimônio e empréstimos para setores e laboratórios do CIn/UFPE.

## Sprint 2

O objetivo desta etapa é entregar uma primeira versão funcional com cadastro e consulta de itens, alerta de estoque baixo, empréstimo, devolução e indicação de atraso. O protótipo HTML é referência visual; seus dados e botões ainda não são funcionais.

## Stack obrigatória

- Back-end: NestJS com Node.js 24.
- Front-end: React.
- Autenticação: Keycloak federado via LDAP institucional.
- Deploy: arquitetura de microserviços, orquestrada com Docker Swarm ou Docker Compose.

Os templates de serviço NestJS e aplicação React do CInCoders são o ponto de partida. Cada serviço deve manter lint, Dockerfile e integração de autenticação padrão. Banco de dados e bibliotecas auxiliares devem ser decididos por serviço conforme os requisitos.

## Estrutura

```text
backend/       serviços NestJS (Node 24)
frontend/      aplicação React
deploy/        Docker Compose/Swarm e configuração de execução local
docs/          decisões, modelo de dados e guias do projeto
CONTRIBUTING.md
```

## Requisitos locais

- Node.js 24 e npm;
- Docker Engine com Docker Compose;
- acesso/configuração do Keycloak e LDAP institucional conforme disponibilizado pelo cliente.

## Instalação e execução

Os diretórios `backend/` e `frontend/` serão inicializados a partir dos templates oficiais, mantendo suas instruções, variáveis de ambiente, testes, lint e Dockerfiles. Consulte `docs/decisoes-tecnicas.md` antes de integrar as bases. Após o bootstrap, os comandos específicos e variáveis necessárias devem ser documentados nos READMEs de cada aplicação e aqui.

## Fluxo mínimo acordado

1. Cadastrar item com nome, categoria, quantidade, quantidade mínima e localização.
2. Listar itens e marcar como baixo quando `quantidade_disponivel <= quantidade_minima`.
3. Registrar empréstimo com item, responsável, quantidade, data de saída e prazo; reduzir o saldo disponível.
4. Listar empréstimos como ativo, atrasado ou devolvido. O atraso é calculado pela data atual e pelo prazo enquanto não houver devolução.
5. Registrar devolução e repor a quantidade disponível.

## Critérios de pronto

- O item cadastrado aparece na listagem.
- Itens no mínimo ou abaixo ficam sinalizados.
- O empréstimo reduz o saldo e não permite emprestar mais que o disponível.
- A devolução repõe o saldo e o empréstimo vencido aparece como atrasado.
- Outra pessoa consegue instalar e executar seguindo apenas esta documentação.

## Documentação

- `CONTRIBUTING.md`: fluxo de branches, commits, revisão e qualidade.
- `docs/modelo-de-dados.md`: entidades e regras de consistência.
- `docs/decisoes-tecnicas.md`: escolha dos starter kits e pontos a validar com o cliente.
