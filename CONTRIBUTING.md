# Como contribuir

## Antes de começar

1. Leia o `README.md` e a documentação do starter kit correspondente.
2. Atualize sua branch principal e abra uma branch por tarefa: `feat/<assunto>`, `fix/<assunto>` ou `docs/<assunto>`.
3. Não inclua arquivos `.env`, credenciais, tokens ou dados reais de usuários.

## Commits e pull requests

- Faça commits pequenos e objetivos, no imperativo e em português ou inglês, sem misturar assuntos.
- Abra pull request para a branch principal; não faça push direto nela.
- Descreva o problema, a solução e como validar. Inclua imagens quando alterar a interface.
- Peça revisão de ao menos uma pessoa do grupo e resolva os comentários antes do merge.

## Qualidade

- Siga as convenções, lint e organização do starter kit; não altere configurações compartilhadas sem combinar com o grupo.
- Adicione ou atualize testes para regras de negócio e corrija os testes/lint antes de pedir revisão.
- Não coloque regra de negócio apenas no frontend. A API deve validar quantidade disponível, prazo e devolução.
- Mantenha documentação e exemplos de ambiente atualizados quando alterar configuração ou comandos.

## Integração

- Combine contratos de API e mudanças no modelo de dados antes de desenvolver frontend e backend em paralelo.
- Mudanças incompatíveis em rotas ou dados devem ser sinalizadas no pull request e registradas em `docs/`.
