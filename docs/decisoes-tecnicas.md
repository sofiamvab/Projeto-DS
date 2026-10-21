# Decisões técnicas da Sprint 2

> **Em revisão.** A base do backend foi criada do zero, sem o template CInCoders e sem Docker, seguindo a seção 2 do [`ESCOPO.md`](ESCOPO.md). Também está em uso, de forma provisória, PostgreSQL + Prisma 7. Essas decisões aguardam aprovação da equipe. Até lá, vale o ESCOPO quando este arquivo disser algo diferente.

## Proposta: adotar os starters CInCoders

**Recomendação: sim.** A imagem do catálogo fixa NestJS/Node 24, React, Keycloak federado via LDAP e deploy de microserviços com Docker Swarm ou Compose. Os templates CInCoders oferecem a estrutura, Dockerfile, lint e integração de autenticação que evitam reconstruir a base. A equipe deve adaptar serviços, entidades e telas mantendo esses padrões.

## Organização do repositório

O grupo escolheu um monorepositório `estoque-cin/`. Colocar cada serviço NestJS sob `backend/`, a aplicação React em `frontend/` e a orquestração em `deploy/`. Importar os templates CInCoders preservando estrutura, lint, Dockerfiles e autenticação. O deploy deverá reunir os serviços pela configuração de Compose; validar com o cliente se Compose é suficiente para a sprint ou se é exigido Swarm.

## Risco de escopo

O fluxo funcional ainda precisa ser testado de ponta a ponta. Keycloak e RBAC são importantes, mas podem exigir configuração externa e credenciais que não estarão disponíveis em todos os computadores. Confirmar acesso ao realm e incluir instruções de desenvolvimento. Não remover autenticação do código-base sem alinhamento com o responsável técnico; se necessário, usar a configuração de desenvolvimento prevista pelo starter.

## Questões para fechar antes de implementar

1. A Sprint 2 precisa demonstrar login funcional ou basta manter a integração-base e documentar a configuração?
2. A tela deve operar em um único estoque selecionado, ou a seleção e isolamento por estoque já precisam funcionar?
3. Empréstimo é só de patrimônio individual ou também de itens de consumo em quantidade?
4. O mínimo aciona alerta com `saldo <= quantidade mínima` (recomendado), ou apenas quando ficar abaixo?
5. Quais são os campos obrigatórios do termo e qual é o método de assinatura esperado nesta etapa?

## Limite desta estrutura

Os links fornecidos apontam para a documentação dos templates, mas a documentação e os repositórios-base não foram carregados neste ambiente. Portanto, esta estrutura registra arquitetura e requisitos; os diretórios de aplicação devem ser inicializados com as instruções oficiais antes de adaptar código, sem inventar configurações específicas de Keycloak/LDAP.
