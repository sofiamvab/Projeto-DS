# Log da análise de qualidade — Sprint 3, Parte 2

| Item | Valor |
| --- | --- |
| LLM e modelo | Claude Opus 5.5 (`claude-opus-5-5`), via Claude Code |
| Data | 14/11/2026 |
| Escopo | `operacoes.service.ts` (518 linhas), `movimentacoes.service.ts` (694), `termos.service.ts` (243), `tomadores.service.ts` (137) |
| Como a LLM recebeu o código | Lendo cada arquivo inteiro na mesma sessão (não foi chamada isolada à API) |

## Ferramentas

As saídas estão em `docs/qualidade/ferramentas/`.

| Ferramenta | Comando (a partir de `backend/`) | Saída | Observação |
| --- | --- | --- | --- |
| ESLint com regras de qualidade | `npx eslint -c eslint.qualidade.mjs <4 services>` | `eslint-qualidade.txt` (55 avisos) | Config separada; não altera o lint oficial nem a CI. `eslint-plugin-sonarjs` **não** foi instalado (precisa de autorização). |
| Duplicação | `node ../docs/qualidade/ferramentas/duplicacao.js src 5` | `duplicacao.txt` (32 blocos) | Substitui o `npx jscpd src`: o download de pacote via `npx` foi bloqueado na sessão. Janelas de 5 linhas normalizadas. |
| Ciclos de import | `node ../docs/qualidade/ferramentas/ciclos-imports.js src` | `ciclos-imports.txt` (0 ciclos) | Substitui o `npx madge --circular --extensions ts src`, pelo mesmo motivo. |

Para rodar as ferramentas originais do plano, quando autorizado: `npx jscpd src` e `npx madge --circular --extensions ts src`. Os resultados podem ser comparados com os dos scripts.

### Resumo das saídas

- **ESLint:** complexidade acima de 10 em `atualizarBem` (29), `criarEmprestimo` (19), `salvarUpload` (14) e `estornar` (11). Métodos com mais de 50 linhas: `gerarPdf` (160), `estornar` (107), `criarEmprestimo` (102), `atualizarBem` (98), `criarBem` (51), `devolver` (51). Um método com 5 parâmetros (`garantirSaldo`). Números mágicos: 40 dos 55 avisos, sendo 32 em `termos.service.ts`.
- **Duplicação:** 32 blocos. **27 são falsos positivos**: decorators de DTO, listas de import em várias linhas e cabeçalhos de controller, que são o padrão do NestJS. Os relevantes:
  - o esqueleto de `movimentacao.create` de bem (`operacoes.service.ts:136-140 ≈ 407-411`, e mais 3 variações que a janela não pegou);
  - a checagem de permissão por estoque com `if (estoqueId)` (`operacoes.service.ts:84-88 ≈ 271-275`);
  - `permissoes.verificar(..., GERENCIAR)` repetido 4 vezes em `movimentacoes.service.ts`;
  - o resumo `PRODUTO_RESUMO`, igual em `movimentacoes` e `estoques-minimos`.
- **Ciclos:** nenhum. A varredura manual por pasta mostrou `auth → usuarios` e `usuarios → auth`, mas no nível de arquivo não há ciclo: `usuarios.controller` importa guard e decorator de `auth`, e `auth.guard` importa `usuarios.service`.

## Análise com a LLM, um módulo por vez

Prompt base (repetido para cada módulo, trocando o arquivo):

> Analise `<arquivo>` (código abaixo). Liste violações de (a) propriedades de projeto — coesão, acoplamento, integridade conceitual, DRY; (b) princípios SOLID; (c) code smells do catálogo de Fowler (Long Method, Large Class, Duplicated Code, Magic Literal, Feature Envy, Long Parameter List etc.). Para cada achado, cite o **trecho** (arquivo:linhas), diga a categoria e a consequência concreta para manutenção. Não sugira bibliotecas novas. Diga quando não tiver certeza.

| Rodada | Módulo | Achados da LLM (resumo) | Conferência no código |
| --- | --- | --- | --- |
| 1 | `operacoes.service.ts` | (1) Large Class/SRP: bens, empréstimos, devolução, configuração, dashboard e autorização de termo na mesma classe (14 métodos públicos). (2) Magic Literals: 30 strings de estado/tipo (`'EMPRESTADO'` ×4, `'GERINFRA'` ×4, `'DISPONIVEL'` ×3, `'BAIXADO'` ×3...) e `'admin'` em vez de `PAPEL_ADMIN`. (3) Long Method: `atualizarBem` (complexidade 29) e `criarEmprestimo` (19). (4) Duplicated Code: tratamento de conflito em `transacao` igual ao de `movimentacoes`; `movimentacao.create` de bem repetido 5 vezes; checagem `ativo` inline 4 vezes. (5) DIP: depende do `MovimentacoesService` concreto, usado só no `dashboard`. (6) Máscara de CPF/telefone igual à de `tomadores.service.ts`. | Todos confirmados. Ajuste: a LLM disse "regex de prazo duplicada", mas o regex `/^\d{4}-\d{2}-\d{2}$/` aparece **uma vez** (linha 377), então é falso positivo como duplicação; é só parte do Long Method. |
| 2 | `movimentacoes.service.ts` | (1) Long Method: `estornar` (107 linhas). (2) Long Parameter List: `garantirSaldo` (5). (3) Large Class (694 linhas). (4) Magic Number: limite padrão 50 na paginação. (5) Ternário aninhado na mensagem do estorno (linhas 188-192). | (1), (2), (4) e (5) confirmados. (3) **falso positivo**: o tamanho vem de saldo, alertas e histórico, que são todos sobre movimentações e compartilham `calcularSaldos`. A classe é coesa. O arquivo já usa enums do Prisma (29 usos) e nenhuma string solta de tipo. |
| 3 | `termos.service.ts` | (1) Long Method: `gerarPdf` (160 linhas) mistura consulta, regra de exibição por vínculo e layout. (2) Magic Numbers: 32 avisos (coordenadas, fontes, assinatura de arquivo). (3) Feature Envy/acoplamento: depende do `OperacoesService` inteiro só para `autorizarTermo` e `numeroTermo`. (4) Complexidade de `salvarUpload` (14): detecção de tipo de arquivo inline. | (1), (3) e (4) confirmados. (2) **falso positivo em parte**: coordenadas e tamanhos de fonte são valores de layout lidos junto com a chamada, e dar nome a cada um não ajuda a ler. Os bytes de assinatura (`137, 80, 78, 71...`) mereceriam um nome (`ASSINATURA_PNG`). |
| 4 | `tomadores.service.ts` | (1) Acoplamento: `validarTomador` é função de regra exportada de dentro do arquivo do service e importada por `operacoes`. (2) Literal `'admin'` em 4 lugares, embora exista `PAPEL_ADMIN`. (3) `buscarPorId` carrega **todos** os tomadores e filtra em memória. (4) Máscara duplicada com `operacoes`. | Todos confirmados. (3) não estava na lista do plano; é dívida de desempenho, com custo linear no número de tomadores a cada busca. |

## Falsos positivos registrados

| Origem | Achado | Por que é falso positivo |
| --- | --- | --- |
| Duplicação (script) | 27 blocos em DTOs, controllers e imports | Padrão de declaração do NestJS/class-validator; extrair esses decorators pioraria a leitura |
| Varredura por pasta | Ciclo `auth ↔ usuarios` | Não há ciclo entre arquivos; o detector de ciclos confirmou 0 |
| ESLint `no-magic-numbers` | 32 avisos de layout em `termos.service.ts` | Valores de layout do PDF; o significado está na própria chamada (`fontSize(17)`) |
| LLM | "Regex de prazo duplicada" | Aparece uma vez só (`operacoes.service.ts:377`) |
| LLM | `MovimentacoesService` como Large Class | Classe coesa: todos os métodos tratam de movimentações e saldo |
| ESLint `max-lines-per-function` | `criarBem` (51) e `devolver` (51) | Uma linha acima do limite, lineares e sem decisões aninhadas |
