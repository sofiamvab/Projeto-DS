**Sistema Integrado de Gestão da Gerência de Infraestrutura**

**GERINFRA — CIn/UFPE**

*Sprint 1 — Problema e Requisitos*

**1. Descrição do Problema a Ser Resolvido**

A Gerência de Infraestrutura (GERINFRA) do CIn/UFPE é responsável pela
manutenção, suporte operacional, gestão de bens e materiais, e
atendimento ao público acadêmico e administrativo do centro. Apesar da
criticidade dessas atividades, a gestão é hoje feita de forma
descentralizada e manual, através de:

- Múltiplas planilhas Excel isoladas entre si, uma para cada tipo de
  controle (patrimônio, água, copa, expediente);

- Arquivos avulsos, sem versionamento ou backup centralizado;

- O sistema de OS da própria universidade (Arquimedes/SIPAC), que não se
  comunica com os controles internos da GERINFRA.

Essa fragmentação gera consequências concretas no dia a dia da equipe:

**a) Descentralização e redundância de dados**

A mesma informação (por exemplo, dados de um equipamento ou de um
solicitante) pode precisar ser digitada em mais de um lugar, aumentando
o esforço manual e o risco de divergência entre as fontes.

**b) Falta de automação para cálculos contínuos**

Médias de consumo de estoque (água, copa, expediente) e alertas de
ressuprimento não são calculados automaticamente — dependem de
conferência manual da equipe, o que atrasa a identificação de itens em
falta e pode gerar desabastecimento.

**c) Risco de inconsistência no controle patrimonial**

Os Termos de Acautelamento (documento que formaliza o empréstimo de um
bem) são preenchidos manualmente, variando conforme o tipo de usuário
(aluno, servidor público ou celetista/terceirizado). Isso aumenta o
risco de erro no preenchimento e dificulta o controle de prazos de
devolução, podendo levar a bens emprestados sem controle de vigência.

**d) Sobrecarga operacional e informacional**

A equipe da GERINFRA gasta tempo significativo em tarefas repetitivas de
registro e conferência manual, tempo que poderia ser direcionado ao
atendimento e à manutenção predial propriamente ditos.

**e) Falta de visibilidade gerencial**

Como os dados estão espalhados, não há um panorama consolidado do estado
do almoxarifado, da situação dos bens patrimoniais nem do andamento das
ordens de serviço — dificultando a tomada de decisão pela chefia
(Gerência de Infraestrutura).

> **Problema central:** a ausência de um sistema único, integrado e
> automatizado para controle patrimonial, gestão de estoque e
> acompanhamento de ordens de serviço gera retrabalho, risco de erro,
> perda de tempo operacional e falta de visibilidade gerencial sobre as
> atividades da GERINFRA.

**2. Requisitos com Histórias de Usuário**

**Módulo 1 — Gestão Patrimonial e Termos de Acautelamento**

> **RF01 —** *Como **responsável pela GERINFRA***, quero cadastrar um
> bem informando número de tombamento, número serial, descrição
> completa, marca, modelo, código da unidade no SIPAC, unidade
> administrativa e localidade exata (bloco, sala, laboratório ou
> almoxarifado), para manter um inventário completo e rastreável.
>
> **RF02 —** *Como **responsável pela GERINFRA***, quero registrar o
> responsável direto por cada bem, para saber quem está com o item a
> qualquer momento.
>
> **RF03 —** *Como **responsável pela GERINFRA***, quero classificar a
> situação cadastral de cada bem (Em uso, Emprestado/Acautelado, Doado,
> Em trânsito, Aguardando baixa/descarte), para refletir o ciclo de vida
> real do item.
>
> **RF04 —** *Como **responsável pela GERINFRA***, quero registrar
> observações técnicas e histórico de cada bem, para manter um registro
> de manutenções e ocorrências anteriores.
>
> **RF05 —** *Como **responsável pela GERINFRA***, quero que o sistema
> gere e preencha automaticamente o Termo de Acautelamento adequado
> conforme o tipo de solicitante — Aluno, Servidor Público ou
> Celetista/Terceirizado —, para eliminar o preenchimento manual e
> reduzir erros.
>
> **RF06 —** *Como **gestor***, quero que o sistema controle a vigência
> e o prazo limite de devolução de cada bem emprestado, para acompanhar
> o cumprimento dos acordos de empréstimo.
>
> **RF07 —** *Como **gestor***, quero receber alertas automáticos de
> equipamentos com devolução em atraso, para agir rapidamente na
> cobrança.

**Módulo 2 — Controle de Estoque e Almoxarifado**

> **RF08 —** *Como **almoxarife***, quero registrar as entregas
> programadas de água mineral (2 remessas semanais) e as baixas por
> consumo, para manter o saldo sempre atualizado.
>
> **RF09 —** *Como **almoxarife***, quero visualizar o saldo em tempo
> real de água mineral, para saber quando repor.
>
> **RF10 —** *Como **almoxarife***, quero registrar entradas e saídas de
> materiais de copa e cozinha (descartáveis, café, açúcar, adoçante
> etc.), para manter o controle físico do estoque.
>
> **RF11 —** *Como **gestor***, quero que o sistema calcule
> automaticamente a média de consumo mensal de materiais de copa e
> cozinha, para subsidiar novos pedidos de compra.
>
> **RF12 —** *Como **almoxarife***, quero registrar entradas e saídas de
> materiais de expediente e escritório de forma rápida, para agilizar o
> controle diário.
>
> **RF13 —** *Como **almoxarife***, quero que o sistema identifique se
> um registro de material de expediente se refere a uma entrada de
> insumos ou a uma contagem periódica de conferência física, para
> diferenciar os tipos de movimentação.
>
> **RF14 —** *Como **gestor***, quero definir um estoque mínimo para
> cada item de expediente e receber alerta de reposição quando esse
> limite for atingido, para evitar desabastecimento.
>
> **RF15 —** *Como **responsável pela GERINFRA***, quero identificar
> separadamente os bens da Gerência de Sistemas que estão apenas
> fisicamente guardados no almoxarifado da GERINFRA, mantendo clara a
> responsabilidade de movimentação do setor de origem, para não
> confundi-los com o patrimônio ou estoque próprio da GERINFRA.

**Módulo 3 — Ordens de Serviço e Manutenção Predial**

> **RF16 —** *Como **solicitante interno***, quero abrir um chamado
> classificando-o como Equipamento ou Serviço de Manutenção Diária, para
> direcionar corretamente o atendimento.
>
> **RF17 —** *Como **solicitante interno***, quero selecionar a
> especialidade do chamado (Climatização/Ar-condicionado, Vidraçaria,
> Gesso, Elétrica, Hidráulica, Pintura etc.), para que o serviço seja
> encaminhado à equipe certa.
>
> **RF18 —** *Como **solicitante interno***, quero informar a
> localização estruturada do problema (Bloco → espaço específico, ex.:
> Banheiro Feminino, Auditório, Sala X), para que a equipe de manutenção
> localize o local exato.
>
> **RF19 —** *Como **solicitante interno***, quero descrever
> detalhadamente a patologia/problema e anexar fotos, para facilitar o
> diagnóstico antes do atendimento.
>
> **RF20 —** *Como **solicitante interno***, quero que o sistema
> registre automaticamente meu nome e a data/horário da abertura do
> chamado, para manter rastreabilidade.
>
> **RF21 —** *Como **responsável pela GERINFRA***, quero acompanhar o
> status de cada ordem de serviço em um fluxo definido (Para Atender →
> Em Andamento → Vencido/Atrasado → Aguardando Avaliação → Concluído),
> para monitorar o andamento dos atendimentos.
>
> **RF22 —** *Como **responsável pela GERINFRA***, quero registrar
> laudos técnicos, orçamentos e planos de serviços recorrentes
> associados a uma OS, para manter o histórico técnico completo.
>
> **RF23 —** *Como **gestor***, quero visualizar o extrato do serviço
> executado em cada OS, para conferir o que foi de fato realizado.

**Módulo 4 — Dashboard e Painel Gerencial**

> **RF24 —** *Como **gestor***, quero visualizar indicadores visuais do
> saldo do almoxarifado, com destaque para itens em estado crítico, para
> agir preventivamente contra desabastecimento.
>
> **RF25 —** *Como **gestor***, quero visualizar o status consolidado
> das ordens de serviço prediais (tempo médio de atendimento, pendentes
> vs. resolvidas), para avaliar a eficiência da manutenção.
>
> **RF26 —** *Como **gestor***, quero visualizar um panorama dos bens
> patrimoniais (quantidade acautelada vs. em uso no centro), para ter
> visão geral do patrimônio sob responsabilidade da GERINFRA.
>
> **RF27 —** *Como **gestor***, quero exportar os dados do dashboard em
> formatos amigáveis (PDF e planilhas), para compartilhar relatórios com
> a chefia ou outros setores.
