# Modelo de dados inicial

> **Desatualizado.** Este arquivo é a primeira versão, sem multiestoque nem permissões. Até a equipe aprová-lo e atualizá-lo, vale o modelo da seção 4 do [`ESCOPO.md`](ESCOPO.md).

## Item

`id`, `nome`, `categoria`, `quantidade_total`, `quantidade_minima`, `localizacao`, `situacao`.

Para empréstimo de itens de consumo em quantidade, a disponibilidade pode ser derivada de `quantidade_total - quantidade emprestada`; no fluxo mínimo, registrar uma saída reduz o saldo e a devolução o repõe. O grupo deve decidir com o cliente se prefere manter `quantidade_disponivel` explícita ou calcular o saldo a partir de movimentações.

## Empréstimo

`id`, `item_id`, `responsavel`, `quantidade`, `data_saida`, `prazo`, `data_devolucao`, `status`.

O status `atrasado` é derivado quando não devolvido e `prazo` anterior à data atual. Recomenda-se persistir apenas ativo/devolvido para evitar status vencido desatualizado.

## Regras de consistência

- Quantidade e quantidade mínima não podem ser negativas; quantidade emprestada deve ser maior que zero.
- Não emprestar mais que o saldo disponível.
- Criar empréstimo e baixar saldo na mesma transação.
- Devolver apenas empréstimos ainda ativos; repor o saldo uma única vez.
- Um registro de patrimônio individual (tombamento/serial) não deve ser emprestado simultaneamente em dois empréstimos ativos. Confirmar se esse controle entra no escopo da Sprint 2.
- Multiestoque e autorização por estoque são requisitos do produto, mas o fluxo mínimo acordado ainda não inclui estoque e permissões no modelo. Validar com cliente/equipe antes de fixar a estrutura do banco.
