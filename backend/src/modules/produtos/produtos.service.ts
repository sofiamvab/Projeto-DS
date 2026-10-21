import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '../../generated/prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { AtualizarProdutoDto } from './dto/atualizar-produto.dto';
import { CriarProdutoDto } from './dto/criar-produto.dto';
import { ListarProdutosDto } from './dto/listar-produtos.dto';

@Injectable()
export class ProdutosService {
  constructor(private readonly prisma: PrismaService) {}

  listar(filtros: ListarProdutosDto) {
    return this.prisma.produto.findMany({
      where: {
        categoriaId: filtros.categoriaId,
        tipoControle: filtros.tipoControle,
        ativo: filtros.ativo,
        ...(filtros.busca?.trim()
          ? {
              OR: [
                {
                  descricao: {
                    contains: filtros.busca.trim(),
                    mode: 'insensitive' as const,
                  },
                },
                {
                  codigo: {
                    contains: filtros.busca.trim(),
                    mode: 'insensitive' as const,
                  },
                },
              ],
            }
          : {}),
      },
      orderBy: [{ descricao: 'asc' }, { id: 'asc' }],
      include: { categoria: true },
    });
  }

  async buscar(id: number) {
    const produto = await this.prisma.produto.findUnique({
      where: { id },
      include: { categoria: true },
    });
    if (!produto) throw new NotFoundException('Produto não encontrado.');
    return produto;
  }

  criar(dto: CriarProdutoDto) {
    return this.prisma.produto.create({
      data: dto,
      include: { categoria: true },
    });
  }

  async atualizar(id: number, dto: AtualizarProdutoDto) {
    try {
      return await this.prisma.$transaction(
        async (transacao) => {
          const produto = await transacao.produto.findUnique({
            where: { id },
            include: {
              _count: { select: { bens: true, movimentacoes: true } },
            },
          });
          if (!produto) throw new NotFoundException('Produto não encontrado.');
          // Alterar a interpretação do saldo não pode converter bens ou
          // reclassificar o histórico já registrado (ESCOPO 4 e 5.2).
          if (
            dto.tipoControle !== undefined &&
            dto.tipoControle !== produto.tipoControle &&
            (produto._count.bens > 0 || produto._count.movimentacoes > 0)
          ) {
            throw new ConflictException(
              'Não é possível alterar o tipo de controle de produto com bens ou movimentações.',
            );
          }
          return transacao.produto.update({
            where: { id },
            data: dto,
            include: { categoria: true },
          });
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
    } catch (erro) {
      if (
        erro instanceof Prisma.PrismaClientKnownRequestError &&
        erro.code === 'P2034'
      ) {
        throw new ConflictException(
          'O produto foi alterado durante a operação. Atualize os dados e tente novamente.',
        );
      }
      throw erro;
    }
  }

  async remover(id: number) {
    // As FKs preservam bens, movimentações e mínimos vinculados ao produto.
    await this.prisma.produto.delete({ where: { id } });
  }
}
