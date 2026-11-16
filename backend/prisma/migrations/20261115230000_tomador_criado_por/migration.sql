-- AlterTable
ALTER TABLE "Tomador" ADD COLUMN     "criadoPorId" INTEGER;

-- AddForeignKey
ALTER TABLE "Tomador" ADD CONSTRAINT "Tomador_criadoPorId_fkey" FOREIGN KEY ("criadoPorId") REFERENCES "Usuario"("id") ON DELETE SET NULL ON UPDATE CASCADE;
