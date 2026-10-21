import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { PermissoesEstoqueService } from './permissoes-estoque.service';
import { UsuarioAutenticado } from './usuario-autenticado';

describe('PermissoesEstoqueService', () => {
  let findMany: jest.Mock;
  let service: PermissoesEstoqueService;

  const usuario = (papeis: string[] = []): UsuarioAutenticado => ({
    id: 10,
    keycloakId: 'kc',
    username: 'u',
    nome: 'U',
    email: null,
    papeis,
  });
  const comPermissoes = (...niveis: string[]) =>
    findMany.mockResolvedValue(niveis.map((nivel) => ({ nivel })));

  beforeEach(() => {
    findMany = jest.fn().mockResolvedValue([]);
    service = new PermissoesEstoqueService({
      permissaoEstoque: { findMany },
    } as unknown as PrismaService);
  });

  describe('nivel', () => {
    it('admin gerencia qualquer estoque sem consultar o banco', async () => {
      await expect(service.nivel(usuario(['admin']), 1)).resolves.toBe(
        'GERENCIAR',
      );
      expect(findMany).not.toHaveBeenCalled();
    });

    it('papel gestor_consulta consulta qualquer estoque', async () => {
      await expect(
        service.nivel(usuario(['gestor_consulta']), 1),
      ).resolves.toBe('CONSULTAR');
    });

    it('gestor_consulta num grupo com GERENCIAR gerencia aquele estoque', async () => {
      comPermissoes('GERENCIAR');
      await expect(
        service.nivel(usuario(['gestor_consulta']), 1),
      ).resolves.toBe('GERENCIAR');
    });

    it('vale o maior nível entre os grupos do usuário', async () => {
      comPermissoes('CONSULTAR', 'GERENCIAR');
      await expect(service.nivel(usuario(), 1)).resolves.toBe('GERENCIAR');
    });

    it('só CONSULTAR vira consulta', async () => {
      comPermissoes('CONSULTAR');
      await expect(service.nivel(usuario(), 1)).resolves.toBe('CONSULTAR');
    });

    it('sem grupo e sem papel: sem acesso', async () => {
      await expect(service.nivel(usuario(), 1)).resolves.toBeNull();
    });

    it('busca só os grupos do usuário naquele estoque', async () => {
      await service.nivel(usuario(), 7);
      expect(findMany).toHaveBeenCalledWith({
        where: {
          estoqueId: 7,
          grupo: { membros: { some: { usuarioId: 10 } } },
        },
        select: { nivel: true },
      });
    });
  });

  describe('verificar', () => {
    it('sem acesso responde 404', async () => {
      await expect(
        service.verificar(usuario(), 1, 'CONSULTAR'),
      ).rejects.toThrow(NotFoundException);
    });

    it('consulta tentando gerenciar responde 403', async () => {
      comPermissoes('CONSULTAR');
      await expect(
        service.verificar(usuario(), 1, 'GERENCIAR'),
      ).rejects.toThrow(ForbiddenException);
    });

    it('gestor_consulta não gerencia sem grupo', async () => {
      await expect(
        service.verificar(usuario(['gestor_consulta']), 1, 'GERENCIAR'),
      ).rejects.toThrow(ForbiddenException);
    });

    it('quem gerencia também consulta', async () => {
      comPermissoes('GERENCIAR');
      await expect(
        service.verificar(usuario(), 1, 'CONSULTAR'),
      ).resolves.toBeUndefined();
    });
  });

  describe('filtros de listagem', () => {
    it('admin e gestor_consulta veem todos', () => {
      expect(service.estoquesVisiveis(usuario(['admin']))).toEqual({});
      expect(service.estoquesVisiveis(usuario(['gestor_consulta']))).toEqual(
        {},
      );
    });

    it('demais veem só os estoques dos seus grupos', () => {
      expect(service.estoquesVisiveis(usuario())).toEqual({
        permissoes: {
          some: { grupo: { membros: { some: { usuarioId: 10 } } } },
        },
      });
    });

    it('gestor_consulta não entra na lista de gerenciáveis', () => {
      expect(
        service.estoquesGerenciaveis(usuario(['gestor_consulta'])),
      ).toEqual({
        permissoes: {
          some: {
            nivel: 'GERENCIAR',
            grupo: { membros: { some: { usuarioId: 10 } } },
          },
        },
      });
    });
  });
});
