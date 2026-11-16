// Banco em memória para os testes da v2 (Sprint 3, Etapa 4).
//
// A v1 simulava o saldo devolvendo um resultado pronto do `groupBy`, então não
// conseguia verificar o efeito de uma movimentação no saldo, o isolamento por
// estoque nem o estorno. Este falso guarda as movimentações e responde às
// mesmas consultas que o MovimentacoesService faz ao Prisma. O resultado
// esperado dos testes continua vindo do ESCOPO; o falso só substitui o banco.

export type TipoControleFake = 'CONSUMO' | 'PATRIMONIAL';

export interface ProdutoFake {
  id: number;
  codigo: string | null;
  descricao: string;
  unidade: string;
  ativo: boolean;
  tipoControle: TipoControleFake;
  categoriaId: number;
  categoria: { nome: string };
}

export interface EstoqueFake {
  id: number;
  nome: string;
  ativo: boolean;
}

export interface MovimentacaoFake {
  id: number;
  tipo: string;
  produtoId: number;
  estoqueId: number;
  estoqueDestinoId: number | null;
  bemId: number | null;
  quantidade: number;
  quantidadeContada: number | null;
  movimentacaoEstornadaId: number | null;
  dataHora: Date;
  usuarioId: number;
  observacao: string | null;
  notaFiscal: string | null;
  fornecedor: string | null;
}

export interface MinimoFake {
  produtoId: number;
  estoqueId: number;
  quantidadeMinima: number;
}

export interface BemFake {
  id: number;
  produtoId: number;
  estoqueId: number;
  situacao: string;
}

type FiltroNumero = number | { in?: number[]; gt?: number } | undefined;

interface FiltroProduto {
  ativo?: boolean;
  tipoControle?: TipoControleFake;
  categoriaId?: number;
  OR?: { descricao?: { contains: string }; codigo?: { contains: string } }[];
}

interface FiltroMovimentacao {
  id?: FiltroNumero;
  produtoId?: FiltroNumero;
  estoqueId?: FiltroNumero;
  estoqueDestinoId?: number;
  tipo?: string;
  estorno?: { is: null };
  produto?: FiltroProduto;
}

interface FiltroMinimo {
  estoqueId?: FiltroNumero;
  produtoId?: FiltroNumero;
  estoque?: { ativo?: boolean };
  produto?: FiltroProduto;
}

function casaNumero(valor: number | null, filtro: FiltroNumero): boolean {
  if (filtro === undefined) return true;
  if (valor === null) return false;
  if (typeof filtro === 'number') return valor === filtro;
  if (filtro.in && !filtro.in.includes(valor)) return false;
  if (filtro.gt !== undefined && !(valor > filtro.gt)) return false;
  return true;
}

function contem(texto: string | null, trecho: string) {
  return (texto ?? '').toLowerCase().includes(trecho.toLowerCase());
}

export class BancoEmMemoria {
  produtos: ProdutoFake[] = [];
  estoques: EstoqueFake[] = [];
  movimentacoes: MovimentacaoFake[] = [];
  minimos: MinimoFake[] = [];
  bens: BemFake[] = [];
  private proximoId = 1;

  // --- preparação dos cenários --------------------------------------------
  addProduto(p: Partial<ProdutoFake> & { id: number }): ProdutoFake {
    const produto: ProdutoFake = {
      codigo: null,
      descricao: `Produto ${p.id}`,
      unidade: 'und',
      ativo: true,
      tipoControle: 'CONSUMO',
      categoriaId: 1,
      categoria: { nome: 'Expediente' },
      ...p,
    };
    this.produtos.push(produto);
    return produto;
  }

  addEstoque(e: Partial<EstoqueFake> & { id: number }): EstoqueFake {
    const estoque: EstoqueFake = { nome: `Estoque ${e.id}`, ativo: true, ...e };
    this.estoques.push(estoque);
    return estoque;
  }

  addMinimo(m: MinimoFake) {
    this.minimos.push(m);
  }

  // Grava uma movimentação direto no "banco" (dados de cenário).
  mov(m: Partial<MovimentacaoFake> & { tipo: string }): MovimentacaoFake {
    const registro: MovimentacaoFake = {
      id: this.proximoId++,
      produtoId: 0,
      estoqueId: 0,
      estoqueDestinoId: null,
      bemId: null,
      quantidade: 0,
      quantidadeContada: null,
      movimentacaoEstornadaId: null,
      dataHora: new Date('2026-11-01T12:00:00Z'),
      usuarioId: 1,
      observacao: null,
      notaFiscal: null,
      fornecedor: null,
      ...m,
    };
    this.movimentacoes.push(registro);
    return registro;
  }

  // --- API mínima do Prisma usada pelo MovimentacoesService ---------------
  $transaction = (
    arg: ((cliente: BancoEmMemoria) => Promise<unknown>) | Promise<unknown>[],
  ): Promise<unknown> =>
    Array.isArray(arg) ? Promise.all(arg) : Promise.resolve(arg(this));

  estoque = {
    findUnique: ({ where }: { where: { id: number } }) =>
      Promise.resolve(this.estoques.find((e) => e.id === where.id) ?? null),
    count: ({ where }: { where: { id: number } }) =>
      Promise.resolve(this.estoques.filter((e) => e.id === where.id).length),
  };

  produto = {
    findUnique: ({ where }: { where: { id: number } }) =>
      Promise.resolve(this.produtos.find((p) => p.id === where.id) ?? null),
    findMany: ({ where }: { where: { id: { in: number[] } } }) =>
      Promise.resolve(
        this.produtos
          .filter((p) => where.id.in.includes(p.id))
          .sort((a, b) => a.descricao.localeCompare(b.descricao, 'pt-BR')),
      ),
  };

  estoqueMinimo = {
    findUnique: ({
      where,
    }: {
      where: { produtoId_estoqueId: { produtoId: number; estoqueId: number } };
    }) => {
      const { produtoId, estoqueId } = where.produtoId_estoqueId;
      return Promise.resolve(
        this.minimos.find(
          (m) => m.produtoId === produtoId && m.estoqueId === estoqueId,
        ) ?? null,
      );
    },
    findMany: ({ where }: { where: FiltroMinimo }) =>
      Promise.resolve(
        this.minimos
          .filter((m) => casaNumero(m.estoqueId, where.estoqueId))
          .filter((m) => casaNumero(m.produtoId, where.produtoId))
          .filter(
            (m) =>
              where.estoque?.ativo === undefined ||
              this.estoques.find((e) => e.id === m.estoqueId)?.ativo ===
                where.estoque.ativo,
          )
          .filter((m) => this.casaProduto(m.produtoId, where.produto))
          .map((m) => {
            const produto = this.produtos.find((p) => p.id === m.produtoId);
            const estoque = this.estoques.find((e) => e.id === m.estoqueId);
            return {
              ...m,
              produto: produto && {
                id: produto.id,
                codigo: produto.codigo,
                descricao: produto.descricao,
                unidade: produto.unidade,
              },
              estoque: estoque && { id: estoque.id, nome: estoque.nome },
            };
          }),
      ),
  };

  bem = {
    groupBy: ({
      where,
    }: {
      where: { estoqueId: number; produtoId?: number; produto?: FiltroProduto };
    }) => {
      const grupos = new Map<
        string,
        { produtoId: number; situacao: string; _count: { _all: number } }
      >();
      for (const b of this.bens.filter(
        (b) =>
          b.estoqueId === where.estoqueId &&
          (where.produtoId === undefined || b.produtoId === where.produtoId) &&
          this.casaProduto(b.produtoId, where.produto),
      )) {
        const chave = `${b.produtoId}|${b.situacao}`;
        const grupo = grupos.get(chave) ?? {
          produtoId: b.produtoId,
          situacao: b.situacao,
          _count: { _all: 0 },
        };
        grupo._count._all++;
        grupos.set(chave, grupo);
      }
      return Promise.resolve([...grupos.values()]);
    },
  };

  movimentacao = {
    groupBy: ({ by, where }: { by: string[]; where: FiltroMovimentacao }) => {
      const grupos = new Map<
        string,
        { produtoId: number; tipo?: string; soma: number }
      >();
      for (const m of this.filtrar(where)) {
        const chave = by.includes('tipo')
          ? `${m.produtoId}|${m.tipo}`
          : `${m.produtoId}`;
        const grupo = grupos.get(chave) ?? {
          produtoId: m.produtoId,
          ...(by.includes('tipo') ? { tipo: m.tipo } : {}),
          soma: 0,
        };
        grupo.soma += m.quantidade;
        grupos.set(chave, grupo);
      }
      return Promise.resolve(
        [...grupos.values()].map(({ soma, ...chave }) => ({
          ...chave,
          _sum: { quantidade: soma },
        })),
      );
    },
    findFirst: ({ where }: { where: FiltroMovimentacao }) => {
      const m = this.filtrar(where).sort((a, b) => a.id - b.id)[0];
      if (!m) return Promise.resolve(null);
      const estorno = this.movimentacoes.find(
        (e) => e.movimentacaoEstornadaId === m.id,
      );
      const produto = this.produtos.find((p) => p.id === m.produtoId);
      return Promise.resolve({
        ...m,
        estorno: estorno ? { id: estorno.id } : null,
        produto: produto ? { id: produto.id, unidade: produto.unidade } : null,
      });
    },
    create: ({
      data,
    }: {
      data: Partial<MovimentacaoFake> & { tipo: string };
    }) => Promise.resolve(this.mov({ dataHora: new Date(), ...data })),
  };

  // --- auxiliares ----------------------------------------------------------
  private estornada(m: MovimentacaoFake) {
    return this.movimentacoes.some((e) => e.movimentacaoEstornadaId === m.id);
  }

  private casaProduto(produtoId: number, filtro?: FiltroProduto) {
    if (!filtro) return true;
    const p = this.produtos.find((x) => x.id === produtoId);
    if (!p) return false;
    if (filtro.ativo !== undefined && p.ativo !== filtro.ativo) return false;
    if (filtro.tipoControle && p.tipoControle !== filtro.tipoControle)
      return false;
    if (
      filtro.categoriaId !== undefined &&
      p.categoriaId !== filtro.categoriaId
    )
      return false;
    if (
      filtro.OR &&
      !filtro.OR.some(
        (o) =>
          (o.descricao && contem(p.descricao, o.descricao.contains)) ||
          (o.codigo && contem(p.codigo, o.codigo.contains)),
      )
    )
      return false;
    return true;
  }

  private filtrar(where: FiltroMovimentacao) {
    return this.movimentacoes.filter(
      (m) =>
        casaNumero(m.id, where.id) &&
        casaNumero(m.produtoId, where.produtoId) &&
        casaNumero(m.estoqueId, where.estoqueId) &&
        (where.estoqueDestinoId === undefined ||
          m.estoqueDestinoId === where.estoqueDestinoId) &&
        (where.tipo === undefined || m.tipo === where.tipo) &&
        (where.estorno === undefined || !this.estornada(m)) &&
        this.casaProduto(m.produtoId, where.produto),
    );
  }
}
