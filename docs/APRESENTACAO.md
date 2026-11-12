# Apresentação · Estoque CIn

## Iniciar

No Windows, você também pode dar dois cliques em **Abrir apresentacao.cmd**, na raiz do projeto.

Na raiz de `Projeto-DS`, execute:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\apresentacao.ps1
```

Espere a mensagem **Pronto. Abra http://localhost:5173** e abra esse endereço no navegador. Mantenha o computador ligado durante a apresentação. Se reiniciar, execute o comando novamente.

O script prepara um PostgreSQL exclusivo em `.demo/postgres`, porta **55432**, banco `estoque_cin_demo`. Os bancos da instalação normal na porta 5432 não são alterados. API: porta 3000; interface: porta 5173. Os processos ficam em segundo plano, e os logs estão em `.demo/`.

Os dados são fictícios e identificados como demonstração. A carga pode ser repetida sem duplicar os cadastros. Registros adicionados pela interface permanecem no banco.

Para parar:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\apresentacao.ps1 -Parar
```

## Roteiro sugerido · 6 a 8 minutos

1. **Dashboard:** explique a visão por estoque. Mostre os três produtos com reposição necessária e o empréstimo vencido.
2. **Estoques:** apresente os setores, suas localizações e o acesso de gestão.
3. **Produtos:** percorra Catálogo, Bens patrimoniais e Estoque mínimo. Mostre o projetor da Gerência de Sistemas, identificado como somente guarda.
4. **Movimentações:** registre uma entrada de papel A4. Mostre o saldo atual e o histórico. Tente uma saída maior que o saldo para demonstrar a recusa.
5. **Tomadores:** cadastre um aluno com nome, CPF fictício de 11 dígitos, curso, telefone e e-mail. Mostre que o formulário muda para servidor e terceirizado.
6. **Empréstimos:** selecione Almoxarifado Central, o tomador e um bem disponível. Deixe a data vazia para usar o prazo padrão. Registre o empréstimo.
7. **Termos:** encontre o novo termo, abra a prévia e baixe o PDF. O upload aceita PDF, JPEG ou PNG com até 10 MB. Só anexe um arquivo assinado de demonstração.
8. **Devolução:** volte a Empréstimos, clique em Devolver e confirme os itens e sua condição. Mostre que o bem volta a estar disponível. Com vários bens, é possível devolver só parte.
9. **Relatórios:** exporte os saldos ou a lista de atrasos em CSV.
10. **Configurações / Usuários:** mostre prazo padrão, unidade, grupos e permissões.

## Regras que já podem ser demonstradas

- Saldo negativo é recusado; correções de consumo usam estorno, sem apagar o histórico.
- Uma contagem registra a quantidade contada e a diferença.
- Nota fiscal e fornecedor são exigidos para entrada de água mineral.
- Bem emprestado não pode ser emprestado de novo; devolução repetida é recusada.
- Bens de outro setor não podem ser movimentados ou emprestados pela GERINFRA.
- Empréstimos e devoluções registram quem realizou a operação.
- Downloads e uploads de termos exigem gestão do estoque do empréstimo.
- Perfis de consulta recebem CPF e telefone mascarados.
- Configurações são exclusivas da administração.

## Limites a apresentar com clareza

O ambiente local usa usuário fixo de desenvolvimento, identificado na interface. A integração Keycloak está implementada; o LDAP institucional precisa de validação no ambiente da universidade.

O PDF é um modelo de demonstração. Os arquivos Word oficiais citados no escopo não estão no repositório. Título, declaração institucional e fidelidade visual aos três modelos precisam ser aprovados antes de uso real. A numeração adotada é `NNN/AAAA`, reiniciada por ano.

A importação de planilhas reais depende de aprovação do cliente e dos arquivos de origem. QR code, assinatura eletrônica, e-mail e previsão de consumo são extras.

## Se algo não abrir

- Verifique se há outro programa usando as portas 3000, 5173 ou 55432.
- Leia `.demo/api-erro.log`, `.demo/frontend-erro.log` e `.demo/postgres.log`.
- Confirme Node.js 24 e a instalação do PostgreSQL.
- O script não precisa da senha do PostgreSQL principal: utiliza apenas o banco local isolado.
- Para instalação manual e login real, siga os READMEs de backend, frontend e `docs/keycloak/`.
