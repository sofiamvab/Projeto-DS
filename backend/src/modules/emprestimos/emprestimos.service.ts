import {
  Injectable,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CriarEmprestimoDto } from './dto/criar-emprestimo.dto';
import { DevolverEmprestimoDto } from './dto/devolver-emprestimo.dto';

@Injectable()
export class EmprestimosService {
  constructor(private readonly prisma: PrismaService) {}

  async criar(dados: CriarEmprestimoDto, usuarioId: number) {
    return this.prisma.$transaction(async (tx) => {
      // 1. Gerar o Número do Termo (ex: 012/2026)
      const anoAtual = new Date().getFullYear();
      const totalAno = await tx.emprestimo.count({
        where: { numeroTermo: { endsWith: `/${anoAtual}` } },
      });
      const numeroTermo = `${String(totalAno + 1).padStart(3, '0')}/${anoAtual}`;

      // 2. Criar o registo do Empréstimo
      const emprestimo = await tx.emprestimo.create({
        data: {
          numeroTermo,
          tomadorId: dados.tomadorId,
          usuarioId,
          dataPrevistaDevolucao: new Date(dados.dataPrevistaDevolucao),
          status: 'ATIVO',
          itens: {
            create: dados.itens.map((item) => ({ bemId: item.bemId })),
          },
        },
        include: { itens: true },
      });

      // 3. Atualizar Bens e gerar Movimentações Automáticas
      for (const item of dados.itens) {
        const bem = await tx.bem.findUnique({ where: { id: item.bemId } });
        if (!bem || bem.situacao !== 'DISPONIVEL') {
          throw new BadRequestException(
            `O bem ID ${item.bemId} não está disponível.`,
          );
        }

        await tx.bem.update({
          where: { id: item.bemId },
          data: { situacao: 'EMPRESTADO' },
        });

        await tx.movimentacao.create({
          data: {
            tipo: 'SAIDA',
            origem: 'EMPRESTIMO',
            produtoId: bem.produtoId,
            quantidade: 1,
            usuarioId,
            observacao: `Saída automática. Termo: ${numeroTermo}`,
          },
        });
      }

      return emprestimo;
    });
  }

  async devolver(dados: DevolverEmprestimoDto, usuarioId: number) {
    return this.prisma.$transaction(async (tx) => {
      const emprestimo = await tx.emprestimo.findUnique({
        where: { id: dados.emprestimoId },
        include: { itens: true },
      });

      if (!emprestimo)
        throw new NotFoundException('Empréstimo não encontrado.');
      if (emprestimo.status !== 'ATIVO')
        throw new BadRequestException('Empréstimo já devolvido.');

      const dataDevolucao = new Date();
      const estaAtrasado = dataDevolucao > emprestimo.dataPrevistaDevolucao;

      // 1. Atualizar Empréstimo (registar atraso)
      await tx.emprestimo.update({
        where: { id: emprestimo.id },
        data: {
          status: 'DEVOLVIDO',
          dataDevolucao,
          atrasado: estaAtrasado,
        },
      });

      // 2. Atualizar Bens e gerar Movimentações de Entrada
      for (const item of emprestimo.itens) {
        const bem = await tx.bem.findUnique({ where: { id: item.bemId } });

        await tx.bem.update({
          where: { id: item.bemId },
          data: { situacao: 'DISPONIVEL' },
        });

        await tx.movimentacao.create({
          data: {
            tipo: 'ENTRADA',
            origem: 'DEVOLUCAO',
            produtoId: bem.produtoId,
            quantidade: 1,
            usuarioId,
            observacao: `Devolução automática. ${dados.observacao || ''}`,
          },
        });
      }

      return {
        mensagem: 'Devolução registada com sucesso',
        atrasado: estaAtrasado,
      };
    });
  }

  async listarTodos() {
    return this.prisma.emprestimo.findMany({
      include: { tomador: true, itens: { include: { bem: true } } },
      orderBy: { dataCriacao: 'desc' },
    });
  }
}
