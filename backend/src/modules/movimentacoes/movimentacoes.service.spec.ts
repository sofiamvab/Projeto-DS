import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '../../generated/prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { PermissoesEstoqueService } from '../auth/permissoes-estoque.service';
import { UsuarioAutenticado } from '../auth/usuario-autenticado';
import { MovimentacoesService } from './movimentacoes.service';

describe('MovimentacoesService', () => {
  let prisma: {
    $transaction: jest.Mock;
    estoque: { findUnique: jest.Mock; count: jest.Mock };
    produto: { findUnique: jest.Mock; findMany: jest.Mock };
    estoqueMinimo: { findUnique: jest.Mock; findMany: jest.Mock };
    bem: { groupBy: jest.Mock };
    movimentacao: {
      groupBy: jest.Mock;
      create: jest.Mock;
      findMany: jest.Mock;
      findFirst: jest.Mock;
      count: jest.Mock;
    };
  };
  let verificar: jest.Mock;
  let estoquesVisiveis: jest.Mock;
  let service: MovimentacoesService;
  const usuario: UsuarioAutenticado = {
    id: 7,
    keycloakId: 'teste',
    username: 'teste',
    nome: 'Teste',
    email: null,
    papeis: [],
  };
  const papelA4 = {
    id: 3,
    ativo: true,
    tipoControle: 'CONSUMO',
    unidade: 'resma',
    categoria: { nome: 'Expediente' },
  };

  type Grupo = { produtoId: number; tipo?: string; quantidade: number };
  // Responde às duas consultas agrupadas do saldo: por produto e tipo no
  // estoque de origem, e por produto nas transferências recebidas.
  function simular(porTipo: Grupo[], recebidas: Grupo[] = []) {
    prisma.movimentacao.groupBy.mockImplementation(({ by }: { by: string[] }) =>
      (by.includes('tipo') ? porTipo : recebidas).map(
        ({ quantidade, ...chave }) => ({ ...chave, _sum: { quantidade } }),
      ),
    );
  }

  beforeEach(() => {
    prisma = {
      $transaction: jest.fn(),
      bem: { groupBy: jest.fn().mockResolvedValue([]) },
      estoque: {
        findUnique: jest.fn().mockResolvedValue({ ativo: true }),
        count: jest.fn().mockResolvedValue(1),
      },
      produto: {
        findUnique: jest.fn().mockResolvedValue(papelA4),
        findMany: jest.fn().mockResolvedValue([]),
      },
      estoqueMinimo: {
        findUnique: jest.fn().mockResolvedValue(null),
        findMany: jest.fn().mockResolvedValue([]),
      },
      movimentacao: {
        groupBy: jest.fn().mockResolvedValue([]),
        findMany: jest.fn().mockResolvedValue([]),
        findFirst: jest.fn().mockResolvedValue(null),
        count: jest.fn().mockResolvedValue(0),
        create: jest.fn().mockImplementation(({ data }: { data: object }) => ({
          id: 1,
          ...data,
        })),
      },
    };
    // Transação interativa recebe o próprio mock como cliente; a forma em
    // lista só aguarda as consultas.
    prisma.$transaction.mockImplementation(
      (arg: ((t: unknown) => unknown) | Promise<unknown>[]) =>
        Array.isArray(arg) ? Promise.all(arg) : arg(prisma),
    );
    verificar = jest.fn().mockResolvedValue(undefined);
    estoquesVisiveis = jest.fn().mockReturnValue({});
    service = new MovimentacoesService(
      prisma as unknown as PrismaService,
      { verificar, estoquesVisiveis } as unknown as PermissoesEstoqueService,
    );
  });

  describe('calcularSaldo', () => {
    it('soma entradas, ajustes e transferências recebidas e subtrai saídas, baixas e enviadas', async () => {
      simular(
        [
          { produtoId: 3, tipo: 'ENTRADA', quantidade: 50 },
          { produtoId: 3, tipo: 'SAIDA', quantidade: 12 },
          { produtoId: 3, tipo: 'AJUSTE_CONTAGEM', quantidade: -3 },
          { produtoId: 3, tipo: 'BAIXA', quantidade: 1 },
          { produtoId: 3, tipo: 'TRANSFERENCIA', quantidade: 4 },
        ],
        [{ produtoId: 3, quantidade: 10 }],
      );
      await expect(
        service.calcularSaldo(
          prisma as unknown as Prisma.TransactionClient,
          3,
          2,
        ),
      ).resolves.toBe(40);
      expect(prisma.movimentacao.groupBy).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { produtoId: 3, estoqueId: 2, estorno: { is: null } },
        }),
      );
      expect(prisma.movimentacao.groupBy).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            produtoId: 3,
            estoqueDestinoId: 2,
            tipo: 'TRANSFERENCIA',
            estorno: { is: null },
          },
        }),
      );
    });

    it('é zero sem movimentações', async () => {
      await expect(
        service.calcularSaldo(
          prisma as unknown as Prisma.TransactionClient,
          3,
          2,
        ),
      ).resolves.toBe(0);
    });
  });

  describe('registrarEntrada', () => {
    it('grava a entrada com o usuário que registrou, em transação serializável', async () => {
      const resultado = await service.registrarEntrada(
        2,
        { produtoId: 3, quantidade: 10, observacao: 'Compra' },
        usuario,
      );
      expect(verificar).toHaveBeenCalledWith(usuario, 2, 'GERENCIAR');
      expect(prisma.$transaction).toHaveBeenCalledWith(expect.any(Function), {
        isolationLevel: 'Serializable',
      });
      expect(resultado).toMatchObject({
        tipo: 'ENTRADA',
        produtoId: 3,
        estoqueId: 2,
        quantidade: 10,
        usuarioId: 7,
        observacao: 'Compra',
        notaFiscal: null,
        fornecedor: null,
      });
    });

    it('não consulta o saldo para entrada', async () => {
      await service.registrarEntrada(
        2,
        { produtoId: 3, quantidade: 1 },
        usuario,
      );
      expect(prisma.movimentacao.groupBy).not.toHaveBeenCalled();
    });

    it('exige nota fiscal e fornecedor na categoria Água mineral', async () => {
      prisma.produto.findUnique.mockResolvedValue({
        ...papelA4,
        unidade: 'galão 20L',
        categoria: { nome: ' Água Mineral ' },
      });
      await expect(
        service.registrarEntrada(
          2,
          { produtoId: 3, quantidade: 10, notaFiscal: '123' },
          usuario,
        ),
      ).rejects.toThrow(BadRequestException);
      await expect(
        service.registrarEntrada(
          2,
          {
            produtoId: 3,
            quantidade: 10,
            notaFiscal: '123',
            fornecedor: 'Distribuidora',
          },
          usuario,
        ),
      ).resolves.toMatchObject({
        notaFiscal: '123',
        fornecedor: 'Distribuidora',
      });
    });

    it('recusa data no futuro antes de abrir a transação', async () => {
      const amanha = new Date(Date.now() + 86_400_000).toISOString();
      await expect(
        service.registrarEntrada(
          2,
          { produtoId: 3, quantidade: 1, dataHora: amanha },
          usuario,
        ),
      ).rejects.toThrow('A data da movimentação não pode ser no futuro.');
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('aceita data passada informada', async () => {
      const resultado = await service.registrarEntrada(
        2,
        { produtoId: 3, quantidade: 1, dataHora: '2026-01-05T10:00:00-03:00' },
        usuario,
      );
      expect(resultado).toMatchObject({
        dataHora: new Date('2026-01-05T13:00:00Z'),
      });
    });
  });

  describe('registrarSaida', () => {
    it('grava a saída quando há saldo, inclusive zerando o estoque', async () => {
      simular([{ produtoId: 3, tipo: 'ENTRADA', quantidade: 5 }]);
      await expect(
        service.registrarSaida(2, { produtoId: 3, quantidade: 5 }, usuario),
      ).resolves.toMatchObject({ tipo: 'SAIDA', quantidade: 5 });
    });

    it('recusa saída maior que o saldo, sem gravar', async () => {
      simular([{ produtoId: 3, tipo: 'ENTRADA', quantidade: 5 }]);
      await expect(
        service.registrarSaida(2, { produtoId: 3, quantidade: 6 }, usuario),
      ).rejects.toThrow('Saldo insuficiente: há 5 resma neste estoque.');
      expect(prisma.movimentacao.create).not.toHaveBeenCalled();
    });

    it('não grava nota fiscal nem fornecedor na saída', async () => {
      simular([{ produtoId: 3, tipo: 'ENTRADA', quantidade: 5 }]);
      await service.registrarSaida(2, { produtoId: 3, quantidade: 1 }, usuario);
      const [{ data }] = prisma.movimentacao.create.mock.calls[0] as [
        { data: object },
      ];
      expect(data).toMatchObject({ notaFiscal: null, fornecedor: null });
    });

    it.each([
      [
        'numa consulta (P2034)',
        new Prisma.PrismaClientKnownRequestError('conflito', {
          code: 'P2034',
          clientVersion: 'teste',
        }),
      ],
      [
        'no COMMIT (erro do driver adapter)',
        Object.assign(new Error('TransactionWriteConflict'), {
          name: 'DriverAdapterError',
          cause: { kind: 'TransactionWriteConflict', originalCode: '40001' },
        }),
      ],
    ])('converte conflito de serialização %s em 409', async (_caso, erro) => {
      prisma.$transaction.mockRejectedValue(erro);
      await expect(
        service.registrarSaida(2, { produtoId: 3, quantidade: 1 }, usuario),
      ).rejects.toThrow(
        new ConflictException(
          'O saldo foi alterado durante a operação. Tente novamente.',
        ),
      );
    });

    it('não esconde outros erros do driver adapter', async () => {
      const erro = Object.assign(new Error('falhou'), {
        name: 'DriverAdapterError',
        cause: { kind: 'DatabaseNotReachable' },
      });
      prisma.$transaction.mockRejectedValue(erro);
      await expect(
        service.registrarSaida(2, { produtoId: 3, quantidade: 1 }, usuario),
      ).rejects.toBe(erro);
    });
  });

  describe('validações comuns', () => {
    it('propaga a recusa de permissão sem abrir a transação', async () => {
      verificar.mockRejectedValue(
        new ForbiddenException(
          'Você só tem permissão de consulta neste estoque.',
        ),
      );
      await expect(
        service.registrarEntrada(2, { produtoId: 3, quantidade: 1 }, usuario),
      ).rejects.toThrow(ForbiddenException);
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('responde 404 para estoque ou produto inexistente', async () => {
      prisma.estoque.findUnique.mockResolvedValueOnce(null);
      await expect(
        service.registrarEntrada(2, { produtoId: 3, quantidade: 1 }, usuario),
      ).rejects.toThrow(new NotFoundException('Estoque não encontrado.'));

      prisma.produto.findUnique.mockResolvedValueOnce(null);
      await expect(
        service.registrarEntrada(2, { produtoId: 3, quantidade: 1 }, usuario),
      ).rejects.toThrow(new NotFoundException('Produto não encontrado.'));
    });

    it.each([
      [
        'estoque desativado',
        () => prisma.estoque.findUnique.mockResolvedValue({ ativo: false }),
        'Estoque desativado não recebe movimentações.',
      ],
      [
        'produto desativado',
        () =>
          prisma.produto.findUnique.mockResolvedValue({
            ...papelA4,
            ativo: false,
          }),
        'Produto desativado não pode ser movimentado.',
      ],
      [
        'produto patrimonial',
        () =>
          prisma.produto.findUnique.mockResolvedValue({
            ...papelA4,
            tipoControle: 'PATRIMONIAL',
          }),
        'Produto patrimonial é movimentado pelos bens, não por quantidade.',
      ],
    ])('recusa %s', async (_caso, preparar, mensagem) => {
      preparar();
      await expect(
        service.registrarEntrada(2, { produtoId: 3, quantidade: 1 }, usuario),
      ).rejects.toThrow(new BadRequestException(mensagem));
      expect(prisma.movimentacao.create).not.toHaveBeenCalled();
    });
  });

  describe('listarSaldos', () => {
    it('calcula vários produtos de uma vez e inclui os que zeraram', async () => {
      simular(
        [
          { produtoId: 3, tipo: 'ENTRADA', quantidade: 10 },
          { produtoId: 3, tipo: 'SAIDA', quantidade: 4 },
          { produtoId: 5, tipo: 'ENTRADA', quantidade: 2 },
          { produtoId: 5, tipo: 'SAIDA', quantidade: 2 },
        ],
        [{ produtoId: 8, quantidade: 7 }],
      );
      prisma.produto.findMany.mockResolvedValue([
        { id: 5, descricao: 'Café' },
        { id: 8, descricao: 'Copo' },
        { id: 3, descricao: 'Papel A4' },
      ]);
      prisma.estoqueMinimo.findMany.mockResolvedValue([
        { produtoId: 5, quantidadeMinima: 1 },
        { produtoId: 3, quantidadeMinima: 6 },
      ]);
      await expect(service.listarSaldos(2, {}, usuario)).resolves.toEqual([
        {
          produto: { id: 5, descricao: 'Café' },
          saldo: 0,
          quantidadeMinima: 1,
          estoqueBaixo: true,
        },
        // Sem mínimo configurado, nunca fica "Baixo".
        {
          produto: { id: 8, descricao: 'Copo' },
          saldo: 7,
          quantidadeMinima: null,
          estoqueBaixo: false,
        },
        // Saldo igual ao mínimo já é baixo (≤).
        {
          produto: { id: 3, descricao: 'Papel A4' },
          saldo: 6,
          quantidadeMinima: 6,
          estoqueBaixo: true,
        },
      ]);
      expect(prisma.estoqueMinimo.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { estoqueId: 2, produtoId: { in: [5, 8, 3] } },
        }),
      );
      expect(verificar).toHaveBeenCalledWith(usuario, 2, 'CONSULTAR');
      expect(prisma.movimentacao.groupBy).toHaveBeenCalledTimes(2);
      expect(prisma.produto.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { id: { in: [8, 3, 5] } } }),
      );
    });

    it('filtra só produtos de consumo, por categoria e busca', async () => {
      await service.listarSaldos(
        2,
        { categoriaId: 4, busca: ' papel ' },
        usuario,
      );
      expect(prisma.movimentacao.groupBy).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            estoqueId: 2,
            estorno: { is: null },
            produto: {
              tipoControle: 'CONSUMO',
              categoriaId: 4,
              OR: [
                { descricao: { contains: 'papel', mode: 'insensitive' } },
                { codigo: { contains: 'papel', mode: 'insensitive' } },
              ],
            },
          },
        }),
      );
    });

    it('responde 404 para estoque inexistente antes de checar permissão', async () => {
      prisma.estoque.count.mockResolvedValue(0);
      await expect(service.listarSaldos(2, {}, usuario)).rejects.toThrow(
        new NotFoundException('Estoque não encontrado.'),
      );
      expect(verificar).not.toHaveBeenCalled();
    });
  });

  describe('buscarSaldo', () => {
    it('devolve zero para produto nunca movimentado no estoque', async () => {
      await expect(service.buscarSaldo(2, 3, usuario)).resolves.toEqual({
        produto: {
          id: 3,
          ativo: true,
          unidade: 'resma',
          categoria: { nome: 'Expediente' },
        },
        saldo: 0,
        quantidadeMinima: null,
        estoqueBaixo: false,
      });
    });

    it('marca estoque baixo pelo mínimo deste estoque', async () => {
      simular([{ produtoId: 3, tipo: 'ENTRADA', quantidade: 4 }]);
      prisma.estoqueMinimo.findUnique.mockResolvedValue({
        quantidadeMinima: 5,
      });
      await expect(service.buscarSaldo(2, 3, usuario)).resolves.toMatchObject({
        saldo: 4,
        quantidadeMinima: 5,
        estoqueBaixo: true,
      });
      expect(prisma.estoqueMinimo.findUnique).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { produtoId_estoqueId: { produtoId: 3, estoqueId: 2 } },
        }),
      );
    });

    it('conta bens patrimoniais por situação sem somar suas movimentações', async () => {
      prisma.produto.findUnique.mockResolvedValueOnce({
        ...papelA4,
        tipoControle: 'PATRIMONIAL',
      });
      prisma.bem.groupBy.mockResolvedValue([
        { produtoId: 3, situacao: 'DISPONIVEL', _count: { _all: 2 } },
        { produtoId: 3, situacao: 'EMPRESTADO', _count: { _all: 1 } },
      ]);
      await expect(service.buscarSaldo(2, 3, usuario)).resolves.toMatchObject({
        saldo: 3,
        porSituacao: { DISPONIVEL: 2, EMPRESTADO: 1, BAIXADO: 0 },
        quantidadeMinima: null,
        estoqueBaixo: false,
      });
      expect(prisma.movimentacao.groupBy).not.toHaveBeenCalled();
      expect(prisma.estoqueMinimo.findUnique).not.toHaveBeenCalled();
    });

    it('patrimônio sem bens tem saldo zero e todas as situações zeradas', async () => {
      prisma.produto.findUnique.mockResolvedValueOnce({
        ...papelA4,
        tipoControle: 'PATRIMONIAL',
      });
      const r = await service.buscarSaldo(2, 3, usuario);
      expect(r.saldo).toBe(0);
      expect(r).toHaveProperty('porSituacao');
      expect(
        Object.values(
          (r as { porSituacao: Record<string, number> }).porSituacao,
        ),
      ).toEqual([0, 0, 0, 0, 0, 0, 0]);
    });

    it('responde 404 para produto inexistente', async () => {
      prisma.produto.findUnique.mockResolvedValueOnce(null);
      await expect(service.buscarSaldo(2, 3, usuario)).rejects.toThrow(
        new NotFoundException('Produto não encontrado.'),
      );
    });
  });

  describe('listarMovimentacoes', () => {
    function filtroUsado() {
      const [{ where }] = prisma.movimentacao.count.mock.calls[0] as [
        { where: Prisma.MovimentacaoWhereInput },
      ];
      return where;
    }

    it('inclui transferências recebidas e pagina com padrão de 50', async () => {
      prisma.movimentacao.count.mockResolvedValue(120);
      await expect(
        service.listarMovimentacoes(2, {}, usuario),
      ).resolves.toEqual({ itens: [], total: 120, pagina: 1, limite: 50 });
      expect(verificar).toHaveBeenCalledWith(usuario, 2, 'CONSULTAR');
      expect(filtroUsado().OR).toEqual([
        { estoqueId: 2 },
        { estoqueDestinoId: 2 },
        { movimentacaoEstornada: { estoqueDestinoId: 2 } },
      ]);
      expect(prisma.movimentacao.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          skip: 0,
          take: 50,
          orderBy: [{ dataHora: 'desc' }, { id: 'desc' }],
        }),
      );
    });

    it('aplica tipo, produto e página informados', async () => {
      await service.listarMovimentacoes(
        2,
        { tipo: 'SAIDA', produtoId: 3, pagina: 3, limite: 20 },
        usuario,
      );
      expect(filtroUsado()).toMatchObject({ tipo: 'SAIDA', produtoId: 3 });
      expect(prisma.movimentacao.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ skip: 40, take: 20 }),
      );
    });

    it('trata o período como dias inteiros em Recife, com fim inclusivo', async () => {
      await service.listarMovimentacoes(
        2,
        { de: '2026-10-01', ate: '2026-10-31' },
        usuario,
      );
      expect(filtroUsado().dataHora).toEqual({
        gte: new Date('2026-10-01T03:00:00Z'),
        lt: new Date('2026-11-01T03:00:00Z'),
      });
    });

    it('aceita um único dia e recusa início depois do fim', async () => {
      await service.listarMovimentacoes(
        2,
        { de: '2026-10-21', ate: '2026-10-21' },
        usuario,
      );
      expect(filtroUsado().dataHora).toEqual({
        gte: new Date('2026-10-21T03:00:00Z'),
        lt: new Date('2026-10-22T03:00:00Z'),
      });
      await expect(
        service.listarMovimentacoes(
          2,
          { de: '2026-10-22', ate: '2026-10-21' },
          usuario,
        ),
      ).rejects.toThrow('A data inicial não pode ser depois da data final.');
    });
  });

  describe('registrarContagem', () => {
    it.each([
      ['falta', 18, -2],
      ['sobra', 23, 3],
      ['sem diferença', 20, 0],
    ])(
      'grava a contagem com %s como diferença para o saldo',
      async (_caso, contada, diferenca) => {
        simular([{ produtoId: 3, tipo: 'ENTRADA', quantidade: 20 }]);
        await expect(
          service.registrarContagem(
            2,
            { produtoId: 3, quantidadeContada: contada },
            usuario,
          ),
        ).resolves.toMatchObject({
          tipo: 'AJUSTE_CONTAGEM',
          quantidadeContada: contada,
          quantidade: diferenca,
          usuarioId: 7,
        });
      },
    );

    it('não aceita data: grava no momento do registro', async () => {
      await service.registrarContagem(
        2,
        { produtoId: 3, quantidadeContada: 0 },
        usuario,
      );
      const [{ data }] = prisma.movimentacao.create.mock.calls[0] as [
        { data: object },
      ];
      expect(data).not.toHaveProperty('dataHora');
    });

    it('exige GERENCIAR e produto de consumo', async () => {
      prisma.produto.findUnique.mockResolvedValue({
        ...papelA4,
        tipoControle: 'PATRIMONIAL',
      });
      await expect(
        service.registrarContagem(
          2,
          { produtoId: 3, quantidadeContada: 1 },
          usuario,
        ),
      ).rejects.toThrow(BadRequestException);
      expect(verificar).toHaveBeenCalledWith(usuario, 2, 'GERENCIAR');
    });
  });

  describe('registrarTransferencia', () => {
    it('grava uma única movimentação da origem para o destino', async () => {
      simular([{ produtoId: 3, tipo: 'ENTRADA', quantidade: 10 }]);
      await expect(
        service.registrarTransferencia(
          2,
          { produtoId: 3, estoqueDestinoId: 4, quantidade: 10 },
          usuario,
        ),
      ).resolves.toMatchObject({
        tipo: 'TRANSFERENCIA',
        estoqueId: 2,
        estoqueDestinoId: 4,
        quantidade: 10,
      });
      expect(prisma.movimentacao.create).toHaveBeenCalledTimes(1);
      // Permissão só na origem; o destino só precisa existir e estar ativo.
      expect(verificar).toHaveBeenCalledTimes(1);
      expect(verificar).toHaveBeenCalledWith(usuario, 2, 'GERENCIAR');
      expect(prisma.estoque.findUnique).toHaveBeenCalledWith(
        expect.objectContaining({ where: { id: 4 } }),
      );
    });

    it('recusa saldo insuficiente na origem', async () => {
      simular([{ produtoId: 3, tipo: 'ENTRADA', quantidade: 2 }]);
      await expect(
        service.registrarTransferencia(
          2,
          { produtoId: 3, estoqueDestinoId: 4, quantidade: 3 },
          usuario,
        ),
      ).rejects.toThrow('Saldo insuficiente: há 2 resma neste estoque.');
      expect(prisma.movimentacao.create).not.toHaveBeenCalled();
    });

    it('recusa destino igual à origem sem abrir a transação', async () => {
      await expect(
        service.registrarTransferencia(
          2,
          { produtoId: 3, estoqueDestinoId: 2, quantidade: 1 },
          usuario,
        ),
      ).rejects.toThrow(
        'O estoque de destino deve ser diferente do de origem.',
      );
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('identifica o destino inexistente ou desativado', async () => {
      prisma.estoque.findUnique
        .mockResolvedValueOnce({ ativo: true })
        .mockResolvedValueOnce(null);
      await expect(
        service.registrarTransferencia(
          2,
          { produtoId: 3, estoqueDestinoId: 4, quantidade: 1 },
          usuario,
        ),
      ).rejects.toThrow(
        new NotFoundException('Estoque de destino não encontrado.'),
      );
      prisma.estoque.findUnique
        .mockResolvedValueOnce({ ativo: true })
        .mockResolvedValueOnce({ ativo: false });
      await expect(
        service.registrarTransferencia(
          2,
          { produtoId: 3, estoqueDestinoId: 4, quantidade: 1 },
          usuario,
        ),
      ).rejects.toThrow(
        new BadRequestException(
          'Estoque de destino desativado não recebe movimentações.',
        ),
      );
    });
  });
  describe('estornar', () => {
    const entrada = {
      id: 10,
      tipo: 'ENTRADA',
      produtoId: 3,
      estoqueId: 2,
      estoqueDestinoId: null,
      quantidade: 5,
      estorno: null,
      produto: { id: 3, unidade: 'resma' },
    };
    const transferencia = {
      ...entrada,
      tipo: 'TRANSFERENCIA',
      estoqueDestinoId: 4,
    };
    const estornar = () =>
      service.estornar(2, 10, { motivo: 'Digitado errado' }, usuario);

    it('cria um ESTORNO apontando para a original, sem alterá-la', async () => {
      prisma.movimentacao.findFirst.mockResolvedValueOnce(entrada);
      simular([{ produtoId: 3, tipo: 'ENTRADA', quantidade: 5 }]);
      await expect(estornar()).resolves.toMatchObject({
        tipo: 'ESTORNO',
        produtoId: 3,
        estoqueId: 2,
        quantidade: 5,
        usuarioId: 7,
        observacao: 'Digitado errado',
        movimentacaoEstornadaId: 10,
      });
      expect(verificar).toHaveBeenCalledWith(usuario, 2, 'GERENCIAR');
      // A original é buscada no estoque da URL.
      expect(prisma.movimentacao.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({ where: { id: 10, estoqueId: 2 } }),
      );
      const [{ data }] = prisma.movimentacao.create.mock.calls[0] as [
        { data: object },
      ];
      // O banco não aceita destino em movimentação que não é transferência.
      expect(data).not.toHaveProperty('estoqueDestinoId');
    });

    it('responde 404 para movimentação de outro estoque ou inexistente', async () => {
      await expect(estornar()).rejects.toThrow(
        new NotFoundException('Movimentação não encontrada.'),
      );
    });

    it.each([
      [
        'AJUSTE_CONTAGEM',
        'Contagem não é estornada: registre uma nova contagem.',
      ],
      ['ESTORNO', 'Um estorno não pode ser estornado.'],
      [
        'EMPRESTIMO',
        'Movimentação de bem patrimonial não é estornada por aqui.',
      ],
    ])('recusa estornar %s', async (tipo, mensagem) => {
      prisma.movimentacao.findFirst.mockResolvedValueOnce({ ...entrada, tipo });
      await expect(estornar()).rejects.toThrow(
        new BadRequestException(mensagem),
      );
      expect(prisma.movimentacao.create).not.toHaveBeenCalled();
    });

    it('recusa estornar duas vezes', async () => {
      prisma.movimentacao.findFirst.mockResolvedValueOnce({
        ...entrada,
        estorno: { id: 11 },
      });
      await expect(estornar()).rejects.toThrow(
        new ConflictException('Esta movimentação já foi estornada.'),
      );
    });

    it('converte a violação do índice único (estornos simultâneos) em 409', async () => {
      prisma.$transaction.mockRejectedValue(
        new Prisma.PrismaClientKnownRequestError('único', {
          code: 'P2002',
          clientVersion: 'teste',
        }),
      );
      await expect(estornar()).rejects.toThrow(
        new ConflictException('Esta movimentação já foi estornada.'),
      );
    });

    it('recusa quando há contagem registrada depois, na origem ou no destino', async () => {
      prisma.movimentacao.findFirst
        .mockResolvedValueOnce(transferencia)
        .mockResolvedValueOnce({ id: 12 });
      await expect(estornar()).rejects.toThrow(ConflictException);
      expect(prisma.movimentacao.findFirst).toHaveBeenLastCalledWith(
        expect.objectContaining({
          where: {
            tipo: 'AJUSTE_CONTAGEM',
            produtoId: 3,
            estoqueId: { in: [2, 4] },
            id: { gt: 10 },
          },
        }),
      );
      expect(prisma.movimentacao.create).not.toHaveBeenCalled();
    });

    it('recusa estornar entrada que deixaria a origem negativa', async () => {
      prisma.movimentacao.findFirst.mockResolvedValueOnce(entrada);
      simular([
        { produtoId: 3, tipo: 'ENTRADA', quantidade: 5 },
        { produtoId: 3, tipo: 'SAIDA', quantidade: 4 },
      ]);
      await expect(estornar()).rejects.toThrow(
        'Saldo insuficiente: há 1 resma neste estoque.',
      );
    });

    it('confere o saldo do destino ao estornar transferência', async () => {
      prisma.movimentacao.findFirst.mockResolvedValueOnce(transferencia);
      simular([], [{ produtoId: 3, quantidade: 2 }]);
      await expect(estornar()).rejects.toThrow(
        'Saldo insuficiente: há 2 resma no estoque de destino.',
      );
      expect(prisma.movimentacao.groupBy).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ estoqueDestinoId: 4 }) as object,
        }),
      );
    });

    it('estorna saída sem conferir saldo', async () => {
      prisma.movimentacao.findFirst.mockResolvedValueOnce({
        ...entrada,
        tipo: 'SAIDA',
      });
      await expect(estornar()).resolves.toMatchObject({ tipo: 'ESTORNO' });
      expect(prisma.movimentacao.groupBy).not.toHaveBeenCalled();
    });
  });

  describe('alertas', () => {
    const minimo = (
      estoqueId: number,
      produtoId: number,
      descricao: string,
      quantidadeMinima: number,
    ) => ({
      estoqueId,
      produtoId,
      quantidadeMinima,
      estoque: { id: estoqueId, nome: `Estoque ${estoqueId}` },
      produto: { id: produtoId, descricao },
    });
    // Entradas por estoque e produto; responde só à consulta por tipo.
    function simularPorEstoque(
      entradas: Record<number, Record<number, number>>,
    ) {
      prisma.movimentacao.groupBy.mockImplementation(
        ({ by, where }: { by: string[]; where: { estoqueId?: number } }) =>
          by.includes('tipo') && where.estoqueId !== undefined
            ? Object.entries(entradas[where.estoqueId] ?? {}).map(
                ([produtoId, quantidade]) => ({
                  produtoId: Number(produtoId),
                  tipo: 'ENTRADA',
                  _sum: { quantidade },
                }),
              )
            : [],
      );
    }

    it('lista saldo ≤ mínimo, do mais crítico ao menos, incluindo nunca movimentados', async () => {
      prisma.estoqueMinimo.findMany.mockResolvedValue([
        minimo(2, 3, 'Papel A4', 10),
        minimo(2, 5, 'Café', 4),
        minimo(2, 8, 'Copo', 2),
        minimo(2, 9, 'Clips', 0),
      ]);
      simularPorEstoque({ 2: { 3: 4, 5: 4, 8: 3, 9: 0 } });
      const alertas = await service.listarAlertas(2, usuario);
      expect(
        alertas.map((a) => [a.produto.descricao, a.saldo, a.falta]),
      ).toEqual([
        ['Papel A4', 4, 6],
        // Empate em zero: ordem alfabética.
        ['Café', 4, 0],
        // Mínimo zero só alerta quando esgota (nunca teve entrada).
        ['Clips', 0, 0],
      ]);
      expect(verificar).toHaveBeenCalledWith(usuario, 2, 'CONSULTAR');
    });

    it('ignora estoques e produtos desativados e produtos patrimoniais', async () => {
      await service.listarAlertas(2, usuario);
      expect(prisma.estoqueMinimo.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            estoque: { id: 2, ativo: true },
            produto: { ativo: true, tipoControle: 'CONSUMO' },
          },
        }),
      );
    });

    it('responde 404 para estoque inexistente', async () => {
      prisma.estoque.count.mockResolvedValue(0);
      await expect(service.listarAlertas(2, usuario)).rejects.toThrow(
        NotFoundException,
      );
      expect(prisma.estoqueMinimo.findMany).not.toHaveBeenCalled();
    });

    it('junta os estoques visíveis, calculando cada saldo no seu estoque', async () => {
      const visiveis = { permissoes: { some: {} } };
      estoquesVisiveis.mockReturnValue(visiveis);
      prisma.estoqueMinimo.findMany.mockResolvedValue([
        minimo(2, 3, 'Papel A4', 5),
        minimo(4, 3, 'Papel A4', 5),
      ]);
      simularPorEstoque({ 2: { 3: 9 }, 4: { 3: 1 } });
      const alertas = await service.listarAlertasVisiveis(usuario);
      expect(alertas).toEqual([
        {
          estoque: { id: 4, nome: 'Estoque 4' },
          produto: { id: 3, descricao: 'Papel A4' },
          saldo: 1,
          quantidadeMinima: 5,
          falta: 4,
        },
      ]);
      expect(estoquesVisiveis).toHaveBeenCalledWith(usuario);
      expect(prisma.estoqueMinimo.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            estoque: { ...visiveis, ativo: true },
          }) as object,
        }),
      );
    });

    it('sem mínimos configurados não consulta saldos', async () => {
      await expect(service.listarAlertasVisiveis(usuario)).resolves.toEqual([]);
      expect(prisma.movimentacao.groupBy).not.toHaveBeenCalled();
    });
  });
});
