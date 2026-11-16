import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  NivelPermissao,
  Prisma,
  SituacaoBem,
  TipoControle,
  TipoMovimentacao,
} from '../../generated/prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import {
  ehViolacaoDeUnicidade,
  executarSerializavel,
} from '../../prisma/transacao';
import { PermissoesEstoqueService } from '../auth/permissoes-estoque.service';
import { UsuarioAutenticado } from '../auth/usuario-autenticado';
import { EstornarMovimentacaoDto } from './dto/estornar-movimentacao.dto';
import { ListarMovimentacoesDto } from './dto/listar-movimentacoes.dto';
import { ListarSaldosDto } from './dto/listar-saldos.dto';
import { RegistrarContagemDto } from './dto/registrar-contagem.dto';
import { RegistrarEntradaDto } from './dto/registrar-entrada.dto';
import { RegistrarSaidaDto } from './dto/registrar-saida.dto';
import { RegistrarTransferenciaDto } from './dto/registrar-transferencia.dto';

// Efeito de cada tipo no saldo do estoque de origem (ESCOPO 5.2). No ajuste,
// `quantidade` já é a diferença com sinal. A transferência recebida entra à
// parte, pelo `estoqueDestinoId`. O ESTORNO não tem sinal: o saldo ignora a
// movimentação estornada, o que equivale a desfazê-la.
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

// Contagem se corrige com outra contagem; os tipos patrimoniais são dos
// módulos de bens e empréstimos.
const ESTORNAVEIS: TipoMovimentacao[] = [
  TipoMovimentacao.ENTRADA,
  TipoMovimentacao.SAIDA,
  TipoMovimentacao.TRANSFERENCIA,
];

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

  // Conferência física (RF13): grava o que foi contado e a diferença para o
  // saldo atual. Sem data informada, porque a diferença só vale para agora.
  async registrarContagem(
    estoqueId: number,
    dto: RegistrarContagemDto,
    usuario: UsuarioAutenticado,
  ) {
    await this.permissoes.verificar(
      usuario,
      estoqueId,
      NivelPermissao.GERENCIAR,
    );
    return this.emTransacao(async (transacao) => {
      await this.validarEstoque(transacao, estoqueId);
      const produto = await this.validarProduto(transacao, dto.produtoId);
      const saldo = await this.calcularSaldo(transacao, produto.id, estoqueId);
      return transacao.movimentacao.create({
        data: {
          tipo: TipoMovimentacao.AJUSTE_CONTAGEM,
          produtoId: produto.id,
          estoqueId,
          quantidade: dto.quantidadeContada - saldo,
          quantidadeContada: dto.quantidadeContada,
          usuarioId: usuario.id,
          observacao: dto.observacao || null,
        },
        include: { produto: { select: PRODUTO_RESUMO } },
      });
    });
  }

  // Uma única movimentação: sai da origem (estoque da URL) e entra no destino.
  // A permissão é exigida só na origem (ESCOPO 5.3).
  async registrarTransferencia(
    estoqueId: number,
    dto: RegistrarTransferenciaDto,
    usuario: UsuarioAutenticado,
  ) {
    await this.permissoes.verificar(
      usuario,
      estoqueId,
      NivelPermissao.GERENCIAR,
    );
    if (dto.estoqueDestinoId === estoqueId) {
      throw new BadRequestException(
        'O estoque de destino deve ser diferente do de origem.',
      );
    }
    const dataHora = validarDataHora(dto.dataHora);
    return this.emTransacao(async (transacao) => {
      await this.validarEstoque(transacao, estoqueId);
      await this.validarEstoque(transacao, dto.estoqueDestinoId, 'de destino');
      const produto = await this.validarProduto(transacao, dto.produtoId);
      await this.garantirSaldo(transacao, produto, estoqueId, dto.quantidade);
      return transacao.movimentacao.create({
        data: {
          tipo: TipoMovimentacao.TRANSFERENCIA,
          produtoId: produto.id,
          estoqueId,
          estoqueDestinoId: dto.estoqueDestinoId,
          quantidade: dto.quantidade,
          dataHora,
          usuarioId: usuario.id,
          observacao: dto.observacao || null,
        },
        include: {
          produto: { select: PRODUTO_RESUMO },
          estoqueDestino: { select: ESTOQUE_RESUMO },
        },
      });
    });
  }

  // Cria um ESTORNO que aponta para a original; ela nunca é alterada
  // (ESCOPO 5.2). Exige GERENCIAR no estoque onde a original foi registrada.
  async estornar(
    estoqueId: number,
    movimentacaoId: number,
    dto: EstornarMovimentacaoDto,
    usuario: UsuarioAutenticado,
  ) {
    await this.permissoes.verificar(
      usuario,
      estoqueId,
      NivelPermissao.GERENCIAR,
    );
    try {
      return await this.emTransacao(async (transacao) => {
        await this.validarEstoque(transacao, estoqueId);
        const original = await transacao.movimentacao.findFirst({
          where: { id: movimentacaoId, estoqueId },
          include: {
            estorno: { select: { id: true } },
            produto: { select: { id: true, unidade: true } },
          },
        });
        if (!original) {
          throw new NotFoundException('Movimentação não encontrada.');
        }
        if (original.bemId)
          throw new BadRequestException(
            'Movimentações patrimoniais são corrigidas no cadastro do bem ou no empréstimo.',
          );
        if (!ESTORNAVEIS.includes(original.tipo)) {
          throw new BadRequestException(
            original.tipo === TipoMovimentacao.AJUSTE_CONTAGEM
              ? 'Contagem não é estornada: registre uma nova contagem.'
              : original.tipo === TipoMovimentacao.ESTORNO
                ? 'Um estorno não pode ser estornado.'
                : 'Movimentação de bem patrimonial não é estornada por aqui.',
          );
        }
        if (original.estorno) {
          throw new ConflictException('Esta movimentação já foi estornada.');
        }

        // Uma contagem registrada depois já levou o saldo ao valor real;
        // estornar agora corrigiria o mesmo erro duas vezes. "Depois" é pela
        // ordem de registro (id), porque a data informada pode ser retroativa.
        const estoquesAfetados = [estoqueId];
        if (original.estoqueDestinoId) {
          estoquesAfetados.push(original.estoqueDestinoId);
        }
        const contagemPosterior = await transacao.movimentacao.findFirst({
          where: {
            tipo: TipoMovimentacao.AJUSTE_CONTAGEM,
            produtoId: original.produtoId,
            estoqueId: { in: estoquesAfetados },
            id: { gt: original.id },
          },
          select: { id: true },
        });
        if (contagemPosterior) {
          throw new ConflictException(
            'Há uma contagem registrada depois desta movimentação, e o saldo já foi ajustado por ela. Registre uma nova contagem.',
          );
        }

        // Desfazer uma entrada tira da origem; desfazer uma transferência tira
        // do destino. Nenhum dos dois pode deixar saldo negativo.
        if (original.tipo === TipoMovimentacao.ENTRADA) {
          await this.garantirSaldo(
            transacao,
            original.produto,
            estoqueId,
            original.quantidade,
          );
        } else if (original.estoqueDestinoId) {
          await this.garantirSaldo(
            transacao,
            original.produto,
            original.estoqueDestinoId,
            original.quantidade,
            'no estoque de destino',
          );
        }

        return transacao.movimentacao.create({
          data: {
            tipo: TipoMovimentacao.ESTORNO,
            produtoId: original.produtoId,
            estoqueId,
            quantidade: original.quantidade,
            usuarioId: usuario.id,
            observacao: dto.motivo,
            movimentacaoEstornadaId: original.id,
          },
          include: {
            produto: { select: PRODUTO_RESUMO },
            movimentacaoEstornada: {
              select: {
                id: true,
                tipo: true,
                quantidade: true,
                dataHora: true,
              },
            },
          },
        });
      });
    } catch (erro) {
      // Dois estornos simultâneos: o índice único barra o segundo.
      if (ehViolacaoDeUnicidade(erro)) {
        throw new ConflictException('Esta movimentação já foi estornada.');
      }
      throw erro;
    }
  }

  async listarSaldos(
    estoqueId: number,
    filtros: ListarSaldosDto,
    usuario: UsuarioAutenticado,
  ) {
    await this.garantirConsulta(usuario, estoqueId);
    const busca = filtros.busca?.trim();
    const filtroProduto: Prisma.ProdutoWhereInput = {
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
    };
    const [saldos, patrimoniais] = await Promise.all([
      this.calcularSaldos(this.prisma, estoqueId, {
        produto: { ...filtroProduto, tipoControle: TipoControle.CONSUMO },
      }),
      this.contarBens(estoqueId, {
        produto: { ...filtroProduto, tipoControle: TipoControle.PATRIMONIAL },
      }),
    ]);
    const produtos = await this.prisma.produto.findMany({
      where: { id: { in: [...saldos.keys(), ...patrimoniais.keys()] } },
      orderBy: [{ descricao: 'asc' }, { id: 'asc' }],
      select: { ...PRODUTO_RESUMO, ativo: true, categoria: true },
    });
    const minimos = await this.prisma.estoqueMinimo.findMany({
      where: { estoqueId, produtoId: { in: produtos.map((p) => p.id) } },
      select: { produtoId: true, quantidadeMinima: true },
    });
    const minimoPorProduto = new Map(
      minimos.map((m) => [m.produtoId, m.quantidadeMinima]),
    );
    return produtos.map((produto) => {
      const patrimonio = patrimoniais.get(produto.id);
      if (patrimonio) {
        return {
          produto,
          ...patrimonio,
          quantidadeMinima: null,
          estoqueBaixo: false,
        };
      }
      const saldo = saldos.get(produto.id) ?? 0;
      return {
        produto,
        saldo,
        ...situacaoDoMinimo(saldo, minimoPorProduto.get(produto.id)),
      };
    });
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
    if (tipoControle === TipoControle.PATRIMONIAL) {
      const saldos = await this.contarBens(estoqueId, { produtoId });
      return {
        produto: resumo,
        ...(saldos.get(produtoId) ?? saldoPatrimonialVazio()),
        quantidadeMinima: null,
        estoqueBaixo: false,
      };
    }
    // Produto nunca movimentado neste estoque tem saldo zero, não 404.
    const saldo = await this.calcularSaldo(this.prisma, produtoId, estoqueId);
    const minimo = await this.prisma.estoqueMinimo.findUnique({
      where: { produtoId_estoqueId: { produtoId, estoqueId } },
      select: { quantidadeMinima: true },
    });
    return {
      produto: resumo,
      saldo,
      ...situacaoDoMinimo(saldo, minimo?.quantidadeMinima),
    };
  }

  // ESCOPO 5.2: patrimônio é contado pelos bens, por situação. Uma consulta
  // agrupada atende todos os produtos do estoque, sem somar o livro-razão
  // nem confundir o total de bens com os que estão disponíveis para emprestar.
  private async contarBens(estoqueId: number, filtro: Prisma.BemWhereInput) {
    const grupos = await this.prisma.bem.groupBy({
      by: ['produtoId', 'situacao'],
      where: { ...filtro, estoqueId },
      _count: { _all: true },
    });
    const saldos = new Map<number, ReturnType<typeof saldoPatrimonialVazio>>();
    for (const grupo of grupos) {
      const saldo = saldos.get(grupo.produtoId) ?? saldoPatrimonialVazio();
      saldo.porSituacao[grupo.situacao] = grupo._count._all;
      saldo.saldo += grupo._count._all;
      saldos.set(grupo.produtoId, saldo);
    }
    return saldos;
  }

  // Alerta de estoque baixo (ESCOPO 5.6): saldo ≤ mínimo, calculado na
  // consulta. Parte dos mínimos configurados, para incluir também produtos
  // que nunca tiveram entrada.
  async listarAlertas(estoqueId: number, usuario: UsuarioAutenticado) {
    await this.garantirConsulta(usuario, estoqueId);
    return this.calcularAlertas({ id: estoqueId });
  }

  // Todos os estoques que o usuário pode ver (dashboard).
  listarAlertasVisiveis(usuario: UsuarioAutenticado) {
    return this.calcularAlertas(this.permissoes.estoquesVisiveis(usuario));
  }

  private async calcularAlertas(estoques: Prisma.EstoqueWhereInput) {
    // Desativados ficam de fora; o mínimo de patrimonial depende dos bens.
    const minimos = await this.prisma.estoqueMinimo.findMany({
      where: {
        estoque: { ...estoques, ativo: true },
        produto: { ativo: true, tipoControle: TipoControle.CONSUMO },
      },
      include: {
        produto: { select: PRODUTO_RESUMO },
        estoque: { select: ESTOQUE_RESUMO },
      },
    });

    const produtosPorEstoque = new Map<number, number[]>();
    for (const minimo of minimos) {
      const ids = produtosPorEstoque.get(minimo.estoqueId) ?? [];
      ids.push(minimo.produtoId);
      produtosPorEstoque.set(minimo.estoqueId, ids);
    }
    const saldosPorEstoque = new Map<number, Map<number, number>>();
    for (const [estoqueId, produtoIds] of produtosPorEstoque) {
      saldosPorEstoque.set(
        estoqueId,
        await this.calcularSaldos(this.prisma, estoqueId, {
          produtoId: { in: produtoIds },
        }),
      );
    }

    return minimos
      .map((minimo) => {
        const saldo =
          saldosPorEstoque.get(minimo.estoqueId)?.get(minimo.produtoId) ?? 0;
        return {
          estoque: minimo.estoque,
          produto: minimo.produto,
          saldo,
          quantidadeMinima: minimo.quantidadeMinima,
          falta: minimo.quantidadeMinima - saldo,
        };
      })
      .filter((alerta) => alerta.saldo <= alerta.quantidadeMinima)
      .sort(
        (a, b) =>
          b.falta - a.falta ||
          a.produto.descricao.localeCompare(b.produto.descricao, 'pt-BR') ||
          a.estoque.nome.localeCompare(b.estoque.nome, 'pt-BR'),
      );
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
      // Transferências recebidas (e o estorno delas) também fazem parte do
      // histórico do estoque.
      OR: [
        { estoqueId },
        { estoqueDestinoId: estoqueId },
        { movimentacaoEstornada: { estoqueDestinoId: estoqueId } },
      ],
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
          estorno: { select: { id: true, dataHora: true } },
          movimentacaoEstornada: { select: { id: true, tipo: true } },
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
      where: { ...filtro, estoqueId, estorno: { is: null } },
      _sum: { quantidade: true },
    });
    const recebidas = await cliente.movimentacao.groupBy({
      by: ['produtoId'],
      where: {
        ...filtro,
        estoqueDestinoId: estoqueId,
        tipo: TipoMovimentacao.TRANSFERENCIA,
        estorno: { is: null },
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
    const dataHora = validarDataHora(dto.dataHora);
    return this.emTransacao(async (transacao) => {
      await this.validarEstoque(transacao, estoqueId);
      const produto = await this.validarProduto(transacao, dto.produtoId);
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
        await this.garantirSaldo(transacao, produto, estoqueId, dto.quantidade);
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
    });
  }

  // Serializable: duas operações simultâneas não podem ler o mesmo saldo e
  // deixá-lo negativo; uma delas falha por conflito de serialização e vira 409.
  private emTransacao<T>(
    operacao: (transacao: Prisma.TransactionClient) => Promise<T>,
  ): Promise<T> {
    return executarSerializavel(
      this.prisma,
      operacao,
      'O saldo foi alterado durante a operação. Tente novamente.',
    );
  }

  private async validarEstoque(
    transacao: Prisma.TransactionClient,
    estoqueId: number,
    papel = '',
  ) {
    const nome = papel ? `Estoque ${papel}` : 'Estoque';
    const estoque = await transacao.estoque.findUnique({
      where: { id: estoqueId },
      select: { ativo: true },
    });
    if (!estoque) throw new NotFoundException(`${nome} não encontrado.`);
    if (!estoque.ativo) {
      throw new BadRequestException(
        `${nome} desativado não recebe movimentações.`,
      );
    }
  }

  private async validarProduto(
    transacao: Prisma.TransactionClient,
    produtoId: number,
  ) {
    const produto = await transacao.produto.findUnique({
      where: { id: produtoId },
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
    return produto;
  }

  private async garantirSaldo(
    transacao: Prisma.TransactionClient,
    produto: { id: number; unidade: string },
    estoqueId: number,
    quantidade: number,
    onde = 'neste estoque',
  ) {
    const saldo = await this.calcularSaldo(transacao, produto.id, estoqueId);
    if (quantidade > saldo) {
      throw new ConflictException(
        `Saldo insuficiente: há ${saldo} ${produto.unidade} ${onde}.`,
      );
    }
  }
}

function saldoPatrimonialVazio() {
  const porSituacao: Record<SituacaoBem, number> = {
    DISPONIVEL: 0,
    EM_USO: 0,
    EMPRESTADO: 0,
    EM_TRANSITO: 0,
    DOADO: 0,
    AGUARDANDO_BAIXA: 0,
    BAIXADO: 0,
  };
  return { saldo: 0, porSituacao };
}

// Etiqueta "Baixo" da listagem de produtos (ESCOPO 5.6).
function situacaoDoMinimo(saldo: number, quantidadeMinima?: number) {
  return {
    quantidadeMinima: quantidadeMinima ?? null,
    estoqueBaixo: quantidadeMinima !== undefined && saldo <= quantidadeMinima,
  };
}

function validarDataHora(dataHora?: string) {
  const data = dataHora ? new Date(dataHora) : new Date();
  if (data.getTime() > Date.now()) {
    throw new BadRequestException(
      'A data da movimentação não pode ser no futuro.',
    );
  }
  return data;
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
