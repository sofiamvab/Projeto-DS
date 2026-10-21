import { ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma } from '../../generated/prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { ProdutosService } from './produtos.service';

describe('ProdutosService — preservação do tipo de controle', () => {
  let produto: { findUnique: jest.Mock; update: jest.Mock };
  let transacionar: jest.Mock;
  let service: ProdutosService;

  beforeEach(() => {
    produto = { findUnique: jest.fn(), update: jest.fn() };
    transacionar = jest.fn(
      (
        operacao: (transacao: { produto: typeof produto }) => Promise<unknown>,
      ) => operacao({ produto }),
    );
    service = new ProdutosService({
      $transaction: transacionar,
    } as unknown as PrismaService);
  });

  it.each([
    ['PATRIMONIAL', 'CONSUMO', 1, 0],
    ['CONSUMO', 'PATRIMONIAL', 0, 1],
  ] as const)(
    'recusa mudança de %s para %s com bens ou histórico',
    async (anterior, proximo, bens, movimentacoes) => {
      produto.findUnique.mockResolvedValue({
        tipoControle: anterior,
        _count: { bens, movimentacoes },
      });
      await expect(
        service.atualizar(1, { tipoControle: proximo }),
      ).rejects.toThrow(ConflictException);
      expect(produto.update).not.toHaveBeenCalled();
    },
  );

  it('permite corrigir o tipo de um cadastro ainda sem bens nem histórico', async () => {
    produto.findUnique.mockResolvedValue({
      tipoControle: 'CONSUMO',
      _count: { bens: 0, movimentacoes: 0 },
    });
    produto.update.mockResolvedValue({ id: 1, tipoControle: 'PATRIMONIAL' });
    await expect(
      service.atualizar(1, { tipoControle: 'PATRIMONIAL' }),
    ).resolves.toMatchObject({ tipoControle: 'PATRIMONIAL' });
  });

  it('permite desativar produto em uso sem mudar seu tipo', async () => {
    produto.findUnique.mockResolvedValue({
      tipoControle: 'PATRIMONIAL',
      _count: { bens: 1, movimentacoes: 1 },
    });
    produto.update.mockResolvedValue({ id: 1, ativo: false });
    await expect(service.atualizar(1, { ativo: false })).resolves.toMatchObject(
      {
        ativo: false,
      },
    );
  });

  it('responde 404 ao atualizar produto inexistente', async () => {
    produto.findUnique.mockResolvedValue(null);
    await expect(service.atualizar(1, { ativo: false })).rejects.toThrow(
      NotFoundException,
    );
    expect(produto.update).not.toHaveBeenCalled();
  });

  it('traduz conflito de transação sem encobrir outros erros do banco', async () => {
    transacionar.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('Conflito', {
        code: 'P2034',
        clientVersion: '7.10.1',
      }),
    );
    await expect(service.atualizar(1, {})).rejects.toThrow(ConflictException);
    const erro = new Error('Banco indisponível');
    transacionar.mockRejectedValue(erro);
    await expect(service.atualizar(1, {})).rejects.toBe(erro);
  });
});
