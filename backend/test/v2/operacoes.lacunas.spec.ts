// v2 — lacunas da v1 em OperacoesService (bens, empréstimo, devolução e
// dashboard). Mesmo padrão de mock da v1; cada teste cita o caso da matriz
// (CT-x-nn) que resolve ou, quando não há caso, o branch que cobre.
import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { Prisma } from '../../src/generated/prisma/client';
import { PrismaService } from '../../src/prisma/prisma.service';
import { PermissoesEstoqueService } from '../../src/modules/auth/permissoes-estoque.service';
import { UsuarioAutenticado } from '../../src/modules/auth/usuario-autenticado';
import { MovimentacoesService } from '../../src/modules/movimentacoes/movimentacoes.service';
import {
  AtualizarBemDto,
  CriarEmprestimoDto,
} from '../../src/modules/operacoes/operacoes.dto';
import { DashboardService } from '../../src/modules/operacoes/dashboard.service';
import {
  numeroTermo,
  OperacoesService,
} from '../../src/modules/operacoes/operacoes.service';

type Dados = Record<string, unknown>;

describe('OperacoesService — lacunas da v1 (v2)', () => {
  const AGORA = new Date('2026-11-12T12:00:00.000Z'); // 09:00 em Recife
  const gestor: UsuarioAutenticado = {
    id: 3,
    keycloakId: 'kc-gestor',
    username: 'gestor',
    nome: 'Gestor',
    email: null,
    papeis: [],
  };
  const notebook = {
    id: 20,
    ativo: true,
    tipoControle: 'PATRIMONIAL',
    descricao: 'Notebook',
  };
  const aluno = {
    id: 50,
    nome: 'Ana Aluna',
    tipoVinculo: 'ALUNO',
    cpf: '111.222.333-44',
    curso: 'Ciência da Computação',
    telefone: '(81) 99999-0000',
    email: 'ana@cin.ufpe.br',
    siape: null,
    lotacao: null,
    cargo: null,
  };

  function bem(over: Dados = {}) {
    return {
      id: 100,
      produtoId: 20,
      estoqueId: 1,
      tombamento: 'T-0001',
      numeroSerie: null as string | null,
      situacao: 'DISPONIVEL',
      setorProprietario: 'GERINFRA',
      produto: notebook,
      ...over,
    };
  }

  let prisma: {
    $transaction: jest.Mock;
    configuracao: { findUnique: jest.Mock };
    tomador: { findUnique: jest.Mock };
    estoque: { findUnique: jest.Mock; findMany: jest.Mock };
    bem: {
      update: jest.Mock;
      findMany: jest.Mock;
      findUnique: jest.Mock;
      findUniqueOrThrow: jest.Mock;
    };
    movimentacao: { create: jest.Mock; count: jest.Mock };
    emprestimo: {
      count: jest.Mock;
      aggregate: jest.Mock;
      create: jest.Mock;
      update: jest.Mock;
      findUnique: jest.Mock;
      findUniqueOrThrow: jest.Mock;
      findMany: jest.Mock;
    };
    emprestimoItem: { update: jest.Mock; count: jest.Mock };
  };
  let movimentos: { listarAlertasVisiveis: jest.Mock; listarSaldos: jest.Mock };
  let estoquesGerenciaveis: jest.Mock;
  let service: OperacoesService;
  let painel: DashboardService;

  const dadosDe = (mock: jest.Mock, chamada = 0) =>
    (mock.mock.calls[chamada] as [{ data: Dados }])[0].data;
  const tiposCriados = () =>
    (prisma.movimentacao.create.mock.calls as [{ data: Dados }][]).map(
      ([arg]) => arg.data.tipo,
    );

  beforeEach(() => {
    jest.useFakeTimers({ now: AGORA });
    prisma = {
      $transaction: jest.fn(),
      configuracao: { findUnique: jest.fn().mockResolvedValue(null) },
      tomador: { findUnique: jest.fn().mockResolvedValue(aluno) },
      estoque: {
        findUnique: jest.fn().mockResolvedValue({ id: 1, ativo: true }),
        findMany: jest.fn().mockResolvedValue([]),
      },
      bem: {
        update: jest
          .fn()
          .mockImplementation(({ data }: { data: Dados }) =>
            Promise.resolve({ ...bem(), ...data }),
          ),
        findMany: jest.fn().mockResolvedValue([bem()]),
        findUnique: jest.fn().mockResolvedValue(bem()),
        findUniqueOrThrow: jest.fn().mockResolvedValue(bem()),
      },
      movimentacao: {
        create: jest.fn().mockResolvedValue({ id: 1 }),
        count: jest.fn().mockResolvedValue(0),
      },
      emprestimo: {
        count: jest.fn().mockResolvedValue(0),
        aggregate: jest.fn().mockResolvedValue({ _max: { numero: null } }),
        create: jest
          .fn()
          .mockImplementation(({ data }: { data: Dados }) =>
            Promise.resolve({ id: 900, ...data }),
          ),
        update: jest
          .fn()
          .mockImplementation(({ data }: { data: Dados }) =>
            Promise.resolve({ id: 900, ...data }),
          ),
        findUnique: jest.fn().mockResolvedValue({ id: 900, estoqueId: 1 }),
        findUniqueOrThrow: jest.fn(),
        findMany: jest.fn().mockResolvedValue([]),
      },
      emprestimoItem: {
        update: jest.fn().mockResolvedValue({}),
        count: jest.fn().mockResolvedValue(0),
      },
    };
    prisma.$transaction.mockImplementation((fn: (t: unknown) => unknown) =>
      fn(prisma),
    );
    movimentos = {
      listarAlertasVisiveis: jest.fn().mockResolvedValue([]),
      listarSaldos: jest.fn().mockResolvedValue([]),
    };
    estoquesGerenciaveis = jest.fn().mockReturnValue({});
    const permissoes = {
      verificar: jest.fn().mockResolvedValue(undefined),
      estoquesVisiveis: jest.fn().mockReturnValue({}),
      estoquesGerenciaveis,
    } as unknown as PermissoesEstoqueService;
    // v2 (DT-08): o dashboard saiu do OperacoesService para o DashboardService.
    service = new OperacoesService(
      prisma as unknown as PrismaService,
      permissoes,
    );
    painel = new DashboardService(
      prisma as unknown as PrismaService,
      permissoes,
      service,
      movimentos as unknown as MovimentacoesService,
    );
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  // ---------------------------------------------------------------------
  // US-C — edição de bens
  // ---------------------------------------------------------------------
  describe('atualizarBem (US-C)', () => {
    it('CT-C-16: DISPONIVEL → EM_USO não gera movimentação BAIXA', async () => {
      // Técnica: partição (válida: outra situação) — Requisito: CA-C7 / ESCOPO 5.3
      await service.atualizarBem(100, { situacao: 'EM_USO' }, gestor);
      expect(tiposCriados()).not.toContain('BAIXA');
    });

    it('CT-C-15: DISPONIVEL → BAIXADO gera exatamente uma BAIXA de quantidade 1', async () => {
      // Técnica: partição (válida: BAIXADO) — Requisito: CA-C7 / ESCOPO 5.3
      await service.atualizarBem(100, { situacao: 'BAIXADO' }, gestor);
      expect(tiposCriados()).toEqual(['BAIXA']);
      expect(dadosDe(prisma.movimentacao.create)).toMatchObject({
        tipo: 'BAIXA',
        bemId: 100,
        estoqueId: 1,
        quantidade: 1,
      });
    });

    it('CT-C-18: bem com tombamento e série, edição apaga o tombamento → aceita', async () => {
      // Técnica: partição (válida: remove um, fica o outro) — Requisito: CA-C8 / ESCOPO 4
      prisma.bem.findUniqueOrThrow.mockResolvedValue(
        bem({ numeroSerie: 'SN-1' }),
      );
      const dto = plainToInstance(AtualizarBemDto, { tombamento: null });
      await service.atualizarBem(100, dto, gestor);
      expect(dadosDe(prisma.bem.update)).toMatchObject({ tombamento: null });
    });

    it('CT-C-17: bem só com tombamento, edição apaga o tombamento (null) → recusada (defeito D-01)', async () => {
      // Técnica: partição (inválida: remove o único identificador) — Requisito: CA-C8 / ESCOPO 4
      // Este teste revelou o defeito D-01: o DTO aceita `null` (@IsOptional) e
      // `dto.tombamento ?? bem.tombamento` trocava o null pelo valor antigo, de
      // modo que a checagem passava e o bem era gravado sem tombamento e sem
      // série. Falhava de propósito até a correção de 15/11/2026 (`valorFinal`).
      const dto = plainToInstance(AtualizarBemDto, { tombamento: null });
      await expect(
        service.atualizarBem(100, dto, gestor),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(prisma.bem.update).not.toHaveBeenCalled();
    });

    it('CT-C-22: bem só com número de série, edição apaga o número de série (null) → recusada', async () => {
      // Técnica: partição (inválida: remove o único identificador, pelo outro campo)
      // — Requisito: CA-C8 / ESCOPO 4. Caso simétrico do CT-C-17: a regra vale
      // para os dois identificadores, não só para o tombamento.
      prisma.bem.findUniqueOrThrow.mockResolvedValue(
        bem({ tombamento: null, numeroSerie: 'SN-1' }),
      );
      const dto = plainToInstance(AtualizarBemDto, { numeroSerie: null });
      await expect(
        service.atualizarBem(100, dto, gestor),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(prisma.bem.update).not.toHaveBeenCalled();
    });

    it('CT-C-23: bem só com tombamento, edição apaga o tombamento com "" (caminho da tela) → recusada', async () => {
      // Técnica: valor-limite (string vazia) — Requisito: CA-C8 / ESCOPO 4.
      // O formulário envia Record<string, string>: campo limpo chega como "",
      // nunca como null. É este o caminho que o usuário percorre de verdade.
      const dto = plainToInstance(AtualizarBemDto, { tombamento: '' });
      await expect(
        service.atualizarBem(100, dto, gestor),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(prisma.bem.update).not.toHaveBeenCalled();
    });

    it('CT-C-24: bem com os dois, edição apaga o número de série com "" → aceita e grava null', async () => {
      // Técnica: partição (válida: remove um, fica o outro, pelo caminho da tela)
      // — Requisito: CA-C8 / ESCOPO 4. "" e null precisam significar a mesma
      // coisa: sem isso a tela mostra sucesso e o campo continua preenchido.
      prisma.bem.findUniqueOrThrow.mockResolvedValue(
        bem({ numeroSerie: 'SN-1' }),
      );
      const dto = plainToInstance(AtualizarBemDto, { numeroSerie: '' });
      await service.atualizarBem(100, dto, gestor);
      expect(dadosDe(prisma.bem.update)).toMatchObject({ numeroSerie: null });
    });

    it('CT-C-25: edição que apaga tombamento e número de série juntos → recusada', async () => {
      // Técnica: partição (inválida: remove os dois de uma vez) — Requisito: CA-C8 / ESCOPO 4
      prisma.bem.findUniqueOrThrow.mockResolvedValue(
        bem({ numeroSerie: 'SN-1' }),
      );
      const dto = plainToInstance(AtualizarBemDto, {
        tombamento: null,
        numeroSerie: null,
      });
      await expect(
        service.atualizarBem(100, dto, gestor),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(prisma.bem.update).not.toHaveBeenCalled();
    });

    it('CT-C-26: DTO de edição recusa null nos campos sem valor nulo no banco', async () => {
      // Técnica: partição (inválida: null em coluna NOT NULL) — Requisito: ESCOPO 4 / modelo-de-dados
      // `@IsOptional()` pula a validação para null e para undefined. Nos campos
      // que o banco não aceita nulos, o null passava direto e só estourava no
      // Prisma, virando 500 em vez de 400.
      for (const campo of [
        { produtoId: null },
        { estoqueId: null },
        { situacao: null },
        { setorProprietario: null },
      ]) {
        const dto = plainToInstance(AtualizarBemDto, campo);
        expect(await validate(dto)).not.toHaveLength(0);
      }
    });

    it('CT-C-27: DTO de edição aceita a ausência desses mesmos campos', async () => {
      // Técnica: partição (válida: campo ausente) — Requisito: ESCOPO 4.
      // Par válido do CT-C-26: ausente continua significando "não mexer".
      const dto = plainToInstance(AtualizarBemDto, { observacoes: 'x' });
      expect(await validate(dto)).toHaveLength(0);
    });

    it('CT-C-19: troca de estoque gera TRANSFERENCIA de quantidade 1 da origem para o destino', async () => {
      // Técnica: partição (válida: troca de estoque) — Requisito: CA-C9 / ESCOPO 5.3
      await service.atualizarBem(100, { estoqueId: 2 }, gestor);
      expect(dadosDe(prisma.movimentacao.create)).toMatchObject({
        tipo: 'TRANSFERENCIA',
        bemId: 100,
        estoqueId: 1,
        estoqueDestinoId: 2,
        quantidade: 1,
      });
    });

    it('bem BAIXADO não muda de estoque (409)', async () => {
      // Técnica: cobertura de branch (BAIXADO + troca de estoque) — Requisito: ESCOPO 5.2 (histórico não se altera)
      prisma.bem.findUnique.mockResolvedValue(bem({ situacao: 'BAIXADO' }));
      prisma.bem.findUniqueOrThrow.mockResolvedValue(
        bem({ situacao: 'BAIXADO' }),
      );
      await expect(
        service.atualizarBem(100, { estoqueId: 2 }, gestor),
      ).rejects.toBeInstanceOf(ConflictException);
    });

    it('bem DOADO aceita editar só a observação', async () => {
      // Técnica: cobertura de branch (DOADO sem mudar situação nem estoque) — Requisito: RF04
      prisma.bem.findUniqueOrThrow.mockResolvedValue(
        bem({ situacao: 'DOADO' }),
      );
      await expect(
        service.atualizarBem(
          100,
          { observacoes: 'Termo de doação 12/2026' },
          gestor,
        ),
      ).resolves.toMatchObject({ observacoes: 'Termo de doação 12/2026' });
    });

    it('produto de um bem não pode ser trocado (400)', async () => {
      // Técnica: cobertura de branch (troca de produto) — Requisito: ESCOPO 4 (bem é unidade de um produto)
      await expect(
        service.atualizarBem(100, { produtoId: 21 }, gestor),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('bem transferido por outra operação no meio da edição → 409', async () => {
      // Técnica: cobertura de branch (concorrência) — Requisito: ESCOPO 5.2 (transação)
      prisma.bem.findUniqueOrThrow.mockResolvedValue(bem({ estoqueId: 3 }));
      await expect(
        service.atualizarBem(100, { observacoes: 'x' }, gestor),
      ).rejects.toBeInstanceOf(ConflictException);
    });

    it('bem de outro setor não pode ter o setor proprietário trocado', async () => {
      // Técnica: partição (inválida: setor ≠ GERINFRA mudando o setor) — Requisito: CA-C5 / RF15
      const terceiro = bem({ setorProprietario: 'Gerência de Sistemas' });
      prisma.bem.findUnique.mockResolvedValue(terceiro);
      prisma.bem.findUniqueOrThrow.mockResolvedValue(terceiro);
      await expect(
        service.atualizarBem(100, { setorProprietario: 'GERINFRA' }, gestor),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('conflito de serialização (P2034) vira 409', async () => {
      // Técnica: cobertura de branch (erro de transação) — Requisito: ESCOPO 5.2
      prisma.$transaction.mockRejectedValue(
        new Prisma.PrismaClientKnownRequestError('conflito', {
          code: 'P2034',
          clientVersion: 'teste',
        }),
      );
      await expect(
        service.atualizarBem(100, { observacoes: 'x' }, gestor),
      ).rejects.toBeInstanceOf(ConflictException);
    });

    it('conflito no COMMIT (DriverAdapterError) vira 409 e outro erro é repassado', async () => {
      // Técnica: cobertura de branch (erro do driver × erro qualquer) — Requisito: ESCOPO 5.2
      const conflito = new Error('write conflict');
      conflito.name = 'DriverAdapterError';
      (conflito as Error & { cause: unknown }).cause = {
        kind: 'TransactionWriteConflict',
      };
      prisma.$transaction.mockRejectedValueOnce(conflito);
      await expect(
        service.atualizarBem(100, { observacoes: 'x' }, gestor),
      ).rejects.toBeInstanceOf(ConflictException);
      prisma.$transaction.mockRejectedValueOnce(new TypeError('falha'));
      await expect(
        service.atualizarBem(100, { observacoes: 'x' }, gestor),
      ).rejects.toBeInstanceOf(TypeError);
    });
  });

  // ---------------------------------------------------------------------
  // US-D — empréstimo
  // ---------------------------------------------------------------------
  describe('criarEmprestimo (US-D)', () => {
    const dto = (
      over: Partial<CriarEmprestimoDto> = {},
    ): CriarEmprestimoDto => ({
      estoqueId: 1,
      tomadorId: 50,
      bemIds: [100],
      ...over,
    });

    it('CT-D-07: dois bens → dois itens no termo, os dois EMPRESTADO e duas movimentações com emprestimoId', async () => {
      // Técnica: partição (válida: vários bens) — Requisito: CA-D2 / ESCOPO 4 e 5.4
      prisma.bem.findMany.mockResolvedValue([
        bem({ id: 100 }),
        bem({ id: 101, tombamento: 'T-0002' }),
      ]);
      await service.criarEmprestimo(dto({ bemIds: [100, 101] }), gestor);
      expect(dadosDe(prisma.emprestimo.create).itens).toEqual({
        create: [{ bemId: 100 }, { bemId: 101 }],
      });
      expect(prisma.bem.update.mock.calls).toEqual([
        [{ where: { id: 100 }, data: { situacao: 'EMPRESTADO' } }],
        [{ where: { id: 101 }, data: { situacao: 'EMPRESTADO' } }],
      ]);
      for (const chamada of [0, 1]) {
        expect(dadosDe(prisma.movimentacao.create, chamada)).toMatchObject({
          tipo: 'EMPRESTIMO',
          bemId: 100 + chamada,
          quantidade: 1,
          emprestimoId: 900,
        });
      }
    });

    it('CT-D-10: números 99 e 100 → "099/AAAA" e "100/AAAA"', async () => {
      // Técnica: valor-limite (2 → 3 dígitos) — Requisito: CA-D3 / ESCOPO 4
      prisma.emprestimo.aggregate.mockResolvedValueOnce({
        _max: { numero: 98 },
      });
      const e99 = await service.criarEmprestimo(dto(), gestor);
      prisma.emprestimo.aggregate.mockResolvedValueOnce({
        _max: { numero: 99 },
      });
      const e100 = await service.criarEmprestimo(dto(), gestor);
      expect([e99.numeroTermo, e100.numeroTermo]).toEqual([
        '099/2026',
        '100/2026',
      ]);
      expect(numeroTermo({ numero: 100, ano: 2026 })).toBe('100/2026');
    });

    it('CT-D-08: o número é por ano (consulta o maior número do ano corrente)', async () => {
      // Técnica: partição (válida: primeiro do ano) — Requisito: CA-D3 / ESCOPO 4
      const e = await service.criarEmprestimo(dto(), gestor);
      expect(prisma.emprestimo.aggregate).toHaveBeenCalledWith(
        expect.objectContaining({ where: { ano: 2026 } }),
      );
      expect(e).toMatchObject({
        ano: 2026,
        numero: 1,
        numeroTermo: '001/2026',
      });
    });

    it('CT-D-18: prazo de hoje + 30 dias → aceito e gravado', async () => {
      // Técnica: partição (válida: futuro) — Requisito: CA-D6 (dúvida nº 6)
      await service.criarEmprestimo(
        dto({ prazoDevolucao: '2026-12-12' }),
        gestor,
      );
      const { prazoDevolucao } = dadosDe(prisma.emprestimo.create) as {
        prazoDevolucao: Date;
      };
      expect(prazoDevolucao.toISOString().slice(0, 10)).toBe('2026-12-12');
    });

    it('CT-D-19 [DTO]: prazo "2026-13-45" ou "amanhã" → inválido', async () => {
      // Técnica: partição (inválida: formato) — Requisito: CA-D6 (dúvida nº 6)
      for (const prazoDevolucao of ['2026-13-45', 'amanhã']) {
        const d = plainToInstance(CriarEmprestimoDto, {
          estoqueId: 1,
          tomadorId: 1,
          bemIds: [1],
          prazoDevolucao,
        });
        expect(await validate(d)).not.toHaveLength(0);
      }
    });

    it('CT-D-21: aluno sem curso → 400 citando o campo', async () => {
      // Técnica: partição (inválida: ALUNO sem curso) — Requisito: CA-D7 / ESCOPO 4
      prisma.tomador.findUnique.mockResolvedValue({ ...aluno, curso: '  ' });
      await expect(service.criarEmprestimo(dto(), gestor)).rejects.toThrow(
        /curso/,
      );
      await expect(
        service.criarEmprestimo(dto(), gestor),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('CT-D-24: servidor com nome, SIAPE, lotação e cargo, sem CPF → aceito', async () => {
      // Técnica: partição (válida: SERVIDOR completo) — Requisito: CA-D7 / ESCOPO 4
      prisma.tomador.findUnique.mockResolvedValue({
        id: 51,
        nome: 'Sérgio',
        tipoVinculo: 'SERVIDOR',
        siape: '1234567',
        lotacao: 'CIn',
        cargo: 'Técnico',
        cpf: null,
        curso: null,
        telefone: null,
        email: null,
      });
      await expect(
        service.criarEmprestimo(dto({ tomadorId: 51 }), gestor),
      ).resolves.toMatchObject({ numeroTermo: '001/2026' });
    });

    it('bem de produto desativado não é emprestado (409)', async () => {
      // Técnica: cobertura de branch (produto inativo) — Requisito: CA-D1 / ESCOPO 5.4
      prisma.bem.findMany.mockResolvedValue([
        bem({ produto: { ...notebook, ativo: false } }),
      ]);
      await expect(
        service.criarEmprestimo(dto(), gestor),
      ).rejects.toBeInstanceOf(ConflictException);
    });

    it('tomador que só tem empréstimos em estoques que o gestor não gerencia → 404', async () => {
      // Técnica: cobertura de branch (tomador inacessível) — Requisito: ESCOPO 5.1 (permissão por estoque)
      prisma.emprestimo.count
        .mockResolvedValueOnce(2) // tem empréstimos
        .mockResolvedValueOnce(0); // nenhum em estoque gerenciável
      await expect(
        service.criarEmprestimo(dto(), gestor),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('admin acessa qualquer tomador', async () => {
      // Técnica: cobertura de branch (papel admin) — Requisito: ESCOPO 5.1
      prisma.emprestimo.count.mockResolvedValue(2);
      await expect(
        service.criarEmprestimo(dto(), { ...gestor, papeis: ['admin'] }),
      ).resolves.toMatchObject({ numeroTermo: '001/2026' });
    });
  });

  // ---------------------------------------------------------------------
  // US-D — devolução
  // ---------------------------------------------------------------------
  describe('devolver (US-D)', () => {
    it('CT-D-27: termo DEVOLVIDO_PARCIAL, devolve o item que faltava → DEVOLVIDO', async () => {
      // Técnica: valor-limite (último item) — Requisito: CA-D8 / ESCOPO 5.4
      prisma.emprestimo.findUniqueOrThrow.mockResolvedValue({
        id: 900,
        estoqueId: 1,
        status: 'DEVOLVIDO_PARCIAL',
        itens: [
          {
            id: 1,
            bemId: 100,
            dataDevolucao: new Date('2026-11-10T12:00:00Z'),
            bem: { id: 100, produtoId: 20 },
          },
          {
            id: 2,
            bemId: 101,
            dataDevolucao: null,
            bem: { id: 101, produtoId: 20 },
          },
        ],
      });
      prisma.emprestimoItem.count.mockResolvedValue(0);
      const e = await service.devolver(
        900,
        { itemIds: [2], estadoDevolucao: 'Bom estado' },
        gestor,
      );
      expect(e).toMatchObject({ status: 'DEVOLVIDO' });
      expect(prisma.emprestimoItem.update).toHaveBeenCalledTimes(1);
      expect(prisma.bem.update).toHaveBeenCalledWith({
        where: { id: 101 },
        data: { situacao: 'DISPONIVEL' },
      });
      expect(dadosDe(prisma.movimentacao.create)).toMatchObject({
        tipo: 'DEVOLUCAO',
        bemId: 101,
        emprestimoId: 900,
      });
    });

    it('CT-D-25: termo com 2 bens, devolve 1 → DEVOLVIDO_PARCIAL e só o devolvido volta a DISPONIVEL', async () => {
      // Técnica: partição (válida: parcial) — Requisito: CA-D8 / ESCOPO 5.4
      prisma.emprestimo.findUniqueOrThrow.mockResolvedValue({
        id: 900,
        estoqueId: 1,
        itens: [
          {
            id: 1,
            bemId: 100,
            dataDevolucao: null,
            bem: { id: 100, produtoId: 20 },
          },
          {
            id: 2,
            bemId: 101,
            dataDevolucao: null,
            bem: { id: 101, produtoId: 20 },
          },
        ],
      });
      prisma.emprestimoItem.count.mockResolvedValue(1);
      const e = await service.devolver(
        900,
        { itemIds: [1], estadoDevolucao: 'Tela riscada' },
        gestor,
      );
      expect(e).toMatchObject({ status: 'DEVOLVIDO_PARCIAL' });
      expect(prisma.bem.update.mock.calls).toEqual([
        [{ where: { id: 100 }, data: { situacao: 'DISPONIVEL' } }],
      ]);
      expect(dadosDe(prisma.emprestimoItem.update)).toMatchObject({
        estadoDevolucao: 'Tela riscada',
      });
    });
  });

  // ---------------------------------------------------------------------
  // US-E — dashboard (CA-E7)
  // ---------------------------------------------------------------------
  describe('dashboard (US-E)', () => {
    const alerta = {
      estoque: { id: 1, nome: 'Almoxarifado Central' },
      produto: { id: 5, descricao: 'Papel A4' },
      saldo: 2,
      quantidadeMinima: 10,
      falta: 8,
    };

    beforeEach(() => {
      movimentos.listarAlertasVisiveis.mockResolvedValue([alerta]);
    });

    it('CT-E-15: alertasAtivos false → dashboard com lista de alertas vazia', async () => {
      // Técnica: partição (inválida: alertas desligados) — Requisito: CA-E7 / ESCOPO 7
      prisma.configuracao.findUnique.mockResolvedValue({
        id: 1,
        prazoPadraoDias: 7,
        unidadeAcautelamento: 'CIN',
        alertasAtivos: false,
      });
      const d = await painel.dashboard(gestor);
      expect(d.alertas).toEqual([]);
    });

    it('CT-E-16: alertasAtivos true → dashboard mostra o alerta', async () => {
      // Técnica: partição (válida: alertas ligados) — Requisito: CA-E7 / ESCOPO 5.6
      const d = await painel.dashboard(gestor);
      expect(d.alertas).toEqual([alerta]);
    });

    it('CT-D-30/34 no dashboard: só o empréstimo vencido aparece em atrasados', async () => {
      // Técnica: critério — Requisito: CA-D10 / RF07 (alerta de atraso)
      const base = {
        ano: 2026,
        estoqueId: 1,
        statusTermo: 'GERADO',
        arquivoTermoAssinado: null,
        tomador: aluno,
      };
      prisma.emprestimo.findMany.mockResolvedValue([
        {
          ...base,
          id: 1,
          numero: 1,
          status: 'ABERTO',
          prazoDevolucao: new Date('2026-11-11T00:00:00Z'),
        },
        { ...base, id: 2, numero: 2, status: 'ABERTO', prazoDevolucao: null },
        {
          ...base,
          id: 3,
          numero: 3,
          status: 'DEVOLVIDO',
          statusTermo: 'ASSINADO',
          prazoDevolucao: new Date('2026-11-11T00:00:00Z'),
        },
      ]);
      prisma.estoque.findMany.mockResolvedValue([
        { id: 1, nome: 'Almoxarifado Central', ativo: true },
      ]);
      prisma.bem.findMany.mockResolvedValue([
        bem({ id: 100 }),
        bem({ id: 101, situacao: 'EMPRESTADO' }),
      ]);
      const d = await painel.dashboard(gestor);
      expect(d.atrasados.map((e) => e.id)).toEqual([1]);
      expect(d.emprestimosAbertos).toBe(2);
      expect(d.termosPendentes).toHaveLength(2);
      expect(d.estoques).toEqual([
        expect.objectContaining({ id: 1, bens: 2, emprestados: 1 }),
      ]);
    });
  });

  // ---------------------------------------------------------------------
  // US-D — listagem (dados do tomador em estoque que o gestor não gerencia)
  // ---------------------------------------------------------------------
  describe('listarEmprestimos', () => {
    it('mascara CPF e telefone do tomador quando o usuário não gerencia o estoque', async () => {
      // Técnica: cobertura de branch (podeGerenciar falso) — Requisito: ESCOPO 5.1 (permissão por estoque)
      prisma.emprestimo.findMany.mockResolvedValue([
        {
          id: 1,
          ano: 2026,
          numero: 1,
          estoqueId: 9,
          status: 'ABERTO',
          statusTermo: 'GERADO',
          arquivoTermoAssinado: 'termo.pdf',
          prazoDevolucao: null,
          tomador: aluno,
        },
      ]);
      prisma.estoque.findMany.mockResolvedValue([{ id: 1 }]);
      const [e] = await service.listarEmprestimos(gestor, 9);
      expect(e).toMatchObject({
        podeGerenciar: false,
        termoAssinadoDisponivel: true,
        tomador: { cpf: '***.***.***-**', telefone: '(**) *****-****' },
      });
    });
  });
});
