import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { PermissoesEstoqueService } from '../auth/permissoes-estoque.service';
import { UsuarioAutenticado } from '../auth/usuario-autenticado';
import { EstoquesMinimosService } from './estoques-minimos.service';

describe('EstoquesMinimosService', () => {
  let prisma: {
    estoque: { count: jest.Mock };
    produto: { findUnique: jest.Mock };
    estoqueMinimo: {
      findMany: jest.Mock;
      findUnique: jest.Mock;
      upsert: jest.Mock;
      deleteMany: jest.Mock;
    };
  };
  let verificar: jest.Mock;
  let service: EstoquesMinimosService;
  const usuario: UsuarioAutenticado = {
    id: 1,
    keycloakId: 'teste',
    username: 'teste',
    nome: 'Teste',
    email: null,
    papeis: [],
  };

  beforeEach(() => {
    prisma = {
      estoque: { count: jest.fn().mockResolvedValue(1) },
      produto: {
        findUnique: jest.fn().mockResolvedValue({ tipoControle: 'CONSUMO' }),
      },
      estoqueMinimo: {
        findMany: jest.fn().mockResolvedValue([]),
        findUnique: jest.fn(),
        upsert: jest.fn(),
        deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
    };
    verificar = jest.fn().mockResolvedValue(undefined);
    service = new EstoquesMinimosService(
      prisma as unknown as PrismaService,
      { verificar } as unknown as PermissoesEstoqueService,
    );
  });

  it('lista somente configurações do estoque com permissão de consulta', async () => {
    await expect(service.listar(2, usuario)).resolves.toEqual([]);
    expect(verificar).toHaveBeenCalledWith(usuario, 2, 'CONSULTAR');
    expect(prisma.estoqueMinimo.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { estoqueId: 2 } }),
    );
  });

  it('consulta a combinação exata de produto e estoque, sem assumir mínimo zero', async () => {
    prisma.estoqueMinimo.findUnique.mockResolvedValue(null);
    await expect(service.buscar(2, 3, usuario)).rejects.toThrow(
      'Estoque mínimo não configurado.',
    );
    expect(prisma.estoqueMinimo.findUnique).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { produtoId_estoqueId: { produtoId: 3, estoqueId: 2 } },
      }),
    );
  });

  it('exige GERENCIAR no estoque de destino antes de criar ou atualizar', async () => {
    verificar.mockRejectedValue(new ForbiddenException());
    await expect(
      service.definir(2, 3, { quantidadeMinima: 5 }, usuario),
    ).rejects.toThrow(ForbiddenException);
    expect(verificar).toHaveBeenCalledWith(usuario, 2, 'GERENCIAR');
    expect(prisma.produto.findUnique).not.toHaveBeenCalled();
    expect(prisma.estoqueMinimo.upsert).not.toHaveBeenCalled();
  });

  it('não consulta mínimos de um estoque sem acesso', async () => {
    verificar.mockRejectedValue(new NotFoundException());
    await expect(service.listar(2, usuario)).rejects.toThrow(NotFoundException);
    expect(prisma.estoqueMinimo.findMany).not.toHaveBeenCalled();
  });

  it('recusa estoque inexistente antes de qualquer operação de mínimo', async () => {
    prisma.estoque.count.mockResolvedValue(0);
    await expect(
      service.definir(2, 3, { quantidadeMinima: 1 }, usuario),
    ).rejects.toThrow('Estoque não encontrado.');
    expect(verificar).not.toHaveBeenCalled();
    expect(prisma.estoqueMinimo.upsert).not.toHaveBeenCalled();
  });

  it('não cria configuração para produto inexistente', async () => {
    prisma.produto.findUnique.mockResolvedValue(null);
    await expect(
      service.definir(2, 3, { quantidadeMinima: 1 }, usuario),
    ).rejects.toThrow('Produto não encontrado.');
    expect(prisma.estoqueMinimo.upsert).not.toHaveBeenCalled();
  });

  it('recusa mínimo para produto patrimonial (alerta só vale para consumo)', async () => {
    // Técnica: partição (inválida: tipo de controle) — Requisito: ESCOPO 5.6
    prisma.produto.findUnique.mockResolvedValue({
      tipoControle: 'PATRIMONIAL',
    });
    await expect(
      service.definir(2, 3, { quantidadeMinima: 1 }, usuario),
    ).rejects.toThrow('Estoque mínimo só se aplica a produto de consumo.');
    expect(prisma.estoqueMinimo.upsert).not.toHaveBeenCalled();
  });

  it('preserva zero e limita o upsert ao par produto/estoque', async () => {
    await service.definir(2, 3, { quantidadeMinima: 0 }, usuario);
    expect(prisma.estoqueMinimo.upsert).toHaveBeenCalledWith({
      where: { produtoId_estoqueId: { produtoId: 3, estoqueId: 2 } },
      create: { produtoId: 3, estoqueId: 2, quantidadeMinima: 0 },
      update: { quantidadeMinima: 0 },
    });
  });

  it('remoção também exige GERENCIAR e não apaga configuração sem autorização', async () => {
    verificar.mockRejectedValue(new ForbiddenException());
    await expect(service.remover(2, 3, usuario)).rejects.toThrow(
      ForbiddenException,
    );
    expect(verificar).toHaveBeenCalledWith(usuario, 2, 'GERENCIAR');
    expect(prisma.estoqueMinimo.deleteMany).not.toHaveBeenCalled();
  });

  it('remove somente a configuração indicada e responde 404 se ela não existe', async () => {
    await service.remover(2, 3, usuario);
    expect(prisma.estoqueMinimo.deleteMany).toHaveBeenCalledWith({
      where: { estoqueId: 2, produtoId: 3 },
    });
    prisma.estoqueMinimo.deleteMany.mockResolvedValue({ count: 0 });
    await expect(service.remover(2, 3, usuario)).rejects.toThrow(
      NotFoundException,
    );
  });
});
