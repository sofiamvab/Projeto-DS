CREATE TABLE "Configuracao" (
  "id" INTEGER NOT NULL DEFAULT 1,
  "prazoPadraoDias" INTEGER NOT NULL DEFAULT 7,
  "unidadeAcautelamento" TEXT NOT NULL DEFAULT 'DIRETORIA DO CENTRO DE INFORMÁTICA - CIN',
  "alertasAtivos" BOOLEAN NOT NULL DEFAULT true,
  "atualizadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Configuracao_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "Configuracao_unica" CHECK ("id" = 1),
  CONSTRAINT "Configuracao_prazo" CHECK ("prazoPadraoDias" BETWEEN 1 AND 365)
);
CREATE TABLE "Auditoria" (
  "id" SERIAL NOT NULL,
  "usuarioId" INTEGER NOT NULL,
  "metodo" TEXT NOT NULL,
  "caminho" TEXT NOT NULL,
  "dataHora" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Auditoria_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "Auditoria_usuarioId_dataHora_idx" ON "Auditoria"("usuarioId", "dataHora");
