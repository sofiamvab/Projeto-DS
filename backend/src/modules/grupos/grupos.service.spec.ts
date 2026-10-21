import { NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { GruposService } from './grupos.service';

describe('GruposService', () => {
  let prisma: {
    grupo: { count: jest.Mock; findUnique: jest.Mock };
    usuario: { count: jest.Mock };
    estoque: { count: jest.Mock };
    grupoMembro: { upsert: jest.Mock; deleteMany: jest.Mock };
    permissaoEstoque: { upsert: jest.Mock; deleteMany: jest.Mock };
  };
  let service: GruposService;

  beforeEach(() => {
    prisma = {
      grupo: { count: jest.fn().mockResolvedValue(1), findUnique: jest.fn() },
      usuario: { count: jest.fn().mockResolvedValue(1) },
      estoque: { count: jest.fn().mockResolvedValue(1) },
      grupoMembro: { upsert: jest.fn(), deleteMany: jest.fn() },
      permissaoEstoque: { upsert: jest.fn(), deleteMany: jest.fn() },
    };
    service = new GruposService(prisma as unknown as PrismaService);
  });

  it('buscar responde 404 para grupo inexistente', async () => {
    prisma.grupo.findUnique.mockResolvedValue(null);
    await expect(service.buscar(99)).rejects.toThrow(NotFoundException);
  });

  describe('membros', () => {
    it('adiciona membro sem duplicar (upsert)', async () => {
      await service.adicionarMembro(1, 5);
      expect(prisma.grupoMembro.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { grupoId_usuarioId: { grupoId: 1, usuarioId: 5 } },
          create: { grupoId: 1, usuarioId: 5 },
        }),
      );
    });

    it('recusa usuário inexistente', async () => {
      prisma.usuario.count.mockResolvedValue(0);
      await expect(service.adicionarMembro(1, 5)).rejects.toThrow(
        'Usuário não encontrado.',
      );
      expect(prisma.grupoMembro.upsert).not.toHaveBeenCalled();
    });

    it('recusa grupo inexistente', async () => {
      prisma.grupo.count.mockResolvedValue(0);
      await expect(service.adicionarMembro(1, 5)).rejects.toThrow(
        'Grupo não encontrado.',
      );
    });

    it('remover quem não é membro responde 404', async () => {
      prisma.grupoMembro.deleteMany.mockResolvedValue({ count: 0 });
      await expect(service.removerMembro(1, 5)).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('permissões', () => {
    it('cria ou troca o nível no estoque', async () => {
      await service.definirPermissao(1, 3, 'CONSULTAR');
      expect(prisma.permissaoEstoque.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { grupoId_estoqueId: { grupoId: 1, estoqueId: 3 } },
          create: { grupoId: 1, estoqueId: 3, nivel: 'CONSULTAR' },
          update: { nivel: 'CONSULTAR' },
        }),
      );
    });

    it('recusa estoque inexistente', async () => {
      prisma.estoque.count.mockResolvedValue(0);
      await expect(service.definirPermissao(1, 3, 'GERENCIAR')).rejects.toThrow(
        'Estoque não encontrado.',
      );
    });

    it('remover permissão inexistente responde 404', async () => {
      prisma.permissaoEstoque.deleteMany.mockResolvedValue({ count: 0 });
      await expect(service.removerPermissao(1, 3)).rejects.toThrow(
        NotFoundException,
      );
    });
  });
});
