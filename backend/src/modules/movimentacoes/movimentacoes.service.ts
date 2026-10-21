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
import { ListarMovimentacoesDto } from './dto/listar-movimentacoes.dto';
import { ListarSaldosDto } from './dto/listar-saldos.dto';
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

const ESTOQUE_RESUMO = { id: true, nome: true } as const;

// Pernambuco não tem horário de verão: o dia em Recife é sempre UTC-3.
const FUSO_RECIFE = '-03:00';
const UM_DIA_MS = 86_400_000;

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

  async listarSaldos(
    estoqueId: number,
    filtros: ListarSaldosDto,
    usuario: UsuarioAutenticado,
  ) {
    await this.garantirConsulta(usuario, estoqueId);
    const busca = filtros.busca?.trim();
    const saldos = await this.calcularSaldos(this.prisma, estoqueId, {
      produto: {
        tipoControle: TipoControle.CONSUMO,
        categoriaId: filtros.categoriaId,
        ...(busca
          ? {
              OR: [
                {
                  descricao: { contains: busca, mode: 'insensitive' as const },
                },
                { codigo: { contains: busca, mode: 'insensitive' as const } },
              ],
            }
          : {}),
      },
    });
    const produtos = await this.prisma.produto.findMany({
      where: { id: { in: [...saldos.keys()] } },
      orderBy: [{ descricao: 'asc' }, { id: 'asc' }],
      select: { ...PRODUTO_RESUMO, ativo: true, categoria: true },
    });
    return produtos.map((produto) => ({
      produto,
      saldo: saldos.get(produto.id) ?? 0,
    }));
  }

  async buscarSaldo(
    estoqueId: number,
    produtoId: number,
    usuario: UsuarioAutenticado,
  ) {
    await this.garantirConsulta(usuario, estoqueId);
    const produto = await this.prisma.produto.findUnique({
      where: { id: produtoId },
      select: {
        ...PRODUTO_RESUMO,
        ativo: true,
        tipoControle: true,
        categoria: true,
      },
    });
    if (!produto) throw new NotFoundException('Produto não encontrado.');
    const { tipoControle, ...resumo } = produto;
    if (tipoControle !== TipoControle.CONSUMO) {
      throw new BadRequestException(
        'Saldo de produto patrimonial é contado pelos bens, não por quantidade.',
      );
    }
    // Produto nunca movimentado neste estoque tem saldo zero, não 404.
    const saldo = await this.calcularSaldo(this.prisma, produtoId, estoqueId);
    return { produto: resumo, saldo };
  }

  async listarMovimentacoes(
    estoqueId: number,
    filtros: ListarMovimentacoesDto,
    usuario: UsuarioAutenticado,
  ) {
    await this.garantirConsulta(usuario, estoqueId);
    // `de` e `ate` são dias inteiros no fuso de Recife; `ate` é inclusivo.
    const inicio =
      filtros.de && new Date(`${filtros.de}T00:00:00${FUSO_RECIFE}`);
    const fim =
      filtros.ate &&
      new Date(
        new Date(`${filtros.ate}T00:00:00${FUSO_RECIFE}`).getTime() + UM_DIA_MS,
      );
    if (inicio && fim && inicio >= fim) {
      throw new BadRequestException(
        'A data inicial não pode ser depois da data final.',
      );
    }

    const pagina = filtros.pagina ?? 1;
    const limite = filtros.limite ?? 50;
    const where: Prisma.MovimentacaoWhereInput = {
      // Transferências recebidas também fazem parte do histórico do estoque.
      OR: [{ estoqueId }, { estoqueDestinoId: estoqueId }],
      tipo: filtros.tipo,
      produtoId: filtros.produtoId,
      dataHora: { gte: inicio || undefined, lt: fim || undefined },
    };
    const [itens, total] = await this.prisma.$transaction([
      this.prisma.movimentacao.findMany({
        where,
        orderBy: [{ dataHora: 'desc' }, { id: 'desc' }],
        skip: (pagina - 1) * limite,
        take: limite,
        include: {
          produto: { select: PRODUTO_RESUMO },
          estoque: { select: ESTOQUE_RESUMO },
          estoqueDestino: { select: ESTOQUE_RESUMO },
          usuario: { select: { id: true, nome: true } },
        },
      }),
      this.prisma.movimentacao.count({ where }),
    ]);
    return { itens, total, pagina, limite };
  }

  // Saldo de um produto de consumo em um estoque, sempre calculado a partir
  // das movimentações. Recebe o cliente da transação para enxergar o mesmo
  // estado que será gravado.
  async calcularSaldo(
    cliente: Prisma.TransactionClient,
    produtoId: number,
    estoqueId: number,
  ): Promise<number> {
    const saldos = await this.calcularSaldos(cliente, estoqueId, { produtoId });
    return saldos.get(produtoId) ?? 0;
  }

  // Saldos de todos os produtos movimentados no estoque que passam no filtro,
  // em duas consultas agrupadas (e não uma por produto).
  private async calcularSaldos(
    cliente: Prisma.TransactionClient,
    estoqueId: number,
    filtro: Prisma.MovimentacaoWhereInput,
  ): Promise<Map<number, number>> {
    const porTipo = await cliente.movimentacao.groupBy({
      by: ['produtoId', 'tipo'],
      where: { ...filtro, estoqueId },
      _sum: { quantidade: true },
    });
    const recebidas = await cliente.movimentacao.groupBy({
      by: ['produtoId'],
      where: {
        ...filtro,
        estoqueDestinoId: estoqueId,
        tipo: TipoMovimentacao.TRANSFERENCIA,
      },
      _sum: { quantidade: true },
    });
    const saldos = new Map<number, number>();
    const somar = (produtoId: number, valor: number) =>
      saldos.set(produtoId, (saldos.get(produtoId) ?? 0) + valor);
    for (const grupo of recebidas) {
      somar(grupo.produtoId, grupo._sum.quantidade ?? 0);
    }
    for (const grupo of porTipo) {
      somar(
        grupo.produtoId,
        (SINAL_NO_SALDO[grupo.tipo] ?? 0) * (grupo._sum.quantidade ?? 0),
      );
    }
    return saldos;
  }

  private async garantirConsulta(
    usuario: UsuarioAutenticado,
    estoqueId: number,
  ) {
    if (!(await this.prisma.estoque.count({ where: { id: estoqueId } }))) {
      throw new NotFoundException('Estoque não encontrado.');
    }
    await this.permissoes.verificar(
      usuario,
      estoqueId,
      NivelPermissao.CONSULTAR,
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
    nomeCategoria
      .normalize('NFD')
      .replace(/\p{M}/gu, '') // remove os acentos
      .trim()
      .toLowerCase() === CATEGORIA_AGUA_MINERAL
  );
}
