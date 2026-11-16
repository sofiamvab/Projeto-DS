# Modelo de dados (v1)

Descreve o que está no banco hoje: [`backend/prisma/schema.prisma`](../backend/prisma/schema.prisma) e a migration `schema_v1`. Segue a seção 4 do [`ESCOPO.md`](ESCOPO.md). Decisões marcadas com **(a confirmar)** estão em uso, mas ainda não foram aprovadas pela equipe.

Toda tabela tem `id` (inteiro, autoincremento **(a confirmar)**), `criadoEm` e `atualizadoEm`.

## Acesso

| Tabela | Campos principais | Observações |
| --- | --- | --- |
| `Usuario` | `keycloakId` (único), `nome`, `email`, `username` (único), `ativo` | Criado/atualizado a partir do token no primeiro login. Usuário inativo recebe 403. |
| `Grupo` | `nome` (único), `descricao` | |
| `GrupoMembro` | `grupoId`, `usuarioId` | Único por (grupo, usuário). Apagar o grupo apaga os membros. |
| `PermissaoEstoque` | `grupoId`, `estoqueId`, `nivel` (`GERENCIAR` \| `CONSULTAR`) | Único por (grupo, estoque). Regras de acesso no `backend/README.md`, seção "Permissão por estoque". |

Papéis globais (`admin`, `gestor_consulta`) vêm do Keycloak e **não** ficam no banco.

## Estoque e catálogo

| Tabela | Campos principais | Observações |
| --- | --- | --- |
| `Estoque` | `nome` (único), `descricao`, `localizacao`, `ativo` | Desativar preserva o histórico; não dá para apagar estoque com bens, mínimos ou movimentações. |
| `Categoria` | `nome` (único) | Cadastro global. |
| `Produto` | `codigo` (único, opcional), `descricao`, `unidade`, `categoriaId`, `tipoControle` (`CONSUMO` \| `PATRIMONIAL`), `marca`, `modelo`, `ativo` | Cadastro global (não pertence a um estoque). |
| `EstoqueMinimo` | `produtoId`, `estoqueId`, `quantidadeMinima` (≥ 0) | O mínimo é **por estoque**. Único por (produto, estoque). |

Quantidades são **inteiras** **(a confirmar)**: não atende itens medidos em kg ou litro fracionado.

## Bens patrimoniais

| Tabela | Campos principais | Observações |
| --- | --- | --- |
| `Bem` | `produtoId`, `tombamento` (único), `numeroSerie`, `estoqueId`, `localizacao`, `codigoUnidadeSipac`, `unidadeAdministrativa`, `responsavelDireto`, `situacao`, `setorProprietario` (padrão `GERINFRA`), `observacoes` | **Tombamento ou nº de série é obrigatório** (regra no banco). `setorProprietario` diferente de GERINFRA = bem só guardado: não pode ser emprestado nem movimentado (RF15). |

`situacao`: `DISPONIVEL`, `EM_USO`, `EMPRESTADO`, `EM_TRANSITO`, `DOADO`, `AGUARDANDO_BAIXA`, `BAIXADO`.

## Movimentações (livro-razão)

O saldo nunca é gravado: é calculado a partir das movimentações. Elas **não são editadas nem apagadas**; para corrigir, cria-se um `ESTORNO`.

| Campo | Uso |
| --- | --- |
| `tipo` | `ENTRADA`, `SAIDA`, `AJUSTE_CONTAGEM`, `TRANSFERENCIA`, `EMPRESTIMO`, `DEVOLUCAO`, `BAIXA`, `ESTORNO` |
| `produtoId`, `bemId` | `bemId` quando o produto é patrimonial |
| `estoqueId`, `estoqueDestinoId` | destino só em `TRANSFERENCIA` |
| `quantidade` | > 0, exceto em `AJUSTE_CONTAGEM` |
| `quantidadeContada` | só em `AJUSTE_CONTAGEM` |
| `usuarioId`, `dataHora` | quem fez e quando |
| `observacao`, `notaFiscal`, `fornecedor` | nota e fornecedor obrigatórios na categoria Água mineral (regra da aplicação) |
| `emprestimoId` | quando gerada por empréstimo ou devolução |
| `movimentacaoEstornadaId` | só em `ESTORNO`; cada movimentação só pode ser estornada uma vez |

**Ajuste de contagem (a confirmar):** guarda o que foi contado em `quantidadeContada` e, em `quantidade`, a diferença em relação ao saldo anterior (pode ser negativa ou zero). Assim a contagem sem diferença também fica registrada (RF13).

## Empréstimos e termo

| Tabela | Campos principais | Observações |
| --- | --- | --- |
| `Tomador` | `nome`, `tipoVinculo` (`ALUNO` \| `SERVIDOR` \| `CELETISTA_TERCEIRIZADO`), `cpf`, `siape`, `curso`, `lotacao`, `cargo`, `telefone`, `email`, `criadoPorId` | CPF e SIAPE únicos **(a confirmar)**. Campos obrigatórios por tipo validados na aplicação (ESCOPO 4). CPF e telefone completos só para o admin, para quem gerencia o estoque de um empréstimo deste tomador e para quem cadastrou (`criadoPorId`); para os demais vão mascarados (LGPD, ESCOPO 11). `criadoPorId` é nulo nos cadastros anteriores à coluna, que por isso ficam mascarados até terem um empréstimo. |
| `Emprestimo` | `ano` + `numero` (únicos juntos), `tomadorId`, `estoqueId`, `unidadeAcautelamento`, `dataRetirada`, `prazoDevolucao`, `status`, `statusTermo`, `arquivoTermoAssinado`, `usuarioResponsavelId`, `observacoes` | Número do termo exibido como `012/2026` **(a confirmar)**. `prazoDevolucao` nulo = "INDEFINIDO" (só servidor). |
| `EmprestimoItem` | `emprestimoId`, `bemId`, `dataDevolucao`, `estadoDevolucao`, `observacaoDevolucao`, `usuarioDevolucaoId` | **Um bem não pode estar em dois empréstimos sem devolução** (regra no banco). A devolução pode ser item a item. |

`status`: `ABERTO`, `DEVOLVIDO_PARCIAL`, `DEVOLVIDO`. `statusTermo`: `GERADO`, `ASSINADO`. "Em atraso" **não é gravado**: `status` diferente de `DEVOLVIDO` e `prazoDevolucao` anterior a hoje.

## Regras garantidas pelo próprio banco

Estão no fim da migration `schema_v1` (o Prisma não gera esse tipo de regra):

- `Bem`: tombamento ou número de série obrigatório;
- `Movimentacao`: quantidade > 0 (exceto ajuste); ajuste exige `quantidadeContada` ≥ 0; transferência exige destino diferente da origem; estorno sempre aponta para a original;
- `EstoqueMinimo`: quantidade mínima ≥ 0;
- `EmprestimoItem`: índice único parcial impede o mesmo bem em dois empréstimos abertos;
- chaves estrangeiras com `Restrict`: não dá para apagar bem, estoque, produto ou empréstimo que tenha histórico ligado.

As demais regras (saldo nunca negativo, campos por tipo de tomador, bem de outro setor) ficam nos services, dentro de transações.

## Ainda em aberto

- **Auditoria:** além dos vínculos de usuário de movimentações e empréstimos, a tabela Auditoria registra usuário, método, caminho e data/hora de escritas HTTP, sem conteúdo pessoal.
- **Configurações:** tabela Configuracao, registro único id=1, com prazoPadraoDias (1–365), unidadeAcautelamento e alertasAtivos. A migration de 22/10/2026 acrescenta Configuracao e Auditoria.

Para mudar o modelo: altere o `schema.prisma`, rode `npx prisma migrate dev --name <descricao>` e sinalize no PR (ver `CONTRIBUTING.md`).
