# Revisão da Frente 2 — backend da Sprint 2

Escopo: estoques, catálogo compartilhado de categorias/produtos e mínimo por
produto e estoque. A revisão considera também a integração com autenticação,
grupos e permissões da Frente 1 e a atualização do modelo de dados já na `main`
(`0984a22`). A base da revisão contém as entregas `0d6e746`, `2b90a03` e `4863e8b`.

## Problemas reproduzidos e corrigidos

| Problema | Impacto | Correção e evidência |
| --- | --- | --- |
| Estoques aplicavam um filtro próprio que ignorava `gestor_consulta` global. | O usuário podia consultar mínimos pela política da Frente 1, mas não conseguia listar ou abrir os mesmos estoques. | Listagem e detalhe usam `PermissoesEstoqueService.estoquesVisiveis`. Testes distinguem consulta local, consulta global, gestor e usuário sem acesso. |
| IDs de estoque não eram limitados ao domínio do banco. | `GET /api/estoques/2147483648` gerava erro PostgreSQL/Prisma e resposta 500. | DTO de parâmetro valida inteiro positivo até `2147483647` antes do banco, em GET/PATCH/DELETE. IDs inválidos agora respondem 400; IDs válidos inexistentes continuam 404. |
| Swagger inferia `descricao` e `localizacao` do estoque como objetos. | O contrato publicado não correspondia aos campos de texto aceitos pela API. | Tipos `String` explícitos para os opcionais anuláveis. Teste verifica os schemas de criação e atualização. |
| README principal ainda descrevia o projeto sem banco nem login. | As instruções omitiam PostgreSQL, `.env`, migrations e o endereço do Swagger. | Estado atual e execução documentados com Node 24, PostgreSQL, `npm ci`, migrations e modo de desenvolvimento. |

Os três problemas de execução/contrato foram primeiro reproduzidos por testes
de regressão que falharam antes das correções. Os testes passaram após os ajustes.

## Contratos e integridade conferidos

- Rotas de negócio exigem autenticação; criação, alteração e exclusão de
  estoques continuam restritas ao admin.
- Estoques usam a política central da Frente 1: consulta global lê todos;
  usuários com permissões locais só leem seus estoques. Consultar estoque
  inexistente ou sem acesso responde 404.
- O contrato aprovado do catálogo compartilhado foi preservado: admin ou
  GERENCIAR em algum estoque altera; vínculo de CONSULTAR/GERENCIAR permite
  leitura. A exceção documentada do catálogo continua exigindo vínculo para
  usuários que têm apenas o papel global de consulta.
- Respostas globais de produto não incluem mínimos, bens ou movimentações
  de outros estoques. Código e nome únicos são garantidos pelo banco.
- Mínimos exigem permissão no estoque solicitado. Gerenciar outro estoque
  não concede escrita; consulta local/global não concede GERENCIAR.
- Quantidade mínima aceita zero e rejeita negativos, frações, strings, nulos,
  campos extras e valores fora do domínio inteiro do banco.
- Mínimos são independentes por par produto/estoque. PUTs concorrentes mantêm
  um único registro; remover um mínimo preserva produto e demais estoques.
- FKs impedem excluir categorias, produtos e estoques em uso. Produtos podem
  ser desativados e não podem trocar tipo de controle após bens ou movimentos.
- A jornada completa pela API cria estoque e grupo, concede acesso, cadastra
  produto e mínimo, reduz a permissão para consulta e a revoga. Cada mudança
  é respeitada na requisição seguinte, preservando a configuração existente.

## Validação executada

Em `backend/`, com Node 24 e PostgreSQL 16:

| Verificação | Resultado |
| --- | --- |
| `npm ci --cache /workspace/.npm` | Instalação limpa pelo lockfile e geração do Prisma concluídas. |
| `npx --no-install prisma migrate status` | Migration existente aplicada; schema atualizado. |
| `npm test -- --runInBand` | 13 suítes, 103 testes passaram. |
| `npm run test:e2e -- --runInBand` | 5 suítes, 60 testes passaram, com PostgreSQL real. |
| `npx --no-install eslint "{src,test}/**/*.ts"` | Passou, sem correção automática de arquivos. |
| `npm run build` | Passou. |
| Requisições à API compilada | CRUDs, mínimo, leitura global, recusa de escrita, IDs inválidos e Swagger verificados. |

Os testes e2e substituem somente a validação externa do JWT: sincronização de
usuários, permissões e banco são reais. A API compilada também foi exercitada
com os perfis de desenvolvimento admin e consulta. Os registros temporários
foram removidos. Não houve mudança de schema, migrations, dependências,
lockfile, variáveis de ambiente ou configuração da CI nesta revisão.

## Limites e integração

As telas da Frente 2 não foram implementadas nesta revisão. A base React da
Frente 5 foi incorporada posteriormente na atualização do PR descrita abaixo. Não
foram antecipados endpoints de bens, movimentações, saldo, alertas ou empréstimos.
Keycloak/LDAP institucional não foi exercitado nesta revisão do backend.

Na revisão inicial, a API do GitHub retornou 403 ao consultar o repositório; não foi possível abrir
PR nem confirmar CI remota ou revisão cruzada. O fluxo de integração definido
no [CONTRIBUTING](../CONTRIBUTING.md) exige PR, CI e revisão de outra frente.
Os resultados acima são verificações locais e não registram essas aprovações.

## Atualização do PR #12

Após a abertura do PR pelo solicitante, a `main` avançou para `a15bd12`, com
a base React da Frente 5 e o resumo de permissões do usuário. Essa versão
foi mesclada na branch `feat/estoque-minimo`; o conflito no `README.md` foi
resolvido preservando a documentação das duas entregas. O README agora informa
que a base React existe e mantém as instruções de frontend, banco e Swagger.

A validação local da combinação passou: 107 testes unitários e 61 de integração
no backend, 5 testes no frontend, lint e build em ambos. A instalação do frontend
usou `npm ci`, sem alteração do lockfile. A resolução é enviada à branch do PR;
a aprovação, a CI do GitHub e o merge remoto continuam no fluxo do PR.
