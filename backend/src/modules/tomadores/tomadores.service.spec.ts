// Política de privacidade dos tomadores (LGPD, ESCOPO §11): "CPF e telefone de
// tomadores visíveis só para quem gerencia o estoque do empréstimo".
//
// A regra implementada, depois da decisão da equipe de 15/11/2026, é:
// CPF e telefone completos aparecem para o admin, para quem gerencia o estoque
// de algum empréstimo do tomador e para quem cadastrou o tomador. Para os
// demais vão mascarados. Quem pode editar é exatamente quem vê completo: sem
// esse alinhamento, a tela devolveria a máscara no formulário e gravaria
// "(**) *****-****" por cima do telefone real.
//
// O tomador continua VISÍVEL na listagem para qualquer gestor, mesmo mascarado:
// é assim que se escolhe a quem emprestar, e o CPF é único no banco.
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { PermissoesEstoqueService } from '../auth/permissoes-estoque.service';
import { PAPEL_ADMIN, UsuarioAutenticado } from '../auth/usuario-autenticado';
import { TomadoresService } from './tomadores.service';

type Dados = Record<string, unknown>;

describe('TomadoresService — privacidade de CPF e telefone', () => {
  const CPF_MASCARADO = '***.***.***-**';
  const TELEFONE_MASCARADO = '(**) *****-****';

  const usuario = (id: number, papeis: string[] = []): UsuarioAutenticado => ({
    id,
    keycloakId: `kc-${id}`,
    username: `u${id}`,
    nome: `Usuário ${id}`,
    email: null,
    papeis,
  });

  const admin = usuario(1, [PAPEL_ADMIN]);
  const joao = usuario(2); // gestor do Almoxarifado (estoque 10)
  const maria = usuario(3); // gestora do Laboratório (estoque 20)

  // Pedro: aluno com CPF e telefone, cadastrado pelo João.
  function pedro(over: Dados = {}) {
    return {
      id: 50,
      nome: 'Pedro Aluno',
      tipoVinculo: 'ALUNO',
      cpf: '11122233344',
      siape: null,
      curso: 'Ciência da Computação',
      lotacao: null,
      cargo: null,
      telefone: '81999990000',
      email: 'pedro@cin.ufpe.br',
      criadoPorId: joao.id,
      ...over,
    };
  }

  let prisma: {
    tomador: {
      findMany: jest.Mock;
      findFirst: jest.Mock;
      create: jest.Mock;
      update: jest.Mock;
      delete: jest.Mock;
    };
    estoque: { count: jest.Mock; findMany: jest.Mock };
    emprestimo: { count: jest.Mock };
  };
  let service: TomadoresService;

  // `emprestimos` = os empréstimos do tomador, por estoque.
  // `gerenciaveis` = os estoques que o usuário da vez gerencia.
  function montar(
    emprestimos: { estoqueId: number }[],
    gerenciaveis: number[],
  ) {
    prisma.tomador.findMany.mockResolvedValue([{ ...pedro(), emprestimos }]);
    prisma.estoque.findMany.mockResolvedValue(
      gerenciaveis.map((id) => ({ id })),
    );
  }

  beforeEach(() => {
    prisma = {
      tomador: {
        findMany: jest.fn().mockResolvedValue([]),
        findFirst: jest.fn(),
        create: jest
          .fn()
          .mockImplementation(({ data }: { data: Dados }) =>
            Promise.resolve({ id: 50, ...data }),
          ),
        update: jest
          .fn()
          .mockImplementation(({ data }: { data: Dados }) =>
            Promise.resolve({ ...pedro(), ...data }),
          ),
        delete: jest.fn().mockResolvedValue({}),
      },
      estoque: { count: jest.fn().mockResolvedValue(1), findMany: jest.fn() },
      emprestimo: { count: jest.fn().mockResolvedValue(0) },
    };
    const permissoes = {
      estoquesVisiveis: jest.fn().mockReturnValue({}),
      estoquesGerenciaveis: jest.fn().mockReturnValue({}),
    } as unknown as PermissoesEstoqueService;
    service = new TomadoresService(
      prisma as unknown as PrismaService,
      permissoes,
    );
  });

  describe('listar', () => {
    it('admin vê CPF e telefone completos', async () => {
      // Técnica: partição (válida: papel admin) — Requisito: ESCOPO §11
      montar([], []);
      const [t] = await service.listar(admin);
      expect(t).toMatchObject({ cpf: '11122233344', telefone: '81999990000' });
    });

    it('quem gerencia o estoque do empréstimo vê completo', async () => {
      // Técnica: partição (válida: é a regra literal do ESCOPO) — Requisito: ESCOPO §11
      montar([{ estoqueId: 10 }], [10]);
      const [t] = await service.listar(joao);
      expect(t).toMatchObject({ cpf: '11122233344', telefone: '81999990000' });
    });

    it('quem não gerencia o estoque do empréstimo vê mascarado', async () => {
      // Técnica: partição (inválida: sem relação com o empréstimo) — Requisito: ESCOPO §11
      montar([{ estoqueId: 10 }], [20]);
      const [t] = await service.listar(maria);
      expect(t).toMatchObject({
        cpf: CPF_MASCARADO,
        telefone: TELEFONE_MASCARADO,
      });
    });

    it('tomador sem empréstimo fica mascarado para quem não cadastrou', async () => {
      // Técnica: partição (inválida: nenhum vínculo com o tomador) — Requisito: ESCOPO §11
      // Era aqui o vazamento: qualquer gestor via o CPF completo de todo
      // tomador que ainda não tivesse empréstimo registrado.
      montar([], [20]);
      const [t] = await service.listar(maria);
      expect(t).toMatchObject({
        cpf: CPF_MASCARADO,
        telefone: TELEFONE_MASCARADO,
      });
    });

    it('tomador sem empréstimo fica completo para quem cadastrou', async () => {
      // Técnica: partição (válida: é o dono do cadastro) — Requisito: decisão de 15/11/2026
      montar([], [10]);
      const [t] = await service.listar(joao);
      expect(t).toMatchObject({ cpf: '11122233344', telefone: '81999990000' });
    });

    it('tomador sem empréstimo continua aparecendo na lista, mesmo mascarado', async () => {
      // Técnica: partição (válida: visibilidade ≠ dado completo) — Requisito: MVP-08
      // Esconder a linha inteira impediria a Maria de emprestar para o Pedro e,
      // como o CPF é único, recadastrá-lo daria 409.
      montar([], [20]);
      const lista = await service.listar(maria);
      expect(lista).toHaveLength(1);
      expect(lista[0]).toMatchObject({ id: 50, nome: 'Pedro Aluno' });
    });

    it('tomador sem CPF e sem telefone não ganha máscara no lugar de nulo', async () => {
      // Técnica: valor-limite (campos vazios) — Requisito: ESCOPO §4 (SERVIDOR usa SIAPE)
      prisma.tomador.findMany.mockResolvedValue([
        {
          ...pedro({
            cpf: null,
            telefone: null,
            tipoVinculo: 'SERVIDOR',
            siape: '123456',
            criadoPorId: null,
          }),
          emprestimos: [],
        },
      ]);
      prisma.estoque.findMany.mockResolvedValue([{ id: 20 }]);
      const [t] = await service.listar(maria);
      expect(t).toMatchObject({ cpf: null, telefone: null });
    });
  });

  describe('buscarPorId', () => {
    it('segue a mesma regra da listagem', async () => {
      // Técnica: partição (inválida: sem vínculo) — Requisito: ESCOPO §11
      montar([], [20]);
      const t = await service.buscarPorId(50, maria);
      expect(t).toMatchObject({ cpf: CPF_MASCARADO });
    });
  });

  describe('filtro da consulta (where enviado ao Prisma)', () => {
    // Revisão do PR #35: o `temVinculo` cobre a máscara, mas o `where` da
    // consulta é quem decide se o registro chega a sair do banco. Sem o
    // cadastrante no OR deste `where`, João deixa de ENCONTRAR o Pedro assim
    // que alguém registra o primeiro empréstimo num estoque que ele não
    // gerencia — 404 na listagem, no GET por id e na edição, mesmo sendo
    // quem cadastrou. Os testes acima não pegam essa regressão porque o
    // mock de `findMany`/`findFirst` devolve o registro sem aplicar o
    // `where` de verdade; estes testes inspecionam o `where` em si.
    it('listar: o OR inclui o cadastrante, não só os estoques visíveis', async () => {
      // Técnica: caixa-branca (inspeciona o argumento passado ao Prisma) — Requisito: ESCOPO §11
      montar([{ estoqueId: 20 }], []); // empréstimo num estoque que João não gerencia
      await service.listar(joao);
      const [{ where }] = prisma.tomador.findMany.mock.calls[0] as [
        { where: { OR?: Dados[] } },
      ];
      expect(where.OR).toContainEqual({ criadoPorId: joao.id });
    });

    it('exigirEdicao: o OR inclui o cadastrante', async () => {
      // Técnica: caixa-branca — Requisito: decisão de 15/11/2026
      prisma.tomador.findFirst.mockResolvedValue({
        ...pedro(),
        _count: { emprestimos: 0 },
      });
      await service.atualizar(50, { nome: 'Pedro Silva' }, joao);
      const [{ where }] = prisma.tomador.findFirst.mock.calls[0] as [
        { where: { OR?: Dados[] } },
      ];
      expect(where.OR).toContainEqual({ criadoPorId: joao.id });
    });

    it('admin: o filtro fica vazio (sem restrição)', async () => {
      // Técnica: partição (válida: papel admin) — Requisito: ESCOPO §3
      montar([], []);
      await service.listar(admin);
      const [{ where }] = prisma.tomador.findMany.mock.calls[0] as [
        { where: Dados },
      ];
      expect(where).toEqual({});
    });
  });

  describe('criar', () => {
    it('grava quem cadastrou', async () => {
      // Técnica: partição (válida) — Requisito: decisão de 15/11/2026
      await service.criar(
        {
          nome: 'Pedro Aluno',
          tipoVinculo: 'ALUNO',
          cpf: '11122233344',
          curso: 'CC',
          telefone: '81999990000',
          email: 'pedro@cin.ufpe.br',
        } as never,
        joao,
      );
      const [argumento] = prisma.tomador.create.mock.calls[0] as [
        { data: Dados },
      ];
      expect(argumento.data).toMatchObject({ criadoPorId: joao.id });
    });
  });

  describe('atualizar', () => {
    it('quem cadastrou pode editar o tomador sem empréstimo', async () => {
      // Técnica: partição (válida: dono do cadastro) — Requisito: decisão de 15/11/2026
      prisma.tomador.findFirst.mockResolvedValue({
        ...pedro(),
        _count: { emprestimos: 0 },
      });
      await expect(
        service.atualizar(50, { nome: 'Pedro Silva' }, joao),
      ).resolves.toBeDefined();
    });

    it('quem não cadastrou e não gerencia empréstimo não pode editar', async () => {
      // Técnica: partição (inválida: sem vínculo) — Requisito: ESCOPO §11
      // Sem esta regra, a Maria abriria o cadastro mascarado, salvaria e
      // gravaria "(**) *****-****" por cima do telefone real do Pedro.
      prisma.tomador.findFirst.mockResolvedValue({
        ...pedro(),
        _count: { emprestimos: 0 },
      });
      await expect(
        service.atualizar(50, { nome: 'Pedro Silva' }, maria),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(prisma.tomador.update).not.toHaveBeenCalled();
    });

    it('admin pode editar qualquer tomador', async () => {
      // Técnica: partição (válida: papel admin) — Requisito: ESCOPO §3
      prisma.tomador.findFirst.mockResolvedValue({
        ...pedro({ criadoPorId: null }),
        _count: { emprestimos: 0 },
      });
      await expect(
        service.atualizar(50, { nome: 'Pedro Silva' }, admin),
      ).resolves.toBeDefined();
    });

    it('tomador inexistente responde 404', async () => {
      // Técnica: partição (inválida: id que não existe) — Requisito: ESCOPO §11
      prisma.tomador.findFirst.mockResolvedValue(null);
      await expect(
        service.atualizar(999, { nome: 'X' }, joao),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });
});
