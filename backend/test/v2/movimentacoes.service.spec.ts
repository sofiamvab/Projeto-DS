// Suíte v2 — MovimentacoesService.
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
import { Prisma } from '../../src/generated/prisma/client';
import { PrismaService } from '../../src/prisma/prisma.service';
import { PermissoesEstoqueService } from '../../src/modules/auth/permissoes-estoque.service';
import { UsuarioAutenticado } from '../../src/modules/auth/usuario-autenticado';
import { MovimentacoesService } from '../../src/modules/movimentacoes/movimentacoes.service';
import { RegistrarContagemDto } from '../../src/modules/movimentacoes/dto/registrar-contagem.dto';
import { RegistrarEntradaDto } from '../../src/modules/movimentacoes/dto/registrar-entrada.dto';
import { RegistrarSaidaDto } from '../../src/modules/movimentacoes/dto/registrar-saida.dto';
import { RegistrarTransferenciaDto } from '../../src/modules/movimentacoes/dto/registrar-transferencia.dto';

describe('MovimentacoesService (v1-llm)', () => {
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
    id: 10,
    keycloakId: 'kc-almoxarife',
    username: 'almoxarife',
    nome: 'Almoxarife',
    email: null,
    papeis: [],
  };

  const AGORA = new Date('2026-11-12T15:00:00.000Z');

  const cafe = {
    id: 5,
    ativo: true,
    tipoControle: 'CONSUMO',
    unidade: 'pct',
    descricao: 'Café 500g',
    categoria: { nome: 'Copa e cozinha' },
  };
  const agua = {
    id: 6,
    ativo: true,
    tipoControle: 'CONSUMO',
    unidade: 'galão 20L',
    descricao: 'Água mineral 20L',
    categoria: { nome: 'Água mineral' },
  };

  type Grupo = { produtoId: number; tipo?: string; quantidade: number };
  // Simula as duas consultas agrupadas que compõem o saldo.
  function saldoSimulado(porTipo: Grupo[], recebidas: Grupo[] = []) {
    prisma.movimentacao.groupBy.mockImplementation(({ by }: { by: string[] }) =>
      Promise.resolve(
        (by.includes('tipo') ? porTipo : recebidas).map(
          ({ quantidade, ...chave }) => ({ ...chave, _sum: { quantidade } }),
        ),
      ),
    );
  }
  function saldoDe(produtoId: number, quantidade: number) {
    saldoSimulado([{ produtoId, tipo: 'ENTRADA', quantidade }]);
  }

  beforeEach(() => {
    jest.useFakeTimers({ now: AGORA });
    prisma = {
      $transaction: jest.fn(),
      bem: { groupBy: jest.fn().mockResolvedValue([]) },
      estoque: {
        findUnique: jest.fn().mockResolvedValue({ ativo: true }),
        count: jest.fn().mockResolvedValue(1),
      },
      produto: {
        findUnique: jest.fn().mockResolvedValue(cafe),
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
        create: jest
          .fn()
          .mockImplementation(({ data }: { data: object }) =>
            Promise.resolve({ id: 99, ...data }),
          ),
      },
    };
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

  afterEach(() => {
    jest.useRealTimers();
  });

  // ---------------------------------------------------------------------
  // MVP-06 — ENTRADA
  // ---------------------------------------------------------------------
  describe('registrarEntrada', () => {
    it('registra uma entrada válida com tipo ENTRADA e a quantidade informada', async () => {
      // Técnica: partição (válida) — Requisito: MVP-06 / ESCOPO 5.3 ENTRADA
      const mov = await service.registrarEntrada(
        1,
        { produtoId: 5, quantidade: 10, observacao: 'Compra mensal' },
        usuario,
      );
      expect(mov).toMatchObject({
        tipo: 'ENTRADA',
        produtoId: 5,
        estoqueId: 1,
        quantidade: 10,
        usuarioId: 10,
      });
    });

    it('roda dentro de uma transação', async () => {
      // Técnica: critério — Requisito: ESCOPO 5.2 (operações que alteram saldo em transação)
      await service.registrarEntrada(
        1,
        { produtoId: 5, quantidade: 1 },
        usuario,
      );
      expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    });

    it('exige permissão GERENCIAR no estoque', async () => {
      // Técnica: partição (inválida: sem permissão) — Requisito: MVP-02 / ESCOPO 5.1
      verificar.mockRejectedValue(new ForbiddenException());
      await expect(
        service.registrarEntrada(1, { produtoId: 5, quantidade: 1 }, usuario),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(verificar).toHaveBeenCalledWith(usuario, 1, 'GERENCIAR');
      expect(prisma.movimentacao.create).not.toHaveBeenCalled();
    });

    it('recusa estoque inexistente', async () => {
      // Técnica: partição (inválida: estoque inexistente) — Requisito: MVP-06
      prisma.estoque.findUnique.mockResolvedValue(null);
      await expect(
        service.registrarEntrada(1, { produtoId: 5, quantidade: 1 }, usuario),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('recusa estoque desativado', async () => {
      // Técnica: partição (inválida: estoque inativo) — Requisito: CA-A10 (dúvida nº 2 — regra do código, não escrita no ESCOPO)
      prisma.estoque.findUnique.mockResolvedValue({ ativo: false });
      await expect(
        service.registrarEntrada(1, { produtoId: 5, quantidade: 1 }, usuario),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('recusa produto inexistente', async () => {
      // Técnica: partição (inválida: produto inexistente) — Requisito: MVP-06
      prisma.produto.findUnique.mockResolvedValue(null);
      await expect(
        service.registrarEntrada(1, { produtoId: 5, quantidade: 1 }, usuario),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('recusa produto desativado', async () => {
      // Técnica: partição (inválida: produto inativo) — Requisito: CA-A10 (dúvida nº 2 — regra do código, não escrita no ESCOPO)
      prisma.produto.findUnique.mockResolvedValue({ ...cafe, ativo: false });
      await expect(
        service.registrarEntrada(1, { produtoId: 5, quantidade: 1 }, usuario),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('recusa produto PATRIMONIAL (movimentado pelos bens)', async () => {
      // Técnica: partição (inválida: tipoControle PATRIMONIAL) — Requisito: ESCOPO 5.2/5.3
      prisma.produto.findUnique.mockResolvedValue({
        ...cafe,
        tipoControle: 'PATRIMONIAL',
      });
      await expect(
        service.registrarEntrada(1, { produtoId: 5, quantidade: 1 }, usuario),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('exige nota fiscal na categoria Água mineral', async () => {
      // Técnica: partição (inválida: água sem nota) — Requisito: ESCOPO 5.3 / RF08
      prisma.produto.findUnique.mockResolvedValue(agua);
      await expect(
        service.registrarEntrada(
          1,
          { produtoId: 6, quantidade: 4, fornecedor: 'Distribuidora X' },
          usuario,
        ),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('exige fornecedor na categoria Água mineral', async () => {
      // Técnica: partição (inválida: água sem fornecedor) — Requisito: ESCOPO 5.3 / RF08
      prisma.produto.findUnique.mockResolvedValue(agua);
      await expect(
        service.registrarEntrada(
          1,
          { produtoId: 6, quantidade: 4, notaFiscal: '000123' },
          usuario,
        ),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('aceita água mineral com nota fiscal e fornecedor', async () => {
      // Técnica: partição (válida: água com nota e fornecedor) — Requisito: ESCOPO 5.3 / RF08
      prisma.produto.findUnique.mockResolvedValue(agua);
      const mov = await service.registrarEntrada(
        1,
        {
          produtoId: 6,
          quantidade: 4,
          notaFiscal: '000123',
          fornecedor: 'Distribuidora X',
        },
        usuario,
      );
      expect(mov).toMatchObject({
        tipo: 'ENTRADA',
        notaFiscal: '000123',
        fornecedor: 'Distribuidora X',
      });
    });

    it('reconhece a categoria Água mineral sem acento e com maiúsculas', async () => {
      // Técnica: partição (variação de escrita da categoria) — Requisito: ESCOPO 5.3
      prisma.produto.findUnique.mockResolvedValue({
        ...agua,
        categoria: { nome: 'AGUA MINERAL' },
      });
      await expect(
        service.registrarEntrada(1, { produtoId: 6, quantidade: 4 }, usuario),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('não exige nota fiscal nem fornecedor fora da categoria Água mineral', async () => {
      // Técnica: partição (válida: outra categoria sem nota) — Requisito: ESCOPO 5.3 (opcionais)
      const mov = await service.registrarEntrada(
        1,
        { produtoId: 5, quantidade: 2 },
        usuario,
      );
      expect(mov).toMatchObject({ notaFiscal: null, fornecedor: null });
    });

    it('recusa data no futuro (1 ms depois de agora)', async () => {
      // Técnica: valor-limite (data = agora + 1 ms, inválido) — Requisito: CA-A9 (dúvida nº 1)
      await expect(
        service.registrarEntrada(
          1,
          {
            produtoId: 5,
            quantidade: 1,
            dataHora: new Date(AGORA.getTime() + 1).toISOString(),
          },
          usuario,
        ),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('aceita data exatamente igual a agora', async () => {
      // Técnica: valor-limite (data = agora, válido) — Requisito: CA-A9 (dúvida nº 1)
      const mov = await service.registrarEntrada(
        1,
        { produtoId: 5, quantidade: 1, dataHora: AGORA.toISOString() },
        usuario,
      );
      expect(mov).toMatchObject({ dataHora: AGORA });
    });

    it('aceita data retroativa', async () => {
      // Técnica: partição (válida: data passada) — Requisito: MVP-06 / ESCOPO 5.3 (data)
      const ontem = new Date(AGORA.getTime() - 86_400_000);
      const mov = await service.registrarEntrada(
        1,
        { produtoId: 5, quantidade: 1, dataHora: ontem.toISOString() },
        usuario,
      );
      expect(mov).toMatchObject({ dataHora: ontem });
    });

    it('usa a data atual quando a data não é informada', async () => {
      // Técnica: partição (campo opcional ausente) — Requisito: ESCOPO 5.3 (data)
      const mov = await service.registrarEntrada(
        1,
        { produtoId: 5, quantidade: 1 },
        usuario,
      );
      expect(mov).toMatchObject({ dataHora: AGORA });
    });
  });

  // ---------------------------------------------------------------------
  // MVP-06 — quantidade > 0 (validação do DTO)
  // ---------------------------------------------------------------------
  describe('validação da quantidade (DTO)', () => {
    async function errosEntrada(quantidade: unknown) {
      const dto = plainToInstance(RegistrarEntradaDto, {
        produtoId: 1,
        quantidade,
      });
      return validate(dto);
    }

    it('recusa quantidade 0', async () => {
      // Técnica: valor-limite (0, inválido) — Requisito: ESCOPO 4 (quantidade > 0)
      expect(await errosEntrada(0)).not.toHaveLength(0);
    });

    it('aceita quantidade 1', async () => {
      // Técnica: valor-limite (1, válido) — Requisito: ESCOPO 4 (quantidade > 0)
      expect(await errosEntrada(1)).toHaveLength(0);
    });

    it('recusa quantidade negativa', async () => {
      // Técnica: partição (inválida: negativa) — Requisito: ESCOPO 4 (quantidade > 0)
      expect(await errosEntrada(-5)).not.toHaveLength(0);
    });

    it('recusa quantidade fracionária', async () => {
      // Técnica: partição (inválida: não inteira) — Requisito: ESCOPO 4 (quantidade)
      expect(await errosEntrada(1.5)).not.toHaveLength(0);
    });

    it('aceita o maior inteiro de 32 bits e recusa o seguinte', async () => {
      // Técnica: valor-limite (máximo 2147483647 / 2147483648) — Requisito: ESCOPO 4 (quantidade)
      expect(await errosEntrada(2147483647)).toHaveLength(0);
      expect(await errosEntrada(2147483648)).not.toHaveLength(0);
    });

    it('recusa quantidade 0 também na saída e na transferência', async () => {
      // Técnica: valor-limite (0, inválido) — Requisito: ESCOPO 4 (quantidade > 0)
      const saida = plainToInstance(RegistrarSaidaDto, {
        produtoId: 1,
        quantidade: 0,
      });
      const transf = plainToInstance(RegistrarTransferenciaDto, {
        produtoId: 1,
        quantidade: 0,
        estoqueDestinoId: 2,
      });
      expect(await validate(saida)).not.toHaveLength(0);
      expect(await validate(transf)).not.toHaveLength(0);
    });

    it('recusa data em formato inválido', async () => {
      // Técnica: partição (inválida: data mal formada) — Requisito: ESCOPO 5.3 (data)
      const dto = plainToInstance(RegistrarSaidaDto, {
        produtoId: 1,
        quantidade: 1,
        dataHora: '12/11/2026',
      });
      expect(await validate(dto)).not.toHaveLength(0);
    });
  });

  // ---------------------------------------------------------------------
  // MVP-06 — SAÍDA (saldo nunca negativo)
  // ---------------------------------------------------------------------
  describe('registrarSaida', () => {
    it('aceita saída menor que o saldo', async () => {
      // Técnica: partição (válida: quantidade < saldo) — Requisito: ESCOPO 5.2
      saldoDe(5, 10);
      const mov = await service.registrarSaida(
        1,
        { produtoId: 5, quantidade: 9 },
        usuario,
      );
      expect(mov).toMatchObject({ tipo: 'SAIDA', quantidade: 9 });
    });

    it('aceita saída igual ao saldo (saldo final zero)', async () => {
      // Técnica: valor-limite (quantidade = saldo, válido) — Requisito: ESCOPO 5.2
      saldoDe(5, 10);
      const mov = await service.registrarSaida(
        1,
        { produtoId: 5, quantidade: 10 },
        usuario,
      );
      expect(mov).toMatchObject({ tipo: 'SAIDA', quantidade: 10 });
    });

    it('recusa saída uma unidade maior que o saldo', async () => {
      // Técnica: valor-limite (quantidade = saldo + 1, inválido) — Requisito: ESCOPO 5.2
      saldoDe(5, 10);
      await expect(
        service.registrarSaida(1, { produtoId: 5, quantidade: 11 }, usuario),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(prisma.movimentacao.create).not.toHaveBeenCalled();
    });

    it('recusa qualquer saída quando o saldo é zero', async () => {
      // Técnica: valor-limite (saldo 0, quantidade 1) — Requisito: ESCOPO 5.2
      await expect(
        service.registrarSaida(1, { produtoId: 5, quantidade: 1 }, usuario),
      ).rejects.toBeInstanceOf(ConflictException);
    });

    it('não exige nota fiscal na saída de água mineral', async () => {
      // Técnica: partição (válida: saída de água sem nota) — Requisito: ESCOPO 5.3 (nota só na ENTRADA)
      prisma.produto.findUnique.mockResolvedValue(agua);
      saldoDe(6, 8);
      const mov = await service.registrarSaida(
        1,
        { produtoId: 6, quantidade: 2 },
        usuario,
      );
      expect(mov).toMatchObject({ tipo: 'SAIDA' });
    });

    it('recusa saída com data no futuro', async () => {
      // Técnica: partição (inválida: data futura) — Requisito: CA-A9 (dúvida nº 1)
      saldoDe(5, 10);
      await expect(
        service.registrarSaida(
          1,
          {
            produtoId: 5,
            quantidade: 1,
            dataHora: '2026-12-01T10:00:00-03:00',
          },
          usuario,
        ),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('recusa saída de produto patrimonial', async () => {
      // Técnica: partição (inválida: PATRIMONIAL) — Requisito: ESCOPO 5.3
      prisma.produto.findUnique.mockResolvedValue({
        ...cafe,
        tipoControle: 'PATRIMONIAL',
      });
      await expect(
        service.registrarSaida(1, { produtoId: 5, quantidade: 1 }, usuario),
      ).rejects.toBeInstanceOf(BadRequestException);
    });
  });

  // ---------------------------------------------------------------------
  // MVP-06 / RF13 — AJUSTE_CONTAGEM
  // ---------------------------------------------------------------------
  describe('registrarContagem', () => {
    it('grava a diferença negativa quando a contagem é menor que o saldo', async () => {
      // Técnica: partição (contado < saldo) — Requisito: RF13 / ESCOPO 5.3 AJUSTE_CONTAGEM
      saldoDe(5, 20);
      const mov = await service.registrarContagem(
        1,
        { produtoId: 5, quantidadeContada: 18 },
        usuario,
      );
      expect(mov).toMatchObject({
        tipo: 'AJUSTE_CONTAGEM',
        quantidade: -2,
        quantidadeContada: 18,
      });
    });

    it('grava a diferença positiva quando a contagem é maior que o saldo', async () => {
      // Técnica: partição (contado > saldo) — Requisito: RF13 / ESCOPO 5.3 AJUSTE_CONTAGEM
      saldoDe(5, 20);
      const mov = await service.registrarContagem(
        1,
        { produtoId: 5, quantidadeContada: 23 },
        usuario,
      );
      expect(mov).toMatchObject({ tipo: 'AJUSTE_CONTAGEM', quantidade: 3 });
    });

    it('grava diferença zero quando a contagem confere com o saldo', async () => {
      // Técnica: valor-limite (contado = saldo) — Requisito: RF13
      saldoDe(5, 20);
      const mov = await service.registrarContagem(
        1,
        { produtoId: 5, quantidadeContada: 20 },
        usuario,
      );
      expect(mov).toMatchObject({ tipo: 'AJUSTE_CONTAGEM', quantidade: 0 });
    });

    it('aceita contagem zero e zera o saldo', async () => {
      // Técnica: valor-limite (contado = 0, mínimo válido) — Requisito: RF13
      saldoDe(5, 7);
      const mov = await service.registrarContagem(
        1,
        { produtoId: 5, quantidadeContada: 0 },
        usuario,
      );
      expect(mov).toMatchObject({ quantidade: -7, quantidadeContada: 0 });
    });

    it('marca o registro como contagem, não como entrada', async () => {
      // Técnica: critério — Requisito: RF13 (diferenciar contagem de entrada)
      saldoDe(5, 0);
      const mov = await service.registrarContagem(
        1,
        { produtoId: 5, quantidadeContada: 12 },
        usuario,
      );
      expect(mov).toMatchObject({ tipo: 'AJUSTE_CONTAGEM' });
      expect(mov).not.toMatchObject({ tipo: 'ENTRADA' });
    });

    it('recusa quantidade contada negativa (DTO)', async () => {
      // Técnica: valor-limite (-1 inválido / 0 válido) — Requisito: RF13
      const negativa = plainToInstance(RegistrarContagemDto, {
        produtoId: 1,
        quantidadeContada: -1,
      });
      const zero = plainToInstance(RegistrarContagemDto, {
        produtoId: 1,
        quantidadeContada: 0,
      });
      expect(await validate(negativa)).not.toHaveLength(0);
      expect(await validate(zero)).toHaveLength(0);
    });

    it('recusa contagem em estoque desativado', async () => {
      // Técnica: partição (inválida: estoque inativo) — Requisito: CA-A10 (dúvida nº 2)
      prisma.estoque.findUnique.mockResolvedValue({ ativo: false });
      await expect(
        service.registrarContagem(
          1,
          { produtoId: 5, quantidadeContada: 3 },
          usuario,
        ),
      ).rejects.toBeInstanceOf(BadRequestException);
    });
  });

  // ---------------------------------------------------------------------
  // MVP-06 — TRANSFERÊNCIA
  // ---------------------------------------------------------------------
  describe('registrarTransferencia', () => {
    it('registra transferência válida com estoque de destino', async () => {
      // Técnica: partição (válida) — Requisito: ESCOPO 5.3 TRANSFERENCIA
      saldoDe(5, 10);
      const mov = await service.registrarTransferencia(
        1,
        { produtoId: 5, quantidade: 4, estoqueDestinoId: 2 },
        usuario,
      );
      expect(mov).toMatchObject({
        tipo: 'TRANSFERENCIA',
        estoqueId: 1,
        estoqueDestinoId: 2,
        quantidade: 4,
      });
    });

    it('recusa transferência para o mesmo estoque', async () => {
      // Técnica: partição (inválida: destino = origem) — Requisito: ESCOPO 5.3 TRANSFERENCIA (entre estoques)
      await expect(
        service.registrarTransferencia(
          1,
          { produtoId: 5, quantidade: 1, estoqueDestinoId: 1 },
          usuario,
        ),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('exige GERENCIAR apenas no estoque de origem', async () => {
      // Técnica: critério — Requisito: ESCOPO 5.3 TRANSFERENCIA
      saldoDe(5, 10);
      await service.registrarTransferencia(
        1,
        { produtoId: 5, quantidade: 1, estoqueDestinoId: 2 },
        usuario,
      );
      expect(verificar).toHaveBeenCalledWith(usuario, 1, 'GERENCIAR');
      expect(verificar).not.toHaveBeenCalledWith(usuario, 2, 'GERENCIAR');
    });

    it('recusa quando o usuário não gerencia o estoque de origem', async () => {
      // Técnica: partição (inválida: sem permissão na origem) — Requisito: ESCOPO 5.3
      verificar.mockRejectedValue(new ForbiddenException());
      await expect(
        service.registrarTransferencia(
          1,
          { produtoId: 5, quantidade: 1, estoqueDestinoId: 2 },
          usuario,
        ),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('recusa estoque de destino inexistente', async () => {
      // Técnica: partição (inválida: destino inexistente) — Requisito: MVP-06
      prisma.estoque.findUnique.mockImplementation(
        ({ where }: { where: { id: number } }) =>
          Promise.resolve(where.id === 2 ? null : { ativo: true }),
      );
      await expect(
        service.registrarTransferencia(
          1,
          { produtoId: 5, quantidade: 1, estoqueDestinoId: 2 },
          usuario,
        ),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('recusa estoque de destino desativado', async () => {
      // Técnica: partição (inválida: destino inativo) — Requisito: CA-A10 (dúvida nº 2)
      prisma.estoque.findUnique.mockImplementation(
        ({ where }: { where: { id: number } }) =>
          Promise.resolve({ ativo: where.id !== 2 }),
      );
      await expect(
        service.registrarTransferencia(
          1,
          { produtoId: 5, quantidade: 1, estoqueDestinoId: 2 },
          usuario,
        ),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('aceita transferir exatamente o saldo da origem', async () => {
      // Técnica: valor-limite (quantidade = saldo) — Requisito: ESCOPO 5.2
      saldoDe(5, 6);
      const mov = await service.registrarTransferencia(
        1,
        { produtoId: 5, quantidade: 6, estoqueDestinoId: 2 },
        usuario,
      );
      expect(mov).toMatchObject({ quantidade: 6 });
    });

    it('recusa transferir mais que o saldo da origem', async () => {
      // Técnica: valor-limite (quantidade = saldo + 1) — Requisito: ESCOPO 5.2
      saldoDe(5, 6);
      await expect(
        service.registrarTransferencia(
          1,
          { produtoId: 5, quantidade: 7, estoqueDestinoId: 2 },
          usuario,
        ),
      ).rejects.toBeInstanceOf(ConflictException);
    });

    it('recusa transferência com data no futuro', async () => {
      // Técnica: partição (inválida: data futura) — Requisito: CA-A9 (dúvida nº 1)
      saldoDe(5, 6);
      await expect(
        service.registrarTransferencia(
          1,
          {
            produtoId: 5,
            quantidade: 1,
            estoqueDestinoId: 2,
            dataHora: '2027-01-01T00:00:00Z',
          },
          usuario,
        ),
      ).rejects.toBeInstanceOf(BadRequestException);
    });
  });

  // ---------------------------------------------------------------------
  // Estorno — ESCOPO 5.2
  // ---------------------------------------------------------------------
  describe('estornar', () => {
    const entradaOriginal = {
      id: 40,
      tipo: 'ENTRADA',
      produtoId: 5,
      bemId: null,
      estoqueId: 1,
      estoqueDestinoId: null,
      quantidade: 10,
      estorno: null,
      produto: { id: 5, unidade: 'pct' },
    };

    it('cria um ESTORNO que referencia a movimentação original', async () => {
      // Técnica: critério — Requisito: ESCOPO 5.2 (estorno referencia a original)
      prisma.movimentacao.findFirst.mockResolvedValueOnce(entradaOriginal);
      saldoDe(5, 10);
      const estorno = await service.estornar(
        1,
        40,
        { motivo: 'Digitado errado' },
        usuario,
      );
      expect(estorno).toMatchObject({
        tipo: 'ESTORNO',
        movimentacaoEstornadaId: 40,
        quantidade: 10,
        observacao: 'Digitado errado',
      });
    });

    it('não altera nem apaga a movimentação original', async () => {
      // Técnica: critério — Requisito: ESCOPO 5.2 (movimentações não são editadas nem apagadas)
      prisma.movimentacao.findFirst.mockResolvedValueOnce(entradaOriginal);
      saldoDe(5, 10);
      const movimentacao = prisma.movimentacao as Record<string, unknown>;
      movimentacao.update = jest.fn();
      movimentacao.delete = jest.fn();
      await service.estornar(1, 40, { motivo: 'Erro' }, usuario);
      expect(movimentacao.update).not.toHaveBeenCalled();
      expect(movimentacao.delete).not.toHaveBeenCalled();
    });

    it('recusa movimentação inexistente', async () => {
      // Técnica: partição (inválida: não encontrada) — Requisito: ESCOPO 5.2
      prisma.movimentacao.findFirst.mockResolvedValueOnce(null);
      await expect(
        service.estornar(1, 40, { motivo: 'Erro' }, usuario),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('recusa movimentação que já foi estornada', async () => {
      // Técnica: partição (inválida: já estornada) — Requisito: ESCOPO 5.2
      prisma.movimentacao.findFirst.mockResolvedValueOnce({
        ...entradaOriginal,
        estorno: { id: 41 },
      });
      await expect(
        service.estornar(1, 40, { motivo: 'Erro' }, usuario),
      ).rejects.toBeInstanceOf(ConflictException);
    });

    it('recusa estornar um estorno', async () => {
      // Técnica: partição (inválida: tipo ESTORNO) — Requisito: CA-B6 (dúvida nº 3)
      prisma.movimentacao.findFirst.mockResolvedValueOnce({
        ...entradaOriginal,
        tipo: 'ESTORNO',
      });
      await expect(
        service.estornar(1, 40, { motivo: 'Erro' }, usuario),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('recusa estornar uma contagem', async () => {
      // Técnica: partição (inválida: tipo AJUSTE_CONTAGEM) — Requisito: CA-B6 (dúvida nº 3)
      prisma.movimentacao.findFirst.mockResolvedValueOnce({
        ...entradaOriginal,
        tipo: 'AJUSTE_CONTAGEM',
      });
      await expect(
        service.estornar(1, 40, { motivo: 'Erro' }, usuario),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it.each(['EMPRESTIMO', 'DEVOLUCAO', 'BAIXA'])(
      'recusa estornar movimentação do tipo %s',
      async (tipo) => {
        // Técnica: partição (inválida: tipos patrimoniais) — Requisito: ESCOPO 5.3 (gerados pelo módulo de empréstimo/bens)
        prisma.movimentacao.findFirst.mockResolvedValueOnce({
          ...entradaOriginal,
          tipo,
        });
        await expect(
          service.estornar(1, 40, { motivo: 'Erro' }, usuario),
        ).rejects.toBeInstanceOf(BadRequestException);
      },
    );

    it('recusa estornar movimentação de bem patrimonial', async () => {
      // Técnica: partição (inválida: movimentação com bemId) — Requisito: ESCOPO 5.3 (bem patrimonial)
      prisma.movimentacao.findFirst.mockResolvedValueOnce({
        ...entradaOriginal,
        bemId: 3,
      });
      await expect(
        service.estornar(1, 40, { motivo: 'Erro' }, usuario),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('recusa estorno quando há contagem registrada depois da original', async () => {
      // Técnica: partição (inválida: contagem posterior) — Requisito: CA-B6 (dúvida nº 3)
      prisma.movimentacao.findFirst
        .mockResolvedValueOnce(entradaOriginal)
        .mockResolvedValueOnce({ id: 55 });
      await expect(
        service.estornar(1, 40, { motivo: 'Erro' }, usuario),
      ).rejects.toBeInstanceOf(ConflictException);
    });

    it('aceita estornar uma saída', async () => {
      // Técnica: partição (válida: tipo SAIDA) — Requisito: ESCOPO 5.2
      prisma.movimentacao.findFirst.mockResolvedValueOnce({
        ...entradaOriginal,
        tipo: 'SAIDA',
        quantidade: 3,
      });
      const estorno = await service.estornar(
        1,
        40,
        { motivo: 'Saída lançada em duplicidade' },
        usuario,
      );
      expect(estorno).toMatchObject({ tipo: 'ESTORNO', quantidade: 3 });
    });

    it('recusa estornar entrada cujo saldo já foi consumido (saldo ficaria negativo)', async () => {
      // Técnica: valor-limite (saldo atual < quantidade da entrada) — Requisito: ESCOPO 5.2 (saldo nunca negativo)
      prisma.movimentacao.findFirst.mockResolvedValueOnce(entradaOriginal);
      saldoDe(5, 9);
      await expect(
        service.estornar(1, 40, { motivo: 'Erro' }, usuario),
      ).rejects.toBeInstanceOf(ConflictException);
    });

    it('aceita estornar entrada quando o saldo é exatamente a quantidade da entrada', async () => {
      // Técnica: valor-limite (saldo atual = quantidade da entrada) — Requisito: ESCOPO 5.2
      prisma.movimentacao.findFirst.mockResolvedValueOnce(entradaOriginal);
      saldoDe(5, 10);
      await expect(
        service.estornar(1, 40, { motivo: 'Erro' }, usuario),
      ).resolves.toMatchObject({ tipo: 'ESTORNO' });
    });

    it('recusa estornar transferência se o destino não tem mais o saldo', async () => {
      // Técnica: partição (inválida: destino sem saldo) — Requisito: ESCOPO 5.2 (saldo nunca negativo)
      prisma.movimentacao.findFirst.mockResolvedValueOnce({
        ...entradaOriginal,
        tipo: 'TRANSFERENCIA',
        estoqueDestinoId: 2,
        quantidade: 5,
      });
      saldoSimulado([], [{ produtoId: 5, quantidade: 2 }]);
      await expect(
        service.estornar(1, 40, { motivo: 'Erro' }, usuario),
      ).rejects.toBeInstanceOf(ConflictException);
    });

    it('converte a violação de índice único (estorno simultâneo) em conflito', async () => {
      // Técnica: partição (concorrência) — Requisito: ESCOPO 5.2 (detalhe do Prisma: P2002)
      prisma.$transaction.mockRejectedValueOnce(
        new Prisma.PrismaClientKnownRequestError('duplicado', {
          code: 'P2002',
          clientVersion: 'teste',
        }),
      );
      await expect(
        service.estornar(1, 40, { motivo: 'Erro' }, usuario),
      ).rejects.toBeInstanceOf(ConflictException);
    });

    it('exige GERENCIAR para estornar', async () => {
      // Técnica: partição (inválida: sem permissão) — Requisito: ESCOPO 5.1
      verificar.mockRejectedValue(new ForbiddenException());
      await expect(
        service.estornar(1, 40, { motivo: 'Erro' }, usuario),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });
  });

  // ---------------------------------------------------------------------
  // MVP-07 — Saldo por estoque (ESCOPO 5.2)
  // ---------------------------------------------------------------------
  describe('saldo (MVP-07)', () => {
    it('saldo = entradas + transferências recebidas − saídas − transferências enviadas − baixas ± ajustes', async () => {
      // Técnica: critério (fórmula) — Requisito: MVP-07 / ESCOPO 5.2
      saldoSimulado(
        [
          { produtoId: 5, tipo: 'ENTRADA', quantidade: 100 },
          { produtoId: 5, tipo: 'SAIDA', quantidade: 30 },
          { produtoId: 5, tipo: 'TRANSFERENCIA', quantidade: 10 },
          { produtoId: 5, tipo: 'BAIXA', quantidade: 5 },
          { produtoId: 5, tipo: 'AJUSTE_CONTAGEM', quantidade: -2 },
        ],
        [{ produtoId: 5, quantidade: 7 }],
      );
      await expect(
        service.calcularSaldo(
          prisma as unknown as Prisma.TransactionClient,
          5,
          1,
        ),
      ).resolves.toBe(60);
    });

    it('ajuste de contagem positivo aumenta o saldo', async () => {
      // Técnica: partição (ajuste positivo) — Requisito: ESCOPO 5.2
      saldoSimulado([
        { produtoId: 5, tipo: 'ENTRADA', quantidade: 10 },
        { produtoId: 5, tipo: 'AJUSTE_CONTAGEM', quantidade: 3 },
      ]);
      await expect(
        service.calcularSaldo(
          prisma as unknown as Prisma.TransactionClient,
          5,
          1,
        ),
      ).resolves.toBe(13);
    });

    it('produto sem movimentações tem saldo zero', async () => {
      // Técnica: valor-limite (nenhuma movimentação) — Requisito: MVP-07
      await expect(
        service.calcularSaldo(
          prisma as unknown as Prisma.TransactionClient,
          5,
          1,
        ),
      ).resolves.toBe(0);
    });

    // v2: removido "desconsidera movimentações estornadas", que conferia o
    // `where` do Prisma e não o saldo. Substituído por CT-B-05 e CT-F-02 em
    // movimentacoes.estado.spec.ts.

    it('buscarSaldo devolve o saldo do produto de consumo no estoque', async () => {
      // Técnica: partição (válida) — Requisito: MVP-07 / RF09
      saldoDe(5, 12);
      const r = await service.buscarSaldo(1, 5, usuario);
      expect(r.saldo).toBe(12);
    });

    // v2: removido "buscarSaldo recusa produto patrimonial". O oráculo foi
    // copiado do código e contradiz o ESCOPO 5.2. Substituído por CT-F-07 em
    // movimentacoes.estado.spec.ts (falha de propósito: suspeita S-01).

    it('buscarSaldo recusa produto inexistente', async () => {
      // Técnica: partição (inválida: produto inexistente) — Requisito: MVP-07
      prisma.produto.findUnique.mockResolvedValue(null);
      await expect(service.buscarSaldo(1, 5, usuario)).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });

    it('buscarSaldo recusa estoque inexistente', async () => {
      // Técnica: partição (inválida: estoque inexistente) — Requisito: MVP-07
      prisma.estoque.count.mockResolvedValue(0);
      await expect(service.buscarSaldo(1, 5, usuario)).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });

    it('consulta de saldo exige ao menos CONSULTAR no estoque', async () => {
      // Técnica: critério — Requisito: ESCOPO 5.1 / perfil Consulta
      saldoDe(5, 1);
      await service.buscarSaldo(1, 5, usuario);
      expect(verificar).toHaveBeenCalledWith(usuario, 1, 'CONSULTAR');
    });

    it('listarSaldos devolve saldo por produto do estoque', async () => {
      // Técnica: critério — Requisito: MVP-07 / RF09
      saldoSimulado([
        { produtoId: 5, tipo: 'ENTRADA', quantidade: 8 },
        { produtoId: 6, tipo: 'ENTRADA', quantidade: 3 },
      ]);
      prisma.produto.findMany.mockResolvedValue([
        { id: 5, descricao: 'Café 500g' },
        { id: 6, descricao: 'Água mineral 20L' },
      ]);
      const r = await service.listarSaldos(1, {}, usuario);
      expect(r).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ saldo: 8 }),
          expect.objectContaining({ saldo: 3 }),
        ]),
      );
    });
  });

  // ---------------------------------------------------------------------
  // MVP-10 — Alerta de estoque baixo (saldo ≤ mínimo)
  // ---------------------------------------------------------------------
  describe('alerta de estoque baixo (MVP-10)', () => {
    function minimo(quantidadeMinima: number) {
      prisma.estoqueMinimo.findUnique.mockResolvedValue({ quantidadeMinima });
    }

    it('marca estoque baixo quando o saldo está abaixo do mínimo', async () => {
      // Técnica: valor-limite (saldo = mínimo − 1) — Requisito: MVP-10 / ESCOPO 5.6
      saldoDe(5, 4);
      minimo(5);
      await expect(service.buscarSaldo(1, 5, usuario)).resolves.toMatchObject({
        estoqueBaixo: true,
        quantidadeMinima: 5,
      });
    });

    it('marca estoque baixo quando o saldo é igual ao mínimo', async () => {
      // Técnica: valor-limite (saldo = mínimo) — Requisito: MVP-10 / ESCOPO 5.6 (≤)
      saldoDe(5, 5);
      minimo(5);
      await expect(service.buscarSaldo(1, 5, usuario)).resolves.toMatchObject({
        estoqueBaixo: true,
      });
    });

    it('não marca estoque baixo quando o saldo está acima do mínimo', async () => {
      // Técnica: valor-limite (saldo = mínimo + 1) — Requisito: MVP-10 / ESCOPO 5.6
      saldoDe(5, 6);
      minimo(5);
      await expect(service.buscarSaldo(1, 5, usuario)).resolves.toMatchObject({
        estoqueBaixo: false,
      });
    });

    it('não marca estoque baixo quando não há mínimo configurado', async () => {
      // Técnica: partição (sem mínimo) — Requisito: MVP-10
      saldoDe(5, 0);
      await expect(service.buscarSaldo(1, 5, usuario)).resolves.toMatchObject({
        estoqueBaixo: false,
        quantidadeMinima: null,
      });
    });

    it('com mínimo zero, saldo zero gera alerta', async () => {
      // Técnica: valor-limite (mínimo 0, saldo 0) — Requisito: ESCOPO 5.6 (≤)
      saldoDe(5, 0);
      minimo(0);
      await expect(service.buscarSaldo(1, 5, usuario)).resolves.toMatchObject({
        estoqueBaixo: true,
      });
    });

    it('listarAlertas inclui saldo abaixo e igual ao mínimo e exclui o acima', async () => {
      // Técnica: valor-limite (abaixo / igual / acima) — Requisito: MVP-10 / RF14
      const estoque = { id: 1, nome: 'Almoxarifado Central' };
      prisma.estoqueMinimo.findMany.mockResolvedValue([
        {
          estoqueId: 1,
          produtoId: 5,
          quantidadeMinima: 10,
          estoque,
          produto: { id: 5, descricao: 'Café 500g' },
        },
        {
          estoqueId: 1,
          produtoId: 6,
          quantidadeMinima: 10,
          estoque,
          produto: { id: 6, descricao: 'Água mineral 20L' },
        },
        {
          estoqueId: 1,
          produtoId: 7,
          quantidadeMinima: 10,
          estoque,
          produto: { id: 7, descricao: 'Papel A4' },
        },
      ]);
      saldoSimulado([
        { produtoId: 5, tipo: 'ENTRADA', quantidade: 9 },
        { produtoId: 6, tipo: 'ENTRADA', quantidade: 10 },
        { produtoId: 7, tipo: 'ENTRADA', quantidade: 11 },
      ]);
      const alertas = await service.listarAlertas(1, usuario);
      const ids = alertas.map((a) => a.produto.id);
      expect(ids).toEqual(expect.arrayContaining([5, 6]));
      expect(ids).not.toContain(7);
    });

    it('produto com mínimo e sem nenhuma entrada aparece no alerta', async () => {
      // Técnica: valor-limite (saldo 0 sem movimentação) — Requisito: MVP-10
      prisma.estoqueMinimo.findMany.mockResolvedValue([
        {
          estoqueId: 1,
          produtoId: 5,
          quantidadeMinima: 2,
          estoque: { id: 1, nome: 'Almoxarifado Central' },
          produto: { id: 5, descricao: 'Café 500g' },
        },
      ]);
      const alertas = await service.listarAlertas(1, usuario);
      expect(alertas).toHaveLength(1);
      expect(alertas[0]).toMatchObject({ saldo: 0, quantidadeMinima: 2 });
    });

    it('o mínimo é por estoque: mesmo produto pode alertar em um estoque e não em outro', async () => {
      // Técnica: critério — Requisito: CA-E2 / ESCOPO 4 (EstoqueMinimo por estoque) / MVP-10
      prisma.estoqueMinimo.findMany.mockResolvedValue([
        {
          estoqueId: 1,
          produtoId: 5,
          quantidadeMinima: 10,
          estoque: { id: 1, nome: 'Almoxarifado Central' },
          produto: { id: 5, descricao: 'Café 500g' },
        },
        {
          estoqueId: 2,
          produtoId: 5,
          // v2: era 2. Com o mesmo mínimo nos dois estoques, o que decide é o saldo.
          quantidadeMinima: 10,
          estoque: { id: 2, nome: 'Secretaria' },
          produto: { id: 5, descricao: 'Café 500g' },
        },
      ]);
      prisma.movimentacao.groupBy.mockImplementation(
        ({ by, where }: { by: string[]; where: { estoqueId?: number } }) =>
          Promise.resolve(
            by.includes('tipo')
              ? [
                  {
                    produtoId: 5,
                    tipo: 'ENTRADA',
                    // v2: era `? 4 : 4` (mesmo saldo nos dois estoques).
                    _sum: { quantidade: where.estoqueId === 1 ? 4 : 20 },
                  },
                ]
              : [],
          ),
      );
      const alertas = await service.listarAlertasVisiveis(usuario);
      expect(alertas).toHaveLength(1);
      expect(alertas[0].estoque.id).toBe(1);
    });
  });
});
