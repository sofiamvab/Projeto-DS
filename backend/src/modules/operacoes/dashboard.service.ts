import { Injectable } from '@nestjs/common';
import {
  SituacaoBem,
  StatusEmprestimo,
  StatusTermo,
} from '../../generated/prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { PermissoesEstoqueService } from '../auth/permissoes-estoque.service';
import type { UsuarioAutenticado } from '../auth/usuario-autenticado';
import { MovimentacoesService } from '../movimentacoes/movimentacoes.service';
import { hojeRecife, OperacoesService } from './operacoes.service';

// Painel inicial: só lê e agrega dados de bens, empréstimos e movimentações.
// Fica fora do OperacoesService para que bens e empréstimos não dependam do
// MovimentacoesService por causa de uma tela (DT-08).
@Injectable()
export class DashboardService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly permissoes: PermissoesEstoqueService,
    private readonly operacoes: OperacoesService,
    private readonly movimentos: MovimentacoesService,
  ) {}

  async dashboard(usuario: UsuarioAutenticado) {
    const estoques = await this.prisma.estoque.findMany({
      where: { ...this.permissoes.estoquesVisiveis(usuario), ativo: true },
      orderBy: { nome: 'asc' },
    });
    const [bens, emprestimos, config, alertas] = await Promise.all([
      this.operacoes.listarBens(usuario),
      this.operacoes.listarEmprestimos(usuario),
      this.operacoes.configuracao(),
      this.movimentos.listarAlertasVisiveis(usuario),
    ]);
    const saldos = await Promise.all(
      estoques.map(async (estoque) => ({
        estoque,
        saldos: await this.movimentos.listarSaldos(estoque.id, {}, usuario),
      })),
    );
    const hoje = new Date(hojeRecife() + 'T00:00:00-03:00');
    // Conta também a transferência que chega ao estoque de destino, para
    // bater com a lista de movimentações.
    const visiveis = this.permissoes.estoquesVisiveis(usuario);
    const movimentosHoje = await this.prisma.movimentacao.count({
      where: {
        dataHora: { gte: hoje },
        OR: [{ estoque: visiveis }, { estoqueDestino: visiveis }],
      },
    });
    const produtos = new Set([
      ...bens.map((b) => b.produtoId),
      ...saldos.flatMap((s) => s.saldos.map((p) => p.produto.id)),
    ]);
    return {
      totalProdutos: produtos.size,
      totalBens: bens.length,
      movimentosHoje,
      emprestimosAbertos: emprestimos.filter(
        (e) => e.status !== StatusEmprestimo.DEVOLVIDO,
      ).length,
      alertas: config.alertasAtivos ? alertas : [],
      saldos,
      atrasados: emprestimos.filter((e) => e.atrasado),
      ultimosEmprestimos: emprestimos.slice(0, 5),
      termosPendentes: emprestimos.filter(
        (e) => e.statusTermo !== StatusTermo.ASSINADO,
      ),
      estoques: estoques.map((e) => ({
        ...e,
        bens: bens.filter((b) => b.estoqueId === e.id).length,
        emprestados: bens.filter(
          (b) => b.estoqueId === e.id && b.situacao === SituacaoBem.EMPRESTADO,
        ).length,
      })),
    };
  }
}
