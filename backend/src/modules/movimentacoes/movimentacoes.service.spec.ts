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
    estoque: { findUnique: jest.Mock };
    produto: { findUnique: jest.Mock };
    movimentacao: {
      groupBy: jest.Mock;
      aggregate: jest.Mock;
      create: jest.Mock;
    };
  };
  let verificar: jest.Mock;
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

  beforeEach(() => {
    prisma = {
      $transaction: jest.fn(),
      estoque: { findUnique: jest.fn().mockResolvedValue({ ativo: true }) },
      produto: { findUnique: jest.fn().mockResolvedValue(papelA4) },
      movimentacao: {
        groupBy: jest.fn().mockResolvedValue([]),
        aggregate: jest.fn().mockResolvedValue({ _sum: { quantidade: null } }),
        create: jest.fn().mockImplementation(({ data }: { data: object }) => ({
          id: 1,
          ...data,
        })),
      },
    };
    // A transação recebe o próprio mock como cliente.
    prisma.$transaction.mockImplementation((fn: (t: unknown) => unknown) =>
      fn(prisma),
    );
    verificar = jest.fn().mockResolvedValue(undefined);
    service = new MovimentacoesService(
      prisma as unknown as PrismaService,
      { verificar } as unknown as PermissoesEstoqueService,
    );
  });

  describe('calcularSaldo', () => {
    it('soma entradas, ajustes e transferências recebidas e subtrai saídas, baixas e enviadas', async () => {
      prisma.movimentacao.groupBy.mockResolvedValue([
        { tipo: 'ENTRADA', _sum: { quantidade: 50 } },
        { tipo: 'SAIDA', _sum: { quantidade: 12 } },
        { tipo: 'AJUSTE_CONTAGEM', _sum: { quantidade: -3 } },
        { tipo: 'BAIXA', _sum: { quantidade: 1 } },
        { tipo: 'TRANSFERENCIA', _sum: { quantidade: 4 } },
      ]);
      prisma.movimentacao.aggregate.mockResolvedValue({
        _sum: { quantidade: 10 },
      });
      await expect(
        service.calcularSaldo(
          prisma as unknown as Prisma.TransactionClient,
          3,
          2,
        ),
      ).resolves.toBe(40);
      expect(prisma.movimentacao.groupBy).toHaveBeenCalledWith(
        expect.objectContaining({ where: { produtoId: 3, estoqueId: 2 } }),
      );
      expect(prisma.movimentacao.aggregate).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            produtoId: 3,
            estoqueDestinoId: 2,
            tipo: 'TRANSFERENCIA',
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
      prisma.movimentacao.groupBy.mockResolvedValue([
        { tipo: 'ENTRADA', _sum: { quantidade: 5 } },
      ]);
      await expect(
        service.registrarSaida(2, { produtoId: 3, quantidade: 5 }, usuario),
      ).resolves.toMatchObject({ tipo: 'SAIDA', quantidade: 5 });
    });

    it('recusa saída maior que o saldo, sem gravar', async () => {
      prisma.movimentacao.groupBy.mockResolvedValue([
        { tipo: 'ENTRADA', _sum: { quantidade: 5 } },
      ]);
      await expect(
        service.registrarSaida(2, { produtoId: 3, quantidade: 6 }, usuario),
      ).rejects.toThrow('Saldo insuficiente: há 5 resma neste estoque.');
      expect(prisma.movimentacao.create).not.toHaveBeenCalled();
    });

    it('não grava nota fiscal nem fornecedor na saída', async () => {
      prisma.movimentacao.groupBy.mockResolvedValue([
        { tipo: 'ENTRADA', _sum: { quantidade: 5 } },
      ]);
      await service.registrarSaida(2, { produtoId: 3, quantidade: 1 }, usuario);
      const [{ data }] = prisma.movimentacao.create.mock.calls[0] as [
        { data: object },
      ];
      expect(data).toMatchObject({ notaFiscal: null, fornecedor: null });
    });

    it('converte conflito de serialização em 409', async () => {
      prisma.$transaction.mockRejectedValue(
        new Prisma.PrismaClientKnownRequestError('conflito', {
          code: 'P2034',
          clientVersion: 'teste',
        }),
      );
      await expect(
        service.registrarSaida(2, { produtoId: 3, quantidade: 1 }, usuario),
      ).rejects.toThrow(
        new ConflictException(
          'O saldo foi alterado durante a operação. Tente novamente.',
        ),
      );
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
});
