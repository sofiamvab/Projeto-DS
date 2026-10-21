import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  NivelPermissao,
  Prisma,
  TipoControle,
  TipoMovimentacao,
} from '../../generated/prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { PermissoesEstoqueService } from '../auth/permissoes-estoque.service';
import { UsuarioAutenticado } from '../auth/usuario-autenticado';
import { RegistrarEntradaDto } from './dto/registrar-entrada.dto';
import { RegistrarSaidaDto } from './dto/registrar-saida.dto';

// Efeito de cada tipo no saldo do estoque de origem (ESCOPO 5.2). No ajuste,
// `quantidade` já é a diferença com sinal. A transferência recebida entra à
// parte, pelo `estoqueDestinoId`. ESTORNO entra quando for implementado.
const SINAL_NO_SALDO: Partial<Record<TipoMovimentacao, number>> = {
  [TipoMovimentacao.ENTRADA]: 1,
  [TipoMovimentacao.AJUSTE_CONTAGEM]: 1,
  [TipoMovimentacao.SAIDA]: -1,
  [TipoMovimentacao.BAIXA]: -1,
  [TipoMovimentacao.TRANSFERENCIA]: -1,
};

// Na planilha atual, toda entrega de água tem nota e fornecedor (ESCOPO 5.3).
const CATEGORIA_AGUA_MINERAL = 'agua mineral';

const PRODUTO_RESUMO = {
  id: true,
  codigo: true,
  descricao: true,
  unidade: true,
} as const;

@Injectable()
export class MovimentacoesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly permissoes: PermissoesEstoqueService,
  ) {}

  registrarEntrada(
    estoqueId: number,
    dto: RegistrarEntradaDto,
    usuario: UsuarioAutenticado,
  ) {
    return this.registrar(TipoMovimentacao.ENTRADA, estoqueId, dto, usuario);
  }

  registrarSaida(
    estoqueId: number,
    dto: RegistrarSaidaDto,
    usuario: UsuarioAutenticado,
  ) {
    return this.registrar(TipoMovimentacao.SAIDA, estoqueId, dto, usuario);
  }

  // Saldo de um produto de consumo em um estoque, sempre calculado a partir
  // das movimentações. Recebe o cliente da transação para enxergar o mesmo
  // estado que será gravado.
  async calcularSaldo(
    cliente: Prisma.TransactionClient,
    produtoId: number,
    estoqueId: number,
  ): Promise<number> {
    const porTipo = await cliente.movimentacao.groupBy({
      by: ['tipo'],
      where: { produtoId, estoqueId },
      _sum: { quantidade: true },
    });
    const recebidas = await cliente.movimentacao.aggregate({
      where: {
        produtoId,
        estoqueDestinoId: estoqueId,
        tipo: TipoMovimentacao.TRANSFERENCIA,
      },
      _sum: { quantidade: true },
    });
    return porTipo.reduce(
      (saldo, grupo) =>
        saldo +
        (SINAL_NO_SALDO[grupo.tipo] ?? 0) * (grupo._sum.quantidade ?? 0),
      recebidas._sum.quantidade ?? 0,
    );
  }

  private async registrar(
    tipo: TipoMovimentacao,
    estoqueId: number,
    dto: RegistrarEntradaDto,
    usuario: UsuarioAutenticado,
  ) {
    await this.permissoes.verificar(
      usuario,
      estoqueId,
      NivelPermissao.GERENCIAR,
    );
    const dataHora = dto.dataHora ? new Date(dto.dataHora) : new Date();
    if (dataHora.getTime() > Date.now()) {
      throw new BadRequestException(
        'A data da movimentação não pode ser no futuro.',
      );
    }

    try {
      // Serializable: duas saídas simultâneas não podem ler o mesmo saldo e
      // deixá-lo negativo; uma delas falha com P2034.
      return await this.prisma.$transaction(
        async (transacao) => {
          const estoque = await transacao.estoque.findUnique({
            where: { id: estoqueId },
            select: { ativo: true },
          });
          if (!estoque) throw new NotFoundException('Estoque não encontrado.');
          if (!estoque.ativo) {
            throw new BadRequestException(
              'Estoque desativado não recebe movimentações.',
            );
          }

          const produto = await transacao.produto.findUnique({
            where: { id: dto.produtoId },
            include: { categoria: { select: { nome: true } } },
          });
          if (!produto) throw new NotFoundException('Produto não encontrado.');
          if (!produto.ativo) {
            throw new BadRequestException(
              'Produto desativado não pode ser movimentado.',
            );
          }
          if (produto.tipoControle !== TipoControle.CONSUMO) {
            throw new BadRequestException(
              'Produto patrimonial é movimentado pelos bens, não por quantidade.',
            );
          }

          if (
            tipo === TipoMovimentacao.ENTRADA &&
            ehAguaMineral(produto.categoria.nome) &&
            (!dto.notaFiscal || !dto.fornecedor)
          ) {
            throw new BadRequestException(
              'Nota fiscal e fornecedor são obrigatórios na categoria Água mineral.',
            );
          }

          if (tipo === TipoMovimentacao.SAIDA) {
            const saldo = await this.calcularSaldo(
              transacao,
              produto.id,
              estoqueId,
            );
            if (dto.quantidade > saldo) {
              throw new ConflictException(
                `Saldo insuficiente: há ${saldo} ${produto.unidade} neste estoque.`,
              );
            }
          }

          return transacao.movimentacao.create({
            data: {
              tipo,
              produtoId: produto.id,
              estoqueId,
              quantidade: dto.quantidade,
              dataHora,
              usuarioId: usuario.id,
              observacao: dto.observacao || null,
              notaFiscal: dto.notaFiscal || null,
              fornecedor: dto.fornecedor || null,
            },
            include: { produto: { select: PRODUTO_RESUMO } },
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
          'O saldo foi alterado durante a operação. Tente novamente.',
        );
      }
      throw erro;
    }
  }
}

function ehAguaMineral(nomeCategoria: string) {
  return (
    nomeCategoria.normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase() ===
    CATEGORIA_AGUA_MINERAL
  );
}
