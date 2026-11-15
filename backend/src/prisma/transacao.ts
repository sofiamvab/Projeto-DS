import { ConflictException } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client';
import { PrismaService } from './prisma.service';

// O PostgreSQL recusa a transação com o código 40001. Durante uma consulta, o
// Prisma devolve P2034; no COMMIT, o erro chega direto do driver adapter.
export function ehConflitoDeSerializacao(erro: unknown): boolean {
  if (erro instanceof Prisma.PrismaClientKnownRequestError) {
    return erro.code === 'P2034';
  }
  return (
    erro instanceof Error &&
    erro.name === 'DriverAdapterError' &&
    (erro.cause as { kind?: unknown } | undefined)?.kind ===
      'TransactionWriteConflict'
  );
}

// Violação de índice único (ex.: dois estornos simultâneos da mesma movimentação).
export function ehViolacaoDeUnicidade(erro: unknown): boolean {
  return (
    erro instanceof Prisma.PrismaClientKnownRequestError &&
    erro.code === 'P2002'
  );
}

// Roda `operacao` numa transação Serializable (ESCOPO 5.2): duas operações
// simultâneas não podem ler o mesmo estado e gravar por cima uma da outra.
// O conflito vira 409 com `mensagem`; `tambemConflito` permite tratar outros
// erros (ex.: unicidade) da mesma forma. Qualquer outro erro é repassado.
export async function executarSerializavel<T>(
  prisma: PrismaService,
  operacao: (transacao: Prisma.TransactionClient) => Promise<T>,
  mensagem: string,
  tambemConflito: (erro: unknown) => boolean = () => false,
): Promise<T> {
  try {
    return await prisma.$transaction(operacao, {
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
    });
  } catch (erro) {
    if (ehConflitoDeSerializacao(erro) || tambemConflito(erro)) {
      throw new ConflictException(mensagem);
    }
    throw erro;
  }
}
