-- CreateEnum
CREATE TYPE "NivelPermissao" AS ENUM ('GERENCIAR', 'CONSULTAR');

-- CreateEnum
CREATE TYPE "TipoControle" AS ENUM ('CONSUMO', 'PATRIMONIAL');

-- CreateEnum
CREATE TYPE "SituacaoBem" AS ENUM ('DISPONIVEL', 'EM_USO', 'EMPRESTADO', 'EM_TRANSITO', 'DOADO', 'AGUARDANDO_BAIXA', 'BAIXADO');

-- CreateEnum
CREATE TYPE "TipoMovimentacao" AS ENUM ('ENTRADA', 'SAIDA', 'AJUSTE_CONTAGEM', 'TRANSFERENCIA', 'EMPRESTIMO', 'DEVOLUCAO', 'BAIXA', 'ESTORNO');

-- CreateEnum
CREATE TYPE "TipoVinculo" AS ENUM ('ALUNO', 'SERVIDOR', 'CELETISTA_TERCEIRIZADO');

-- CreateEnum
CREATE TYPE "StatusEmprestimo" AS ENUM ('ABERTO', 'DEVOLVIDO_PARCIAL', 'DEVOLVIDO');

-- CreateEnum
CREATE TYPE "StatusTermo" AS ENUM ('GERADO', 'ASSINADO');

-- CreateTable
CREATE TABLE "Usuario" (
    "id" SERIAL NOT NULL,
    "keycloakId" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "email" TEXT,
    "username" TEXT NOT NULL,
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadoEm" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Usuario_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Grupo" (
    "id" SERIAL NOT NULL,
    "nome" TEXT NOT NULL,
    "descricao" TEXT,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadoEm" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Grupo_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "GrupoMembro" (
    "id" SERIAL NOT NULL,
    "grupoId" INTEGER NOT NULL,
    "usuarioId" INTEGER NOT NULL,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadoEm" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "GrupoMembro_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PermissaoEstoque" (
    "id" SERIAL NOT NULL,
    "grupoId" INTEGER NOT NULL,
    "estoqueId" INTEGER NOT NULL,
    "nivel" "NivelPermissao" NOT NULL,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadoEm" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PermissaoEstoque_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Estoque" (
    "id" SERIAL NOT NULL,
    "nome" TEXT NOT NULL,
    "descricao" TEXT,
    "localizacao" TEXT,
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadoEm" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Estoque_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Categoria" (
    "id" SERIAL NOT NULL,
    "nome" TEXT NOT NULL,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadoEm" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Categoria_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Produto" (
    "id" SERIAL NOT NULL,
    "codigo" TEXT,
    "descricao" TEXT NOT NULL,
    "unidade" TEXT NOT NULL,
    "categoriaId" INTEGER NOT NULL,
    "tipoControle" "TipoControle" NOT NULL,
    "marca" TEXT,
    "modelo" TEXT,
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadoEm" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Produto_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EstoqueMinimo" (
    "id" SERIAL NOT NULL,
    "produtoId" INTEGER NOT NULL,
    "estoqueId" INTEGER NOT NULL,
    "quantidadeMinima" INTEGER NOT NULL,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadoEm" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "EstoqueMinimo_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Bem" (
    "id" SERIAL NOT NULL,
    "produtoId" INTEGER NOT NULL,
    "tombamento" TEXT,
    "numeroSerie" TEXT,
    "estoqueId" INTEGER NOT NULL,
    "localizacao" TEXT,
    "codigoUnidadeSipac" TEXT,
    "unidadeAdministrativa" TEXT,
    "responsavelDireto" TEXT,
    "situacao" "SituacaoBem" NOT NULL DEFAULT 'DISPONIVEL',
    "setorProprietario" TEXT NOT NULL DEFAULT 'GERINFRA',
    "observacoes" TEXT,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadoEm" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Bem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Movimentacao" (
    "id" SERIAL NOT NULL,
    "tipo" "TipoMovimentacao" NOT NULL,
    "produtoId" INTEGER NOT NULL,
    "bemId" INTEGER,
    "estoqueId" INTEGER NOT NULL,
    "estoqueDestinoId" INTEGER,
    "quantidade" INTEGER NOT NULL,
    "quantidadeContada" INTEGER,
    "dataHora" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "usuarioId" INTEGER NOT NULL,
    "observacao" TEXT,
    "notaFiscal" TEXT,
    "fornecedor" TEXT,
    "emprestimoId" INTEGER,
    "movimentacaoEstornadaId" INTEGER,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadoEm" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Movimentacao_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Tomador" (
    "id" SERIAL NOT NULL,
    "nome" TEXT NOT NULL,
    "tipoVinculo" "TipoVinculo" NOT NULL,
    "cpf" TEXT,
    "siape" TEXT,
    "curso" TEXT,
    "lotacao" TEXT,
    "cargo" TEXT,
    "telefone" TEXT,
    "email" TEXT,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadoEm" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Tomador_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Emprestimo" (
    "id" SERIAL NOT NULL,
    "ano" INTEGER NOT NULL,
    "numero" INTEGER NOT NULL,
    "tomadorId" INTEGER NOT NULL,
    "estoqueId" INTEGER NOT NULL,
    "unidadeAcautelamento" TEXT NOT NULL DEFAULT 'DIRETORIA DO CENTRO DE INFORMÁTICA - CIN',
    "dataRetirada" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "prazoDevolucao" DATE,
    "status" "StatusEmprestimo" NOT NULL DEFAULT 'ABERTO',
    "statusTermo" "StatusTermo" NOT NULL DEFAULT 'GERADO',
    "arquivoTermoAssinado" TEXT,
    "usuarioResponsavelId" INTEGER NOT NULL,
    "observacoes" TEXT,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadoEm" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Emprestimo_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EmprestimoItem" (
    "id" SERIAL NOT NULL,
    "emprestimoId" INTEGER NOT NULL,
    "bemId" INTEGER NOT NULL,
    "dataDevolucao" TIMESTAMP(3),
    "estadoDevolucao" TEXT,
    "observacaoDevolucao" TEXT,
    "usuarioDevolucaoId" INTEGER,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadoEm" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "EmprestimoItem_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Usuario_keycloakId_key" ON "Usuario"("keycloakId");

-- CreateIndex
CREATE UNIQUE INDEX "Usuario_username_key" ON "Usuario"("username");

-- CreateIndex
CREATE UNIQUE INDEX "Grupo_nome_key" ON "Grupo"("nome");

-- CreateIndex
CREATE UNIQUE INDEX "GrupoMembro_grupoId_usuarioId_key" ON "GrupoMembro"("grupoId", "usuarioId");

-- CreateIndex
CREATE UNIQUE INDEX "PermissaoEstoque_grupoId_estoqueId_key" ON "PermissaoEstoque"("grupoId", "estoqueId");

-- CreateIndex
CREATE UNIQUE INDEX "Estoque_nome_key" ON "Estoque"("nome");

-- CreateIndex
CREATE UNIQUE INDEX "Categoria_nome_key" ON "Categoria"("nome");

-- CreateIndex
CREATE UNIQUE INDEX "Produto_codigo_key" ON "Produto"("codigo");

-- CreateIndex
CREATE UNIQUE INDEX "EstoqueMinimo_produtoId_estoqueId_key" ON "EstoqueMinimo"("produtoId", "estoqueId");

-- CreateIndex
CREATE UNIQUE INDEX "Bem_tombamento_key" ON "Bem"("tombamento");

-- CreateIndex
CREATE INDEX "Bem_estoqueId_situacao_idx" ON "Bem"("estoqueId", "situacao");

-- CreateIndex
CREATE UNIQUE INDEX "Movimentacao_movimentacaoEstornadaId_key" ON "Movimentacao"("movimentacaoEstornadaId");

-- CreateIndex
CREATE INDEX "Movimentacao_produtoId_estoqueId_idx" ON "Movimentacao"("produtoId", "estoqueId");

-- CreateIndex
CREATE INDEX "Movimentacao_estoqueId_dataHora_idx" ON "Movimentacao"("estoqueId", "dataHora");

-- CreateIndex
CREATE UNIQUE INDEX "Tomador_cpf_key" ON "Tomador"("cpf");

-- CreateIndex
CREATE UNIQUE INDEX "Tomador_siape_key" ON "Tomador"("siape");

-- CreateIndex
CREATE INDEX "Emprestimo_status_prazoDevolucao_idx" ON "Emprestimo"("status", "prazoDevolucao");

-- CreateIndex
CREATE UNIQUE INDEX "Emprestimo_ano_numero_key" ON "Emprestimo"("ano", "numero");

-- CreateIndex
CREATE UNIQUE INDEX "EmprestimoItem_emprestimoId_bemId_key" ON "EmprestimoItem"("emprestimoId", "bemId");

-- AddForeignKey
ALTER TABLE "GrupoMembro" ADD CONSTRAINT "GrupoMembro_grupoId_fkey" FOREIGN KEY ("grupoId") REFERENCES "Grupo"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GrupoMembro" ADD CONSTRAINT "GrupoMembro_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "Usuario"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PermissaoEstoque" ADD CONSTRAINT "PermissaoEstoque_grupoId_fkey" FOREIGN KEY ("grupoId") REFERENCES "Grupo"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PermissaoEstoque" ADD CONSTRAINT "PermissaoEstoque_estoqueId_fkey" FOREIGN KEY ("estoqueId") REFERENCES "Estoque"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Produto" ADD CONSTRAINT "Produto_categoriaId_fkey" FOREIGN KEY ("categoriaId") REFERENCES "Categoria"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EstoqueMinimo" ADD CONSTRAINT "EstoqueMinimo_produtoId_fkey" FOREIGN KEY ("produtoId") REFERENCES "Produto"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EstoqueMinimo" ADD CONSTRAINT "EstoqueMinimo_estoqueId_fkey" FOREIGN KEY ("estoqueId") REFERENCES "Estoque"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Bem" ADD CONSTRAINT "Bem_produtoId_fkey" FOREIGN KEY ("produtoId") REFERENCES "Produto"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Bem" ADD CONSTRAINT "Bem_estoqueId_fkey" FOREIGN KEY ("estoqueId") REFERENCES "Estoque"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Movimentacao" ADD CONSTRAINT "Movimentacao_produtoId_fkey" FOREIGN KEY ("produtoId") REFERENCES "Produto"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Movimentacao" ADD CONSTRAINT "Movimentacao_bemId_fkey" FOREIGN KEY ("bemId") REFERENCES "Bem"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Movimentacao" ADD CONSTRAINT "Movimentacao_estoqueId_fkey" FOREIGN KEY ("estoqueId") REFERENCES "Estoque"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Movimentacao" ADD CONSTRAINT "Movimentacao_estoqueDestinoId_fkey" FOREIGN KEY ("estoqueDestinoId") REFERENCES "Estoque"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Movimentacao" ADD CONSTRAINT "Movimentacao_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Movimentacao" ADD CONSTRAINT "Movimentacao_emprestimoId_fkey" FOREIGN KEY ("emprestimoId") REFERENCES "Emprestimo"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Movimentacao" ADD CONSTRAINT "Movimentacao_movimentacaoEstornadaId_fkey" FOREIGN KEY ("movimentacaoEstornadaId") REFERENCES "Movimentacao"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Emprestimo" ADD CONSTRAINT "Emprestimo_tomadorId_fkey" FOREIGN KEY ("tomadorId") REFERENCES "Tomador"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Emprestimo" ADD CONSTRAINT "Emprestimo_estoqueId_fkey" FOREIGN KEY ("estoqueId") REFERENCES "Estoque"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Emprestimo" ADD CONSTRAINT "Emprestimo_usuarioResponsavelId_fkey" FOREIGN KEY ("usuarioResponsavelId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmprestimoItem" ADD CONSTRAINT "EmprestimoItem_emprestimoId_fkey" FOREIGN KEY ("emprestimoId") REFERENCES "Emprestimo"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmprestimoItem" ADD CONSTRAINT "EmprestimoItem_bemId_fkey" FOREIGN KEY ("bemId") REFERENCES "Bem"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmprestimoItem" ADD CONSTRAINT "EmprestimoItem_usuarioDevolucaoId_fkey" FOREIGN KEY ("usuarioDevolucaoId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- ---------------------------------------------------------------------------
-- Regras escritas à mão (o Prisma não gera checks nem índices parciais)
-- ---------------------------------------------------------------------------

-- Bem: tombamento OU número de série é obrigatório (ESCOPO 4).
ALTER TABLE "Bem" ADD CONSTRAINT "Bem_tombamento_ou_numeroSerie_check"
  CHECK ("tombamento" IS NOT NULL OR "numeroSerie" IS NOT NULL);

-- Movimentação: quantidade > 0; no AJUSTE_CONTAGEM ela é a diferença
-- (contado - saldo anterior) e exige a quantidade contada.
ALTER TABLE "Movimentacao" ADD CONSTRAINT "Movimentacao_quantidade_check"
  CHECK ("tipo" = 'AJUSTE_CONTAGEM' OR "quantidade" > 0);
ALTER TABLE "Movimentacao" ADD CONSTRAINT "Movimentacao_ajuste_contagem_check"
  CHECK ("tipo" <> 'AJUSTE_CONTAGEM' OR "quantidadeContada" >= 0);

-- Transferência precisa de destino diferente da origem; outros tipos não têm destino.
ALTER TABLE "Movimentacao" ADD CONSTRAINT "Movimentacao_transferencia_check"
  CHECK (
    ("tipo" = 'TRANSFERENCIA' AND "estoqueDestinoId" IS NOT NULL AND "estoqueDestinoId" <> "estoqueId")
    OR ("tipo" <> 'TRANSFERENCIA' AND "estoqueDestinoId" IS NULL)
  );

-- Estorno sempre referencia a movimentação original.
ALTER TABLE "Movimentacao" ADD CONSTRAINT "Movimentacao_estorno_check"
  CHECK (("tipo" = 'ESTORNO') = ("movimentacaoEstornadaId" IS NOT NULL));

-- Estoque mínimo não pode ser negativo.
ALTER TABLE "EstoqueMinimo" ADD CONSTRAINT "EstoqueMinimo_quantidadeMinima_check"
  CHECK ("quantidadeMinima" >= 0);

-- Um bem não pode estar em dois empréstimos ao mesmo tempo (item sem devolução).
CREATE UNIQUE INDEX "EmprestimoItem_bem_em_aberto_key"
  ON "EmprestimoItem"("bemId") WHERE "dataDevolucao" IS NULL;
