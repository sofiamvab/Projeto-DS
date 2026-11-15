// Suíte v2 — OperacoesService.
// Base: a suíte v1 gerada pela LLM (test/v1-llm/, sem edição). Mudanças da v2
// marcadas com "v2:". Os casos novos estão em *.estado.spec.ts e *.lacunas.spec.ts.
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { PrismaService } from '../../src/prisma/prisma.service';
import { PermissoesEstoqueService } from '../../src/modules/auth/permissoes-estoque.service';
import { UsuarioAutenticado } from '../../src/modules/auth/usuario-autenticado';
import { MovimentacoesService } from '../../src/modules/movimentacoes/movimentacoes.service';
import {
  ConfiguracaoDto,
  CriarBemDto,
  CriarEmprestimoDto,
  DevolverDto,
} from '../../src/modules/operacoes/operacoes.dto';
import { OperacoesService } from '../../src/modules/operacoes/operacoes.service';

describe('OperacoesService (v1-llm)', () => {
  let prisma: {
    $transaction: jest.Mock;
    configuracao: { findUnique: jest.Mock; upsert: jest.Mock };
    produto: { findUnique: jest.Mock };
    estoque: { findUnique: jest.Mock; findMany: jest.Mock };
    tomador: { findUnique: jest.Mock };
    bem: {
      create: jest.Mock;
      update: jest.Mock;
      findMany: jest.Mock;
      findUnique: jest.Mock;
      findUniqueOrThrow: jest.Mock;
    };
    movimentacao: { create: jest.Mock; findMany: jest.Mock };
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
  let verificar: jest.Mock;
  let service: OperacoesService;

  // 12/11/2026 09:00 em Recife (UTC-3).
  const AGORA = new Date('2026-11-12T12:00:00.000Z');
  const HOJE = '2026-11-12';
  const ONTEM = '2026-11-11';
  const AMANHA = '2026-11-13';

  const gestor: UsuarioAutenticado = {
    id: 3,
    keycloakId: 'kc-gestor',
    username: 'gestor',
    nome: 'Gestor do Almoxarifado',
    email: 'gestor@cin.ufpe.br',
    papeis: [],
  };

  const notebook = {
    id: 20,
    ativo: true,
    tipoControle: 'PATRIMONIAL',
    descricao: 'Notebook',
  };
  const estoqueAtivo = { id: 1, nome: 'Almoxarifado Central', ativo: true };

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
  const servidor = {
    id: 51,
    nome: 'Sérgio Servidor',
    tipoVinculo: 'SERVIDOR',
    siape: '1234567',
    lotacao: 'CIn',
    cargo: 'Técnico',
    cpf: null,
    curso: null,
    telefone: null,
    email: null,
  };
  const celetista = {
    id: 52,
    nome: 'Carla Celetista',
    tipoVinculo: 'CELETISTA_TERCEIRIZADO',
    cpf: '555.666.777-88',
    lotacao: 'FADE',
    cargo: 'Analista',
    email: 'carla@fade.org.br',
    siape: null,
    curso: null,
    telefone: null,
  };

  function bem(over: Record<string, unknown> = {}) {
    return {
      id: 100,
      produtoId: 20,
      estoqueId: 1,
      tombamento: 'T-0001',
      numeroSerie: null,
      situacao: 'DISPONIVEL',
      setorProprietario: 'GERINFRA',
      produto: notebook,
      ...over,
    };
  }

  beforeEach(() => {
    jest.useFakeTimers({ now: AGORA });
    prisma = {
      $transaction: jest.fn(),
      configuracao: {
        findUnique: jest.fn().mockResolvedValue(null),
        upsert: jest.fn(),
      },
      produto: { findUnique: jest.fn().mockResolvedValue(notebook) },
      estoque: {
        findUnique: jest.fn().mockResolvedValue(estoqueAtivo),
        findMany: jest.fn().mockResolvedValue([]),
      },
      tomador: { findUnique: jest.fn().mockResolvedValue(aluno) },
      bem: {
        create: jest
          .fn()
          .mockImplementation(({ data }: { data: object }) =>
            Promise.resolve({ id: 100, ...data }),
          ),
        update: jest
          .fn()
          .mockImplementation(({ data }: { data: object }) =>
            Promise.resolve({ ...bem(), ...data }),
          ),
        findMany: jest.fn().mockResolvedValue([bem()]),
        findUnique: jest.fn().mockResolvedValue(bem()),
        findUniqueOrThrow: jest.fn().mockResolvedValue(bem()),
      },
      movimentacao: {
        create: jest.fn().mockResolvedValue({ id: 1 }),
        findMany: jest.fn().mockResolvedValue([]),
      },
      emprestimo: {
        count: jest.fn().mockResolvedValue(0),
        aggregate: jest.fn().mockResolvedValue({ _max: { numero: null } }),
        create: jest
          .fn()
          .mockImplementation(({ data }: { data: object }) =>
            Promise.resolve({ id: 900, ...data }),
          ),
        update: jest
          .fn()
          .mockImplementation(({ data }: { data: object }) =>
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
    verificar = jest.fn().mockResolvedValue(undefined);
    service = new OperacoesService(
      prisma as unknown as PrismaService,
      {
        verificar,
        estoquesVisiveis: jest.fn().mockReturnValue({}),
        estoquesGerenciaveis: jest.fn().mockReturnValue({}),
      } as unknown as PermissoesEstoqueService,
      {} as unknown as MovimentacoesService,
    );
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  // ---------------------------------------------------------------------
  // MVP-05 — Cadastro de bens
  // ---------------------------------------------------------------------
  describe('criarBem (MVP-05)', () => {
    it('recusa bem sem tombamento e sem número de série', async () => {
      // Técnica: partição (inválida: nenhum identificador) — Requisito: MVP-05 / ESCOPO 4 (tombamento OU nº de série)
      await expect(
        service.criarBem({ produtoId: 20, estoqueId: 1 }, gestor),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(prisma.bem.create).not.toHaveBeenCalled();
    });

    it('aceita bem só com tombamento', async () => {
      // Técnica: partição (válida: só tombamento) — Requisito: MVP-05 / RF01
      const b = await service.criarBem(
        { produtoId: 20, estoqueId: 1, tombamento: 'T-0001' },
        gestor,
      );
      expect(b).toMatchObject({ tombamento: 'T-0001' });
    });

    it('aceita bem só com número de série', async () => {
      // Técnica: partição (válida: só nº de série) — Requisito: MVP-05 / ESCOPO 4
      const b = await service.criarBem(
        { produtoId: 20, estoqueId: 1, numeroSerie: 'SN-XYZ' },
        gestor,
      );
      expect(b).toMatchObject({ numeroSerie: 'SN-XYZ' });
    });

    it('aceita bem com tombamento e número de série', async () => {
      // Técnica: partição (válida: ambos) — Requisito: MVP-05 / RF01
      const b = await service.criarBem(
        {
          produtoId: 20,
          estoqueId: 1,
          tombamento: 'T-0002',
          numeroSerie: 'SN-2',
        },
        gestor,
      );
      expect(b).toMatchObject({ tombamento: 'T-0002', numeroSerie: 'SN-2' });
    });

    it('trata tombamento só com espaços como ausente (DTO + serviço)', async () => {
      // Técnica: valor-limite (string em branco) — Requisito: ESCOPO 4 (tombamento OU nº de série)
      // v2: import estático no topo (o import dinâmico tinha tipo `any`).
      const dto = plainToInstance(CriarBemDto, {
        produtoId: 20,
        estoqueId: 1,
        tombamento: '   ',
      });
      await expect(service.criarBem(dto, gestor)).rejects.toBeInstanceOf(
        BadRequestException,
      );
    });

    it('usa GERINFRA como setor proprietário padrão', async () => {
      // Técnica: partição (campo opcional ausente) — Requisito: ESCOPO 4 (setorProprietario padrão "GERINFRA")
      const b = await service.criarBem(
        { produtoId: 20, estoqueId: 1, tombamento: 'T-1' },
        gestor,
      );
      expect(b).toMatchObject({ setorProprietario: 'GERINFRA' });
    });

    it.each(['DISPONIVEL', 'EM_USO'] as const)(
      'aceita cadastrar bem com situação %s',
      async (situacao) => {
        // Técnica: partição (válida: situações iniciais) — Requisito: CA-C10 (dúvida nº 5)
        const b = await service.criarBem(
          { produtoId: 20, estoqueId: 1, tombamento: 'T-1', situacao },
          gestor,
        );
        expect(b).toMatchObject({ situacao });
      },
    );

    it.each(['EMPRESTADO', 'BAIXADO'] as const)(
      'recusa cadastrar bem já com situação %s',
      async (situacao) => {
        // Técnica: partição (inválida: situação gerada por outro fluxo) — Requisito: CA-C10 (dúvida nº 5)
        await expect(
          service.criarBem(
            { produtoId: 20, estoqueId: 1, tombamento: 'T-1', situacao },
            gestor,
          ),
        ).rejects.toBeInstanceOf(BadRequestException);
      },
    );

    it('recusa produto de CONSUMO (bem só para produto patrimonial)', async () => {
      // Técnica: partição (inválida: tipoControle CONSUMO) — Requisito: ESCOPO 4 (Bem é de produto PATRIMONIAL)
      prisma.produto.findUnique.mockResolvedValue({
        ...notebook,
        tipoControle: 'CONSUMO',
      });
      await expect(
        service.criarBem(
          { produtoId: 20, estoqueId: 1, tombamento: 'T-1' },
          gestor,
        ),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('recusa estoque desativado', async () => {
      // Técnica: partição (inválida: estoque inativo) — Requisito: CA-A10 (dúvida nº 2)
      prisma.estoque.findUnique.mockResolvedValue({
        ...estoqueAtivo,
        ativo: false,
      });
      await expect(
        service.criarBem(
          { produtoId: 20, estoqueId: 1, tombamento: 'T-1' },
          gestor,
        ),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('recusa produto inexistente', async () => {
      // Técnica: partição (inválida: produto inexistente) — Requisito: MVP-05
      prisma.produto.findUnique.mockResolvedValue(null);
      await expect(
        service.criarBem(
          { produtoId: 20, estoqueId: 1, tombamento: 'T-1' },
          gestor,
        ),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('exige GERENCIAR no estoque do bem', async () => {
      // Técnica: partição (inválida: sem permissão) — Requisito: ESCOPO 3 (gestor cadastra bens no seu estoque)
      verificar.mockRejectedValue(new ForbiddenException());
      await expect(
        service.criarBem(
          { produtoId: 20, estoqueId: 1, tombamento: 'T-1' },
          gestor,
        ),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('bem da GERINFRA gera uma movimentação de ENTRADA com quantidade 1', async () => {
      // Técnica: critério — Requisito: ESCOPO 5.3 (ENTRADA cria o Bem)
      await service.criarBem(
        { produtoId: 20, estoqueId: 1, tombamento: 'T-1' },
        gestor,
      );
      expect(prisma.movimentacao.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          tipo: 'ENTRADA',
          bemId: 100,
          quantidade: 1,
        }) as unknown,
      });
    });

    it('bem de outro setor (apenas guardado) não gera entrada no estoque da GERINFRA', async () => {
      // Técnica: partição (setor ≠ GERINFRA) — Requisito: RF15 / ESCOPO 4
      const b = await service.criarBem(
        {
          produtoId: 20,
          estoqueId: 1,
          tombamento: 'T-1',
          setorProprietario: 'Gerência de Sistemas',
        },
        gestor,
      );
      expect(b).toMatchObject({ setorProprietario: 'Gerência de Sistemas' });
      expect(prisma.movimentacao.create).not.toHaveBeenCalled();
    });
  });

  // ---------------------------------------------------------------------
  // MVP-05 — Edição de bens
  // ---------------------------------------------------------------------
  describe('atualizarBem (MVP-05)', () => {
    it('recusa bem inexistente', async () => {
      // Técnica: partição (inválida: bem inexistente) — Requisito: MVP-05
      prisma.bem.findUnique.mockResolvedValue(null);
      await expect(
        service.atualizarBem(100, { observacoes: 'x' }, gestor),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('permite registrar observações técnicas', async () => {
      // Técnica: partição (válida) — Requisito: RF04
      const b = await service.atualizarBem(
        100,
        { observacoes: 'Troca de bateria em 10/2026' },
        gestor,
      );
      expect(b).toMatchObject({ observacoes: 'Troca de bateria em 10/2026' });
    });

    it('permite registrar o responsável direto', async () => {
      // Técnica: partição (válida) — Requisito: RF02
      const b = await service.atualizarBem(
        100,
        { responsavelDireto: 'Prof. Fulano' },
        gestor,
      );
      expect(b).toMatchObject({ responsavelDireto: 'Prof. Fulano' });
    });

    it.each(['EM_USO', 'EM_TRANSITO', 'DOADO', 'AGUARDANDO_BAIXA'] as const)(
      'permite classificar a situação como %s',
      async (situacao) => {
        // Técnica: partição (válida: situações do RF03) — Requisito: RF03
        const b = await service.atualizarBem(100, { situacao }, gestor);
        expect(b).toMatchObject({ situacao });
      },
    );

    it('não permite marcar como EMPRESTADO pela edição', async () => {
      // Técnica: partição (inválida) — Requisito: ESCOPO 5.3 (EMPRESTIMO gerado pelo módulo de empréstimo)
      await expect(
        service.atualizarBem(100, { situacao: 'EMPRESTADO' }, gestor),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('baixar o bem muda a situação para BAIXADO e registra movimentação BAIXA', async () => {
      // Técnica: critério — Requisito: ESCOPO 5.3 (BAIXA muda a situação para BAIXADO)
      const b = await service.atualizarBem(
        100,
        { situacao: 'BAIXADO' },
        gestor,
      );
      expect(b).toMatchObject({ situacao: 'BAIXADO' });
      expect(prisma.movimentacao.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ tipo: 'BAIXA', bemId: 100 }) as unknown,
      });
    });

    it('não permite editar bem emprestado', async () => {
      // Técnica: partição (inválida: bem EMPRESTADO) — Requisito: regra do código, fora do ESCOPO
      prisma.bem.findUnique.mockResolvedValue(bem({ situacao: 'EMPRESTADO' }));
      prisma.bem.findUniqueOrThrow.mockResolvedValue(
        bem({ situacao: 'EMPRESTADO' }),
      );
      await expect(
        service.atualizarBem(100, { observacoes: 'x' }, gestor),
      ).rejects.toBeInstanceOf(ConflictException);
    });

    it('não permite reativar bem BAIXADO', async () => {
      // Técnica: partição (inválida: bem baixado) — Requisito: regra do código, fora do ESCOPO
      prisma.bem.findUnique.mockResolvedValue(bem({ situacao: 'BAIXADO' }));
      prisma.bem.findUniqueOrThrow.mockResolvedValue(
        bem({ situacao: 'BAIXADO' }),
      );
      await expect(
        service.atualizarBem(100, { situacao: 'DISPONIVEL' }, gestor),
      ).rejects.toBeInstanceOf(ConflictException);
    });

    it('não permite remover tombamento e número de série ao mesmo tempo', async () => {
      // Técnica: partição (inválida: fica sem identificador) — Requisito: ESCOPO 4 (tombamento OU nº de série)
      await expect(
        service.atualizarBem(100, { tombamento: '', numeroSerie: '' }, gestor),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('permite trocar o tombamento mantendo o número de série', async () => {
      // Técnica: partição (válida) — Requisito: ESCOPO 4
      prisma.bem.findUniqueOrThrow.mockResolvedValue(
        bem({ tombamento: null, numeroSerie: 'SN-1' }),
      );
      const b = await service.atualizarBem(
        100,
        { tombamento: 'T-9999' },
        gestor,
      );
      expect(b).toMatchObject({ tombamento: 'T-9999' });
    });

    it('bem de outro setor não pode ser movimentado para outro estoque', async () => {
      // Técnica: partição (inválida: setor ≠ GERINFRA movendo) — Requisito: RF15
      prisma.bem.findUnique.mockResolvedValue(
        bem({ setorProprietario: 'Gerência de Sistemas' }),
      );
      prisma.bem.findUniqueOrThrow.mockResolvedValue(
        bem({ setorProprietario: 'Gerência de Sistemas' }),
      );
      await expect(
        service.atualizarBem(100, { estoqueId: 2 }, gestor),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('bem de outro setor não pode ter a situação alterada pela GERINFRA', async () => {
      // Técnica: partição (inválida: setor ≠ GERINFRA mudando situação) — Requisito: RF15
      prisma.bem.findUnique.mockResolvedValue(
        bem({ setorProprietario: 'Gerência de Sistemas' }),
      );
      prisma.bem.findUniqueOrThrow.mockResolvedValue(
        bem({ setorProprietario: 'Gerência de Sistemas' }),
      );
      await expect(
        service.atualizarBem(100, { situacao: 'EM_USO' }, gestor),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('bem de outro setor ainda aceita observações', async () => {
      // Técnica: partição (válida: setor ≠ GERINFRA sem movimentar) — Requisito: RF15 / RF04
      prisma.bem.findUnique.mockResolvedValue(
        bem({ setorProprietario: 'Gerência de Sistemas' }),
      );
      prisma.bem.findUniqueOrThrow.mockResolvedValue(
        bem({ setorProprietario: 'Gerência de Sistemas' }),
      );
      const b = await service.atualizarBem(
        100,
        { observacoes: 'Guardado na sala B-012' },
        gestor,
      );
      expect(b).toMatchObject({ observacoes: 'Guardado na sala B-012' });
    });

    it('mudar o estoque do bem gera TRANSFERENCIA', async () => {
      // Técnica: critério — Requisito: MVP-05 (localização) / ESCOPO 5.3
      await service.atualizarBem(100, { estoqueId: 2 }, gestor);
      expect(prisma.movimentacao.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          tipo: 'TRANSFERENCIA',
          estoqueId: 1,
          estoqueDestinoId: 2,
        }) as unknown,
      });
    });

    it('recusa transferir bem para estoque desativado', async () => {
      // Técnica: partição (inválida: destino inativo) — Requisito: CA-A10 (dúvida nº 2)
      prisma.estoque.findUnique.mockResolvedValue({ id: 2, ativo: false });
      await expect(
        service.atualizarBem(100, { estoqueId: 2 }, gestor),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('exige GERENCIAR também no estoque de destino', async () => {
      // Técnica: critério — Requisito: ESCOPO 5.1
      await service.atualizarBem(100, { estoqueId: 2 }, gestor);
      expect(verificar).toHaveBeenCalledWith(gestor, 1, 'GERENCIAR');
      expect(verificar).toHaveBeenCalledWith(gestor, 2, 'GERENCIAR');
    });
  });

  // ---------------------------------------------------------------------
  // MVP-08 — Empréstimo
  // ---------------------------------------------------------------------
  describe('criarEmprestimo (MVP-08)', () => {
    function dto(over: Partial<CriarEmprestimoDto> = {}): CriarEmprestimoDto {
      return { estoqueId: 1, tomadorId: 50, bemIds: [100], ...over };
    }

    it('cria empréstimo com bem disponível: bem vira EMPRESTADO e gera movimentação EMPRESTIMO', async () => {
      // Técnica: critério — Requisito: MVP-08 / ESCOPO 5.4
      await service.criarEmprestimo(dto(), gestor);
      expect(prisma.bem.update).toHaveBeenCalledWith({
        where: { id: 100 },
        data: { situacao: 'EMPRESTADO' },
      });
      expect(prisma.movimentacao.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          tipo: 'EMPRESTIMO',
          bemId: 100,
          quantidade: 1,
        }) as unknown,
      });
    });

    it('cria uma movimentação EMPRESTIMO por bem em termo com vários bens', async () => {
      // Técnica: critério — Requisito: ESCOPO 4 (um termo pode ter vários bens) / 5.4
      prisma.bem.findMany.mockResolvedValue([
        bem({ id: 100 }),
        bem({ id: 101, tombamento: 'T-0002' }),
        bem({ id: 102, tombamento: 'T-0003' }),
      ]);
      await service.criarEmprestimo(dto({ bemIds: [100, 101, 102] }), gestor);
      const tipos = prisma.movimentacao.create.mock.calls.map(
        ([arg]: [{ data: { tipo: string } }]) => arg.data.tipo,
      );
      expect(tipos).toEqual(['EMPRESTIMO', 'EMPRESTIMO', 'EMPRESTIMO']);
    });

    it('gera o primeiro número de termo do ano como 001/2026', async () => {
      // Técnica: valor-limite (primeiro termo do ano) — Requisito: ESCOPO 4 (numeroTermo sequencial por ano)
      const e = await service.criarEmprestimo(dto(), gestor);
      expect(e.numeroTermo).toBe('001/2026');
    });

    it('gera o número seguinte ao último termo do ano', async () => {
      // Técnica: partição (já há termos no ano) — Requisito: ESCOPO 4 (ex.: 012/2026)
      prisma.emprestimo.aggregate.mockResolvedValue({ _max: { numero: 11 } });
      const e = await service.criarEmprestimo(dto(), gestor);
      expect(e.numeroTermo).toBe('012/2026');
    });

    it('usa a unidade de acautelamento padrão', async () => {
      // Técnica: partição (configuração ausente) — Requisito: ESCOPO 4 (unidadeAcautelamento padrão)
      await service.criarEmprestimo(dto(), gestor);
      expect(prisma.emprestimo.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          unidadeAcautelamento: 'DIRETORIA DO CENTRO DE INFORMÁTICA - CIN',
        }) as unknown,
      });
    });

    it('recusa tomador inexistente', async () => {
      // Técnica: partição (inválida: tomador inexistente) — Requisito: MVP-08
      prisma.tomador.findUnique.mockResolvedValue(null);
      await expect(
        service.criarEmprestimo(dto(), gestor),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('recusa aluno sem CPF', async () => {
      // Técnica: partição (inválida: campo obrigatório do ALUNO) — Requisito: ESCOPO 4 (Tomador ALUNO)
      prisma.tomador.findUnique.mockResolvedValue({ ...aluno, cpf: null });
      await expect(
        service.criarEmprestimo(dto(), gestor),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('recusa servidor sem SIAPE', async () => {
      // Técnica: partição (inválida: campo obrigatório do SERVIDOR) — Requisito: ESCOPO 4 (Tomador SERVIDOR)
      prisma.tomador.findUnique.mockResolvedValue({ ...servidor, siape: '' });
      await expect(
        service.criarEmprestimo(dto({ tomadorId: 51 }), gestor),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('recusa celetista sem e-mail', async () => {
      // Técnica: partição (inválida: campo obrigatório do CELETISTA) — Requisito: ESCOPO 4 (Tomador CELETISTA)
      prisma.tomador.findUnique.mockResolvedValue({
        ...celetista,
        email: null,
      });
      await expect(
        service.criarEmprestimo(dto({ tomadorId: 52 }), gestor),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('recusa estoque desativado', async () => {
      // Técnica: partição (inválida: estoque inativo) — Requisito: CA-D11 (dúvida nº 2)
      prisma.estoque.findUnique.mockResolvedValue({
        ...estoqueAtivo,
        ativo: false,
      });
      await expect(
        service.criarEmprestimo(dto(), gestor),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('recusa bem que já está emprestado', async () => {
      // Técnica: partição (inválida: situação EMPRESTADO) — Requisito: ESCOPO 5.4 (só DISPONIVEL)
      prisma.bem.findMany.mockResolvedValue([bem({ situacao: 'EMPRESTADO' })]);
      await expect(
        service.criarEmprestimo(dto(), gestor),
      ).rejects.toBeInstanceOf(ConflictException);
    });

    it.each(['EM_USO', 'EM_TRANSITO', 'BAIXADO', 'AGUARDANDO_BAIXA', 'DOADO'])(
      'recusa bem com situação %s',
      async (situacao) => {
        // Técnica: partição (inválida: situação ≠ DISPONIVEL) — Requisito: ESCOPO 5.4
        prisma.bem.findMany.mockResolvedValue([bem({ situacao })]);
        await expect(
          service.criarEmprestimo(dto(), gestor),
        ).rejects.toBeInstanceOf(ConflictException);
      },
    );

    it('recusa bem de outro setor (apenas guardado)', async () => {
      // Técnica: partição (inválida: setor ≠ GERINFRA) — Requisito: RF15 / ESCOPO 5.4
      prisma.bem.findMany.mockResolvedValue([
        bem({ setorProprietario: 'Gerência de Sistemas' }),
      ]);
      await expect(
        service.criarEmprestimo(dto(), gestor),
      ).rejects.toBeInstanceOf(ConflictException);
    });

    it('recusa bem que não está no estoque do empréstimo', async () => {
      // Técnica: partição (inválida: bem de outro estoque) — Requisito: MVP-08
      prisma.bem.findMany.mockResolvedValue([]);
      await expect(
        service.criarEmprestimo(dto(), gestor),
      ).rejects.toBeInstanceOf(ConflictException);
    });

    it('recusa quando um dos vários bens não está disponível', async () => {
      // Técnica: partição (inválida: lista mista) — Requisito: ESCOPO 5.4
      prisma.bem.findMany.mockResolvedValue([
        bem({ id: 100 }),
        bem({ id: 101, situacao: 'EMPRESTADO' }),
      ]);
      await expect(
        service.criarEmprestimo(dto({ bemIds: [100, 101] }), gestor),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(prisma.emprestimo.create).not.toHaveBeenCalled();
    });

    it('exige GERENCIAR no estoque', async () => {
      // Técnica: partição (inválida: sem permissão) — Requisito: ESCOPO 3/5.1
      verificar.mockRejectedValue(new ForbiddenException());
      await expect(
        service.criarEmprestimo(dto(), gestor),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });

    // --- prazo de devolução -------------------------------------------
    it('prazo indefinido (null) é permitido para SERVIDOR', async () => {
      // Técnica: partição (válida: null + SERVIDOR) — Requisito: ESCOPO 4 (prazo nulo só para SERVIDOR)
      prisma.tomador.findUnique.mockResolvedValue(servidor);
      await service.criarEmprestimo(
        dto({ tomadorId: 51, prazoDevolucao: null }),
        gestor,
      );
      expect(prisma.emprestimo.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ prazoDevolucao: null }) as unknown,
      });
    });

    it('prazo indefinido (null) é recusado para ALUNO', async () => {
      // Técnica: partição (inválida: null + ALUNO) — Requisito: ESCOPO 4
      await expect(
        service.criarEmprestimo(dto({ prazoDevolucao: null }), gestor),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('prazo indefinido (null) é recusado para CELETISTA/TERCEIRIZADO', async () => {
      // Técnica: partição (inválida: null + CELETISTA) — Requisito: ESCOPO 4
      prisma.tomador.findUnique.mockResolvedValue(celetista);
      await expect(
        service.criarEmprestimo(
          dto({ tomadorId: 52, prazoDevolucao: null }),
          gestor,
        ),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('sem prazo informado, usa o padrão de 7 dias', async () => {
      // Técnica: partição (campo ausente) — Requisito: ESCOPO 5.4 (prazo padrão 7 dias)
      await service.criarEmprestimo(dto(), gestor);
      const { data } = (
        prisma.emprestimo.create.mock.calls as [unknown][]
      )[0][0] as {
        data: { prazoDevolucao: Date };
      };
      expect(data.prazoDevolucao.toISOString().slice(0, 10)).toBe('2026-11-19');
    });

    it('sem prazo informado, usa o prazo padrão configurado', async () => {
      // Técnica: partição (configuração definida) — Requisito: ESCOPO 5.4 (prazo configurável)
      prisma.configuracao.findUnique.mockResolvedValue({
        id: 1,
        prazoPadraoDias: 15,
        unidadeAcautelamento: 'DIRETORIA DO CENTRO DE INFORMÁTICA - CIN',
        alertasAtivos: true,
      });
      await service.criarEmprestimo(dto(), gestor);
      const { data } = (
        prisma.emprestimo.create.mock.calls as [unknown][]
      )[0][0] as {
        data: { prazoDevolucao: Date };
      };
      expect(data.prazoDevolucao.toISOString().slice(0, 10)).toBe('2026-11-27');
    });

    it('recusa prazo de ontem', async () => {
      // Técnica: valor-limite (ontem, inválido) — Requisito: CA-D6 (dúvida nº 6)
      await expect(
        service.criarEmprestimo(dto({ prazoDevolucao: ONTEM }), gestor),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('aceita prazo igual a hoje', async () => {
      // Técnica: valor-limite (hoje, válido) — Requisito: CA-D6 (dúvida nº 6)
      await service.criarEmprestimo(dto({ prazoDevolucao: HOJE }), gestor);
      const { data } = (
        prisma.emprestimo.create.mock.calls as [unknown][]
      )[0][0] as {
        data: { prazoDevolucao: Date };
      };
      expect(data.prazoDevolucao.toISOString().slice(0, 10)).toBe(HOJE);
    });

    it('aceita prazo de amanhã', async () => {
      // Técnica: valor-limite (amanhã, válido) — Requisito: CA-D6 (dúvida nº 6)
      // v2: a v1 só conferia `toBeDefined()`; agora confere o prazo gravado.
      await service.criarEmprestimo(dto({ prazoDevolucao: AMANHA }), gestor);
      const { data } = (
        prisma.emprestimo.create.mock.calls as [unknown][]
      )[0][0] as {
        data: { prazoDevolucao: Date };
      };
      expect(data.prazoDevolucao.toISOString().slice(0, 10)).toBe(AMANHA);
    });

    it('recusa prazo em formato diferente de aaaa-mm-dd', async () => {
      // Técnica: partição (inválida: formato) — Requisito: CA-D6 (dúvida nº 6)
      await expect(
        service.criarEmprestimo(dto({ prazoDevolucao: '19/11/2026' }), gestor),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('usa o dia de Recife para decidir o que é "hoje" (23h30 em Recife ainda é o mesmo dia)', async () => {
      // Técnica: valor-limite (virada do dia em UTC × Recife) — Requisito: ESCOPO 7 (fuso America/Recife)
      jest.setSystemTime(new Date('2026-11-13T02:30:00.000Z')); // 12/11 23:30 em Recife
      // v2: a v1 só conferia `toBeDefined()`; agora confere também o prazo
      // padrão, que parte do dia de Recife (12/11 + 7 = 19/11), não de UTC (13/11).
      await service.criarEmprestimo(dto({ prazoDevolucao: HOJE }), gestor);
      await service.criarEmprestimo(dto(), gestor);
      const { data } = (
        prisma.emprestimo.create.mock.calls as [unknown][]
      )[1][0] as {
        data: { prazoDevolucao: Date };
      };
      expect(data.prazoDevolucao.toISOString().slice(0, 10)).toBe('2026-11-19');
    });
  });

  // ---------------------------------------------------------------------
  // MVP-08 — Devolução
  // ---------------------------------------------------------------------
  describe('devolver (MVP-08)', () => {
    function emprestimoCom(
      itens: { id: number; bemId: number; dataDevolucao: Date | null }[],
    ) {
      prisma.emprestimo.findUniqueOrThrow.mockResolvedValue({
        id: 900,
        estoqueId: 1,
        itens: itens.map((i) => ({
          ...i,
          bem: { id: i.bemId, produtoId: 20 },
        })),
      });
    }
    const devolucao = (itemIds: number[]): DevolverDto => ({
      itemIds,
      estadoDevolucao: 'Bom estado',
    });

    it('devolução total muda o status para DEVOLVIDO', async () => {
      // Técnica: partição (todos os itens) — Requisito: ESCOPO 5.4
      emprestimoCom([{ id: 1, bemId: 100, dataDevolucao: null }]);
      prisma.emprestimoItem.count.mockResolvedValue(0);
      const e = await service.devolver(900, devolucao([1]), gestor);
      expect(e).toMatchObject({ status: 'DEVOLVIDO' });
    });

    it('devolução parcial muda o status para DEVOLVIDO_PARCIAL', async () => {
      // Técnica: partição (parte dos itens) — Requisito: ESCOPO 5.4 (devolução parcial item a item)
      emprestimoCom([
        { id: 1, bemId: 100, dataDevolucao: null },
        { id: 2, bemId: 101, dataDevolucao: null },
      ]);
      prisma.emprestimoItem.count.mockResolvedValue(1);
      const e = await service.devolver(900, devolucao([1]), gestor);
      expect(e).toMatchObject({ status: 'DEVOLVIDO_PARCIAL' });
    });

    it('ao devolver, o bem volta a DISPONIVEL e gera movimentação DEVOLUCAO', async () => {
      // Técnica: critério — Requisito: ESCOPO 5.4
      emprestimoCom([{ id: 1, bemId: 100, dataDevolucao: null }]);
      await service.devolver(900, devolucao([1]), gestor);
      expect(prisma.bem.update).toHaveBeenCalledWith({
        where: { id: 100 },
        data: { situacao: 'DISPONIVEL' },
      });
      expect(prisma.movimentacao.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          tipo: 'DEVOLUCAO',
          bemId: 100,
        }) as unknown,
      });
    });

    it('registra o estado do bem na devolução', async () => {
      // Técnica: critério — Requisito: ESCOPO 5.4 (registro do estado do bem)
      emprestimoCom([{ id: 1, bemId: 100, dataDevolucao: null }]);
      await service.devolver(
        900,
        { itemIds: [1], estadoDevolucao: '  Tela riscada  ' },
        gestor,
      );
      expect(prisma.emprestimoItem.update).toHaveBeenCalledWith({
        where: { id: 1 },
        data: expect.objectContaining({
          estadoDevolucao: 'Tela riscada',
        }) as unknown,
      });
    });

    it('recusa devolver item já devolvido', async () => {
      // Técnica: partição (inválida: item já devolvido) — Requisito: ESCOPO 5.4
      emprestimoCom([{ id: 1, bemId: 100, dataDevolucao: new Date() }]);
      await expect(
        service.devolver(900, devolucao([1]), gestor),
      ).rejects.toBeInstanceOf(ConflictException);
    });

    it('recusa item que não pertence ao empréstimo', async () => {
      // Técnica: partição (inválida: item de outro empréstimo) — Requisito: ESCOPO 5.4
      emprestimoCom([{ id: 1, bemId: 100, dataDevolucao: null }]);
      await expect(
        service.devolver(900, devolucao([77]), gestor),
      ).rejects.toBeInstanceOf(ConflictException);
    });

    it('recusa empréstimo inexistente', async () => {
      // Técnica: partição (inválida: empréstimo inexistente) — Requisito: MVP-08
      prisma.emprestimo.findUnique.mockResolvedValue(null);
      await expect(
        service.devolver(900, devolucao([1]), gestor),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('exige GERENCIAR no estoque do empréstimo', async () => {
      // Técnica: partição (inválida: sem permissão) — Requisito: ESCOPO 5.1
      verificar.mockRejectedValue(new ForbiddenException());
      await expect(
        service.devolver(900, devolucao([1]), gestor),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });
  });

  // ---------------------------------------------------------------------
  // MVP-08 / RF06 — Atraso (calculado, não gravado)
  // ---------------------------------------------------------------------
  describe('atraso no empréstimo (RF06)', () => {
    function emprestimoLista(prazo: string | null, status = 'ABERTO') {
      prisma.emprestimo.findMany.mockResolvedValue([
        {
          id: 900,
          ano: 2026,
          numero: 1,
          estoqueId: 1,
          status,
          statusTermo: 'GERADO',
          arquivoTermoAssinado: null,
          prazoDevolucao: prazo ? new Date(prazo + 'T00:00:00Z') : null,
          tomador: aluno,
        },
      ]);
    }

    it('está atrasado quando o prazo foi ontem e não houve devolução', async () => {
      // Técnica: valor-limite (prazo = ontem) — Requisito: ESCOPO 4 ("em atraso" calculado)
      emprestimoLista(ONTEM);
      const [e] = await service.listarEmprestimos(gestor);
      expect(e.atrasado).toBe(true);
    });

    it('não está atrasado quando o prazo é hoje', async () => {
      // Técnica: valor-limite (prazo = hoje) — Requisito: ESCOPO 4 (prazoDevolucao < hoje)
      emprestimoLista(HOJE);
      const [e] = await service.listarEmprestimos(gestor);
      expect(e.atrasado).toBe(false);
    });

    it('não está atrasado quando já foi devolvido', async () => {
      // Técnica: partição (status DEVOLVIDO) — Requisito: ESCOPO 4
      emprestimoLista(ONTEM, 'DEVOLVIDO');
      const [e] = await service.listarEmprestimos(gestor);
      expect(e.atrasado).toBe(false);
    });

    it('devolução parcial com prazo vencido continua atrasada', async () => {
      // Técnica: partição (status DEVOLVIDO_PARCIAL) — Requisito: ESCOPO 4 (status != DEVOLVIDO)
      emprestimoLista(ONTEM, 'DEVOLVIDO_PARCIAL');
      const [e] = await service.listarEmprestimos(gestor);
      expect(e.atrasado).toBe(true);
    });

    it('prazo indefinido nunca fica atrasado', async () => {
      // Técnica: partição (prazo nulo) — Requisito: ESCOPO 4 (INDEFINIDO)
      emprestimoLista(null);
      const [e] = await service.listarEmprestimos(gestor);
      expect(e.atrasado).toBe(false);
    });
  });

  // ---------------------------------------------------------------------
  // DTOs — limites declarados
  // ---------------------------------------------------------------------
  describe('validação dos DTOs', () => {
    it('empréstimo exige ao menos um bem', async () => {
      // Técnica: valor-limite (lista vazia × 1 bem) — Requisito: MVP-08 (empréstimo de bens)
      const vazio = plainToInstance(CriarEmprestimoDto, {
        estoqueId: 1,
        tomadorId: 1,
        bemIds: [],
      });
      const um = plainToInstance(CriarEmprestimoDto, {
        estoqueId: 1,
        tomadorId: 1,
        bemIds: [1],
      });
      expect(await validate(vazio)).not.toHaveLength(0);
      expect(await validate(um)).toHaveLength(0);
    });

    it('empréstimo não aceita o mesmo bem repetido', async () => {
      // Técnica: partição (inválida: duplicados) — Requisito: MVP-08
      const dto = plainToInstance(CriarEmprestimoDto, {
        estoqueId: 1,
        tomadorId: 1,
        bemIds: [1, 1],
      });
      expect(await validate(dto)).not.toHaveLength(0);
    });

    it('devolução exige estado do bem não vazio', async () => {
      // Técnica: partição (inválida: estado em branco) — Requisito: ESCOPO 5.4 (registro do estado)
      const dto = plainToInstance(DevolverDto, {
        itemIds: [1],
        estadoDevolucao: '   ',
      });
      expect(await validate(dto)).not.toHaveLength(0);
    });

    it('prazo padrão aceita 1 e 365 dias e recusa 0 e 366', async () => {
      // Técnica: valor-limite (0/1 e 365/366) — Requisito: ESCOPO 5.4 (prazo padrão configurável)
      const cfg = (prazoPadraoDias: number) =>
        validate(
          plainToInstance(ConfiguracaoDto, {
            prazoPadraoDias,
            unidadeAcautelamento: 'CIN',
            alertasAtivos: true,
          }),
        );
      expect(await cfg(0)).not.toHaveLength(0);
      expect(await cfg(1)).toHaveLength(0);
      expect(await cfg(365)).toHaveLength(0);
      expect(await cfg(366)).not.toHaveLength(0);
    });
  });
});
