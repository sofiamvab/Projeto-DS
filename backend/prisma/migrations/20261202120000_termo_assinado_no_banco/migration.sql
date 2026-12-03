-- O termo assinado passa a ficar no banco, porque o plano gratuito do Render não tem disco persistente.
ALTER TABLE "Emprestimo" ADD COLUMN "arquivoTermoConteudo" BYTEA;
