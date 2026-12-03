# Checklist — Homologação interna

Referência: `1-roteiro-interno.md`. Marcar cada item quando o caso estiver executado e registrado.

## Bloco A — Acesso, usuários e grupos
- [ ] TG-001 Admin entra e vê o menu completo
- [ ] TG-002 Sem grupo não vê telas de gestão
- [ ] TG-003 Gestor não acessa Usuários
- [ ] TG-004 Consulta não acessa Movimentações
- [ ] TG-005 Criar grupo; nome repetido recusado
- [ ] TG-006 Adicionar membro e definir permissão
- [ ] TG-007 Remover permissão de estoque
- [ ] TG-008 Desativar usuário; não desativar a si mesmo
- [ ] TG-009 Excluir grupo
- [ ] TG-010 Permissão alterada aparece sem recarregar (bug provável)

## Bloco B — Estoques, categorias, produtos e mínimo
- [ ] TG-011 Admin cria estoque
- [ ] TG-012 Estoque com nome repetido
- [ ] TG-013 Gestor não cria estoque
- [ ] TG-014 Consulta vê estoque sem gestão
- [ ] TG-015 Excluir estoque (gap conhecido — Não se aplica)
- [ ] TG-016 Criar categoria e produto
- [ ] TG-017 Código de produto repetido
- [ ] TG-018 Não trocar tipo de controle com histórico
- [ ] TG-019 Excluir produto em uso
- [ ] TG-020 Desativar produto
- [ ] TG-021 Consulta não abre Produtos
- [ ] TG-022 Chefia sem grupo no catálogo (decisão pendente)
- [ ] TG-023 Definir estoque mínimo
- [ ] TG-024 Mensagem "Mínimo atualizado." persiste (bug provável)
- [ ] TG-025 Mínimo negativo
- [ ] TG-026 Gestor de outro estoque não altera mínimo

## Bloco C — Movimentações e saldo
- [ ] TG-027 Saldo inicial
- [ ] TG-028 Entrada com quantidade zero
- [ ] TG-029 Entrada normal
- [ ] TG-030 Água mineral exige nota fiscal e fornecedor
- [ ] TG-031 Outras categorias não exigem
- [ ] TG-032 Saída acima do saldo
- [ ] TG-033 Saída dentro do saldo
- [ ] TG-034 Contagem negativa
- [ ] TG-035 Contagem positiva
- [ ] TG-036 Contagem igual ao saldo
- [ ] TG-037 Transferência para o mesmo estoque
- [ ] TG-038 Transferência entre estoques
- [ ] TG-039 Transferência acima do saldo
- [ ] TG-040 Data futura recusada
- [ ] TG-041 Estornar entrada
- [ ] TG-042 Estorno recusado por saldo insuficiente
- [ ] TG-043 Estornar duas vezes
- [ ] TG-044 Contagem não é estornada
- [ ] TG-045 Estorno de transferência
- [ ] TG-046 Consulta não registra movimentação
- [ ] TG-047 Período invertido recusado
- [ ] TG-048 Alerta com saldo igual ao mínimo
- [ ] TG-049 Alertas desligados

## Bloco D — Bens patrimoniais
- [ ] TG-050 Cadastrar bem com tombamento (gera ENTRADA)
- [ ] TG-051 Bem sem tombamento e sem série
- [ ] TG-052 Bem com número de série
- [ ] TG-053 Tombamento repetido
- [ ] TG-054 Apagar só o tombamento
- [ ] TG-055 Apagar tombamento e série juntos
- [ ] TG-056 Bem de outro setor não movimentado
- [ ] TG-057 Bem emprestado não editado
- [ ] TG-058 Dar baixa em bem (gera BAIXA)
- [ ] TG-059 Histórico do bem
- [ ] TG-060 Consulta não cadastra bem (bug provável)
- [ ] TG-061 Busca por tombamento

## Bloco E — Tomadores e empréstimos
- [ ] TG-062 Cadastrar ALUNO
- [ ] TG-063 Campos obrigatórios por vínculo
- [ ] TG-064 E-mail inválido
- [ ] TG-065 CPF repetido
- [ ] TG-066 Máscara de CPF para quem não gerencia
- [ ] TG-067 Editar tomador de outro gestor
- [ ] TG-068 Tomador com empréstimo não excluído
- [ ] TG-069 Excluir tomador (gap conhecido — Não se aplica)
- [ ] TG-070 Novo empréstimo de bem
- [ ] TG-071 Prazo indefinido só para SERVIDOR
- [ ] TG-072 Prazo no passado recusado
- [ ] TG-073 Bem já emprestado recusado
- [ ] TG-074 Bem de outro setor não emprestado
- [ ] TG-075 Devolução parcial e total
- [ ] TG-076 Devolver item já devolvido
- [ ] TG-077 Empréstimo atrasado
- [ ] TG-078 Consulta não cria empréstimo
- [ ] TG-079 Configurações de empréstimo
- [ ] TG-080 Gestor não altera configurações

## Bloco F — Termos
- [ ] TG-081 PDF do termo de ALUNO
- [ ] TG-082 Termo de SERVIDOR sem CPF
- [ ] TG-083 Termo de CELETISTA/TERCEIRIZADO
- [ ] TG-084 Termo com prazo indefinido
- [ ] TG-085 Anexar PDF assinado
- [ ] TG-086 Anexar imagem assinada (substitui)
- [ ] TG-087 Extensão falsa recusada
- [ ] TG-088 Arquivo acima de 10 MB
- [ ] TG-089 Ver assinado sem arquivo
- [ ] TG-090 Termo restrito ao gestor
- [ ] TG-091 Numeração por ano

## Bloco G — Dashboard, relatórios e configurações
- [ ] TG-092 Dashboard do admin (bug provável nos números)
- [ ] TG-093 Dashboard filtrado por estoque
- [ ] TG-094 Relatório de saldos e CSV
- [ ] TG-095 Relatório de atrasos e termos pendentes
- [ ] TG-096 Gestor não abre Relatórios
- [ ] TG-097 Só admin altera configurações
- [ ] TG-098 Auditoria sem tela (gap conhecido — Não se aplica)

## Gaps conhecidos — decidir antes de liberar para o cliente
- [ ] Setor dono do estoque (S-02): decidir se entra nesta entrega
- [ ] Excluir estoque, tomador e categoria pela tela: decidir se entra
- [ ] Chefia sem grupo no catálogo (TG-022): decidir o comportamento
- [ ] Título do termo e numeração anual: validação institucional pendente
- [ ] Auditoria de tentativas com erro: decidir se é requisito para esta entrega
