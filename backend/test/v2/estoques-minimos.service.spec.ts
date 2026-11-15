// Suíte v2 — EstoquesMinimosService (sem mudanças nos testes).
// Base: a suíte v1 gerada pela LLM (test/v1-llm/, sem edição). Mudanças da v2
// marcadas com "v2:". Os casos novos estão em *.estado.spec.ts e *.lacunas.spec.ts.
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { PrismaService } from '../../src/prisma/prisma.service';
import { PermissoesEstoqueService } from '../../src/modules/auth/permissoes-estoque.service';
import { UsuarioAutenticado } from '../../src/modules/auth/usuario-autenticado';
import { DefinirEstoqueMinimoDto } from '../../src/modules/estoques-minimos/dto/definir-estoque-minimo.dto';
import { EstoquesMinimosService } from '../../src/modules/estoques-minimos/estoques-minimos.service';

describe('EstoquesMinimosService (v1-llm)', () => {
  let prisma: {
    estoque: { count: jest.Mock };
    produto: { count: jest.Mock };
    estoqueMinimo: {
      findMany: jest.Mock;
      findUnique: jest.Mock;
      upsert: jest.Mock;
      deleteMany: jest.Mock;
    };
  };
  let verificar: jest.Mock;
  let service: EstoquesMinimosService;

  const gestor: UsuarioAutenticado = {
    id: 3,
    keycloakId: 'kc-gestor',
    username: 'gestor',
    nome: 'Gestor',
    email: null,
    papeis: [],
  };

  beforeEach(() => {
    prisma = {
      estoque: { count: jest.fn().mockResolvedValue(1) },
      produto: { count: jest.fn().mockResolvedValue(1) },
      estoqueMinimo: {
        findMany: jest.fn().mockResolvedValue([]),
        findUnique: jest.fn().mockResolvedValue(null),
        upsert: jest
          .fn()
          .mockImplementation(
            ({ create }: { create: Record<string, unknown> }) =>
              Promise.resolve({ id: 1, ...create }),
          ),
        deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
    };
    verificar = jest.fn().mockResolvedValue(undefined);
    service = new EstoquesMinimosService(
      prisma as unknown as PrismaService,
      { verificar } as unknown as PermissoesEstoqueService,
    );
  });

  describe('definir (RF14)', () => {
    it('define o mínimo de um produto em um estoque', async () => {
      // Técnica: partição (válida) — Requisito: MVP-10 / RF14
      const r = await service.definir(1, 5, { quantidadeMinima: 10 }, gestor);
      expect(r).toMatchObject({
        produtoId: 5,
        estoqueId: 1,
        quantidadeMinima: 10,
      });
    });

    it('o mínimo é gravado por estoque (chave produto + estoque)', async () => {
      // Técnica: critério — Requisito: ESCOPO 4 (EstoqueMinimo é por estoque, não global)
      await service.definir(2, 5, { quantidadeMinima: 3 }, gestor);
      expect(prisma.estoqueMinimo.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { produtoId_estoqueId: { produtoId: 5, estoqueId: 2 } },
        }),
      );
    });

    it('redefinir o mínimo atualiza o valor existente', async () => {
      // Técnica: partição (mínimo já existente) — Requisito: RF14
      await service.definir(1, 5, { quantidadeMinima: 20 }, gestor);
      expect(prisma.estoqueMinimo.upsert).toHaveBeenCalledWith(
        expect.objectContaining({ update: { quantidadeMinima: 20 } }),
      );
    });

    it('aceita mínimo zero', async () => {
      // Técnica: valor-limite (0, válido) — Requisito: RF14
      const r = await service.definir(1, 5, { quantidadeMinima: 0 }, gestor);
      expect(r).toMatchObject({ quantidadeMinima: 0 });
    });

    it('recusa produto inexistente', async () => {
      // Técnica: partição (inválida: produto inexistente) — Requisito: RF14
      prisma.produto.count.mockResolvedValue(0);
      await expect(
        service.definir(1, 5, { quantidadeMinima: 10 }, gestor),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('recusa estoque inexistente', async () => {
      // Técnica: partição (inválida: estoque inexistente) — Requisito: RF14
      prisma.estoque.count.mockResolvedValue(0);
      await expect(
        service.definir(1, 5, { quantidadeMinima: 10 }, gestor),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('exige GERENCIAR no estoque para definir o mínimo', async () => {
      // Técnica: partição (inválida: só CONSULTAR) — Requisito: ESCOPO 3 (gestor) / 5.1
      verificar.mockRejectedValue(new ForbiddenException());
      await expect(
        service.definir(1, 5, { quantidadeMinima: 10 }, gestor),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(verificar).toHaveBeenCalledWith(gestor, 1, 'GERENCIAR');
    });
  });

  describe('validação do mínimo (DTO)', () => {
    const erros = (quantidadeMinima: unknown) =>
      validate(plainToInstance(DefinirEstoqueMinimoDto, { quantidadeMinima }));

    it('recusa mínimo negativo (-1)', async () => {
      // Técnica: valor-limite (-1, inválido) — Requisito: RF14
      expect(await erros(-1)).not.toHaveLength(0);
    });

    it('aceita mínimo 0 e 1', async () => {
      // Técnica: valor-limite (0 e 1, válidos) — Requisito: RF14
      expect(await erros(0)).toHaveLength(0);
      expect(await erros(1)).toHaveLength(0);
    });

    it('recusa mínimo fracionário', async () => {
      // Técnica: partição (inválida: não inteiro) — Requisito: RF14
      expect(await erros(2.5)).not.toHaveLength(0);
    });

    it('recusa mínimo ausente', async () => {
      // Técnica: partição (inválida: ausente) — Requisito: RF14
      expect(await erros(undefined)).not.toHaveLength(0);
    });
  });

  describe('consulta e remoção', () => {
    it('buscar recusa mínimo não configurado', async () => {
      // Técnica: partição (inválida: sem mínimo) — Requisito: MVP-10
      await expect(service.buscar(1, 5, gestor)).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });

    it('listar exige CONSULTAR no estoque', async () => {
      // Técnica: critério — Requisito: ESCOPO 5.1
      await service.listar(1, gestor);
      expect(verificar).toHaveBeenCalledWith(gestor, 1, 'CONSULTAR');
    });

    it('remover recusa mínimo não configurado', async () => {
      // Técnica: partição (inválida: nada a remover) — Requisito: MVP-10
      prisma.estoqueMinimo.deleteMany.mockResolvedValue({ count: 0 });
      await expect(service.remover(1, 5, gestor)).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });

    it('remover apaga o mínimo configurado', async () => {
      // Técnica: partição (válida) — Requisito: MVP-10
      await expect(service.remover(1, 5, gestor)).resolves.toBeUndefined();
      expect(prisma.estoqueMinimo.deleteMany).toHaveBeenCalledWith({
        where: { estoqueId: 1, produtoId: 5 },
      });
    });
  });
});
