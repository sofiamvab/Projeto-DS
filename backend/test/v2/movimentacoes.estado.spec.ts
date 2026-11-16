// v2 — lacunas da v1 em MovimentacoesService que dependem de estado.
// Usa o banco em memória (apoio/banco-em-memoria.ts) para conferir o saldo
// resultante, e não os argumentos passados ao Prisma.
// Cada teste cita o caso da matriz (CT-x-nn) que resolve.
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
import { EstornarMovimentacaoDto } from '../../src/modules/movimentacoes/dto/estornar-movimentacao.dto';
import { MovimentacoesService } from '../../src/modules/movimentacoes/movimentacoes.service';
import { BancoEmMemoria } from './apoio/banco-em-memoria';

describe('MovimentacoesService com estado (v2)', () => {
  const AGORA = new Date('2026-11-12T15:00:00.000Z');
  const usuario: UsuarioAutenticado = {
    id: 10,
    keycloakId: 'kc-almoxarife',
    username: 'almoxarife',
    nome: 'Almoxarife',
    email: null,
    papeis: [],
  };
  const A = 1; // Almoxarifado Central
  const B = 2; // Secretaria
  const PAPEL = 5;

  let banco: BancoEmMemoria;
  let service: MovimentacoesService;

  const saldo = async (estoqueId: number, produtoId = PAPEL) =>
    (await service.buscarSaldo(estoqueId, produtoId, usuario)).saldo;

  beforeEach(() => {
    jest.useFakeTimers({ now: AGORA });
    banco = new BancoEmMemoria();
    banco.addEstoque({ id: A, nome: 'Almoxarifado Central' });
    banco.addEstoque({ id: B, nome: 'Secretaria' });
    banco.addProduto({ id: PAPEL, descricao: 'Papel A4', unidade: 'resma' });
    service = new MovimentacoesService(
      banco as unknown as PrismaService,
      {
        verificar: jest.fn().mockResolvedValue(undefined),
        estoquesVisiveis: jest.fn().mockReturnValue({}),
      } as unknown as PermissoesEstoqueService,
    );
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  // ---------------------------------------------------------------------
  // US-A — efeito das movimentações no saldo
  // ---------------------------------------------------------------------
  describe('efeito no saldo (US-A)', () => {
    it('CT-A-02: saldo 10, entrada de 5 → saldo passa a 15', async () => {
      // Técnica: partição (válida: saldo cresce) — Requisito: CA-A1 / ESCOPO 5.2-5.3
      banco.mov({
        tipo: 'ENTRADA',
        produtoId: PAPEL,
        estoqueId: A,
        quantidade: 10,
      });
      await service.registrarEntrada(
        A,
        { produtoId: PAPEL, quantidade: 5 },
        usuario,
      );
      expect(await saldo(A)).toBe(15);
    });

    it('CT-A-14: saldo 10, saída de 10 → aceita e saldo final 0', async () => {
      // Técnica: valor-limite (Q = S) — Requisito: CA-A4 / ESCOPO 5.2
      banco.mov({
        tipo: 'ENTRADA',
        produtoId: PAPEL,
        estoqueId: A,
        quantidade: 10,
      });
      await service.registrarSaida(
        A,
        { produtoId: PAPEL, quantidade: 10 },
        usuario,
      );
      expect(await saldo(A)).toBe(0);
    });

    it('CT-A-15: saldo 10, saída de 11 → 409 e nada gravado', async () => {
      // Técnica: valor-limite (Q = S + 1) — Requisito: CA-A4 / ESCOPO 5.2
      banco.mov({
        tipo: 'ENTRADA',
        produtoId: PAPEL,
        estoqueId: A,
        quantidade: 10,
      });
      await expect(
        service.registrarSaida(
          A,
          { produtoId: PAPEL, quantidade: 11 },
          usuario,
        ),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(banco.movimentacoes).toHaveLength(1);
      expect(await saldo(A)).toBe(10);
    });

    it('CT-A-19: contagem igual ao saldo grava AJUSTE_CONTAGEM com diferença 0 e mantém o saldo', async () => {
      // Técnica: valor-limite (C = S) — Requisito: CA-A5 / RF13
      banco.mov({
        tipo: 'ENTRADA',
        produtoId: PAPEL,
        estoqueId: A,
        quantidade: 10,
      });
      await service.registrarContagem(
        A,
        { produtoId: PAPEL, quantidadeContada: 10 },
        usuario,
      );
      expect(banco.movimentacoes.at(-1)).toMatchObject({
        tipo: 'AJUSTE_CONTAGEM',
        quantidade: 0,
        quantidadeContada: 10,
      });
      expect(await saldo(A)).toBe(10);
    });

    it('CT-A-17: depois de uma contagem 13 com saldo 10, o saldo passa a 13', async () => {
      // Técnica: partição (C > S) — Requisito: CA-A5 / RF13
      banco.mov({
        tipo: 'ENTRADA',
        produtoId: PAPEL,
        estoqueId: A,
        quantidade: 10,
      });
      await service.registrarContagem(
        A,
        { produtoId: PAPEL, quantidadeContada: 13 },
        usuario,
      );
      expect(await saldo(A)).toBe(13);
    });

    it('CT-A-22: transferência de 4 com saldo 10 → origem 6 e destino 4', async () => {
      // Técnica: partição (válida: destino diferente e ativo) — Requisito: CA-A6 / ESCOPO 5.3
      banco.mov({
        tipo: 'ENTRADA',
        produtoId: PAPEL,
        estoqueId: A,
        quantidade: 10,
      });
      await service.registrarTransferencia(
        A,
        { produtoId: PAPEL, quantidade: 4, estoqueDestinoId: B },
        usuario,
      );
      expect(await saldo(A)).toBe(6);
      expect(await saldo(B)).toBe(4);
    });

    it('CT-A-25: transferir exatamente o saldo zera a origem', async () => {
      // Técnica: valor-limite (Q = S) — Requisito: CA-A7 / ESCOPO 5.2
      banco.mov({
        tipo: 'ENTRADA',
        produtoId: PAPEL,
        estoqueId: A,
        quantidade: 10,
      });
      await service.registrarTransferencia(
        A,
        { produtoId: PAPEL, quantidade: 10, estoqueDestinoId: B },
        usuario,
      );
      expect(await saldo(A)).toBe(0);
      expect(await saldo(B)).toBe(10);
    });
  });

  // ---------------------------------------------------------------------
  // US-B — estorno
  // ---------------------------------------------------------------------
  describe('estorno (US-B)', () => {
    it('CT-B-01: o estorno referencia a original e ela continua gravada igual', async () => {
      // Técnica: critério — Requisito: CA-B1 / ESCOPO 5.2
      const entrada = banco.mov({
        tipo: 'ENTRADA',
        produtoId: PAPEL,
        estoqueId: A,
        quantidade: 10,
      });
      const copia = { ...entrada };
      await service.estornar(
        A,
        entrada.id,
        { motivo: 'Digitado errado' },
        usuario,
      );
      expect(banco.movimentacoes).toHaveLength(2);
      expect(banco.movimentacoes[0]).toEqual(copia);
      expect(banco.movimentacoes[1]).toMatchObject({
        tipo: 'ESTORNO',
        movimentacaoEstornadaId: entrada.id,
        quantidade: 10,
        observacao: 'Digitado errado',
      });
    });

    it('CT-B-05: entrada 10 e saída 3 estornada → saldo 10', async () => {
      // Técnica: partição (válida: estornada não conta) — Requisito: CA-B2 / ESCOPO 5.2
      banco.mov({
        tipo: 'ENTRADA',
        produtoId: PAPEL,
        estoqueId: A,
        quantidade: 10,
      });
      const saida = banco.mov({
        tipo: 'SAIDA',
        produtoId: PAPEL,
        estoqueId: A,
        quantidade: 3,
      });
      expect(await saldo(A)).toBe(7);
      await service.estornar(A, saida.id, { motivo: 'Duplicada' }, usuario);
      expect(await saldo(A)).toBe(10);
    });

    it('CT-B-03: estornar transferência com saldo suficiente no destino devolve à origem', async () => {
      // Técnica: partição (válida: transferência) — Requisito: CA-B1 / ESCOPO 5.2
      banco.mov({
        tipo: 'ENTRADA',
        produtoId: PAPEL,
        estoqueId: A,
        quantidade: 10,
      });
      const transf = banco.mov({
        tipo: 'TRANSFERENCIA',
        produtoId: PAPEL,
        estoqueId: A,
        estoqueDestinoId: B,
        quantidade: 5,
      });
      await service.estornar(
        A,
        transf.id,
        { motivo: 'Destino errado' },
        usuario,
      );
      expect(await saldo(A)).toBe(10);
      expect(await saldo(B)).toBe(0);
    });

    it('CT-B-09: transferência de 5 com destino em 4 → estorno recusado (409)', async () => {
      // Técnica: valor-limite (saldo do destino = quantidade − 1) — Requisito: CA-B4 / ESCOPO 5.2
      banco.mov({
        tipo: 'ENTRADA',
        produtoId: PAPEL,
        estoqueId: A,
        quantidade: 10,
      });
      const transf = banco.mov({
        tipo: 'TRANSFERENCIA',
        produtoId: PAPEL,
        estoqueId: A,
        estoqueDestinoId: B,
        quantidade: 5,
      });
      banco.mov({
        tipo: 'SAIDA',
        produtoId: PAPEL,
        estoqueId: B,
        quantidade: 1,
      });
      await expect(
        service.estornar(A, transf.id, { motivo: 'Erro' }, usuario),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(await saldo(B)).toBe(4);
    });

    it('CT-B-09 (outro lado): destino com saldo igual à quantidade → estorno aceito', async () => {
      // Técnica: valor-limite (saldo do destino = quantidade) — Requisito: CA-B4 / ESCOPO 5.2
      banco.mov({
        tipo: 'ENTRADA',
        produtoId: PAPEL,
        estoqueId: A,
        quantidade: 10,
      });
      const transf = banco.mov({
        tipo: 'TRANSFERENCIA',
        produtoId: PAPEL,
        estoqueId: A,
        estoqueDestinoId: B,
        quantidade: 5,
      });
      await expect(
        service.estornar(A, transf.id, { motivo: 'Erro' }, usuario),
      ).resolves.toMatchObject({ tipo: 'ESTORNO' });
    });

    it('CT-B-07/08: entrada 10 → com saldo 10 o estorno vai a 0; com saldo 9 é recusado', async () => {
      // Técnica: valor-limite (saldo = quantidade | quantidade − 1) — Requisito: CA-B4 / ESCOPO 5.2
      const e1 = banco.mov({
        tipo: 'ENTRADA',
        produtoId: PAPEL,
        estoqueId: A,
        quantidade: 10,
      });
      await service.estornar(A, e1.id, { motivo: 'Erro' }, usuario);
      expect(await saldo(A)).toBe(0);

      const e2 = banco.mov({
        tipo: 'ENTRADA',
        produtoId: PAPEL,
        estoqueId: A,
        quantidade: 10,
      });
      banco.mov({
        tipo: 'SAIDA',
        produtoId: PAPEL,
        estoqueId: A,
        quantidade: 1,
      });
      await expect(
        service.estornar(A, e2.id, { motivo: 'Erro' }, usuario),
      ).rejects.toBeInstanceOf(ConflictException);
    });

    it('CT-B-06: o segundo estorno da mesma movimentação é recusado (409)', async () => {
      // Técnica: partição (inválida: já estornada) — Requisito: CA-B3
      banco.mov({
        tipo: 'ENTRADA',
        produtoId: PAPEL,
        estoqueId: A,
        quantidade: 10,
      });
      const saida = banco.mov({
        tipo: 'SAIDA',
        produtoId: PAPEL,
        estoqueId: A,
        quantidade: 3,
      });
      await service.estornar(A, saida.id, { motivo: 'Erro' }, usuario);
      await expect(
        service.estornar(A, saida.id, { motivo: 'Erro' }, usuario),
      ).rejects.toBeInstanceOf(ConflictException);
    });

    it('CT-B-14: entrada seguida de contagem → estorno da entrada recusado (409)', async () => {
      // Técnica: partição (inválida: contagem posterior) — Requisito: CA-B6 (dúvida nº 3)
      const entrada = banco.mov({
        tipo: 'ENTRADA',
        produtoId: PAPEL,
        estoqueId: A,
        quantidade: 10,
      });
      banco.mov({
        tipo: 'AJUSTE_CONTAGEM',
        produtoId: PAPEL,
        estoqueId: A,
        quantidade: 0,
        quantidadeContada: 10,
      });
      await expect(
        service.estornar(A, entrada.id, { motivo: 'Erro' }, usuario),
      ).rejects.toBeInstanceOf(ConflictException);
    });

    it('CT-B-15: contagem seguida de entrada → estorno da entrada aceito', async () => {
      // Técnica: partição (válida: contagem só antes) — Requisito: CA-B6 (dúvida nº 3)
      banco.mov({
        tipo: 'AJUSTE_CONTAGEM',
        produtoId: PAPEL,
        estoqueId: A,
        quantidade: 4,
        quantidadeContada: 4,
      });
      const entrada = banco.mov({
        tipo: 'ENTRADA',
        produtoId: PAPEL,
        estoqueId: A,
        quantidade: 10,
      });
      await service.estornar(A, entrada.id, { motivo: 'Erro' }, usuario);
      expect(await saldo(A)).toBe(4);
    });

    it('CT-B-04: movimentação de outro estoque → 404', async () => {
      // Técnica: partição (inválida: de outro estoque) — Requisito: CA-B1
      const entradaEmB = banco.mov({
        tipo: 'ENTRADA',
        produtoId: PAPEL,
        estoqueId: B,
        quantidade: 10,
      });
      await expect(
        service.estornar(A, entradaEmB.id, { motivo: 'Erro' }, usuario),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('CT-B-16 [DTO]: motivo vazio ou só com espaços é inválido', async () => {
      // Técnica: partição (inválida: motivo em branco) — Requisito: CA-B7 (dúvida nº 4)
      for (const motivo of ['', '   ']) {
        const dto = plainToInstance(EstornarMovimentacaoDto, { motivo });
        expect(await validate(dto)).not.toHaveLength(0);
      }
      const ok = plainToInstance(EstornarMovimentacaoDto, { motivo: 'Erro' });
      expect(await validate(ok)).toHaveLength(0);
    });
  });

  // ---------------------------------------------------------------------
  // US-F — saldo por estoque
  // ---------------------------------------------------------------------
  describe('saldo por estoque (US-F)', () => {
    it('CT-F-01: entrada 20, saída 5, transf. enviada 3, recebida 4, ajuste −2 → 14', async () => {
      // Técnica: critério (fórmula) — Requisito: CA-F1 / ESCOPO 5.2
      banco.mov({
        tipo: 'ENTRADA',
        produtoId: PAPEL,
        estoqueId: A,
        quantidade: 20,
      });
      banco.mov({
        tipo: 'SAIDA',
        produtoId: PAPEL,
        estoqueId: A,
        quantidade: 5,
      });
      banco.mov({
        tipo: 'TRANSFERENCIA',
        produtoId: PAPEL,
        estoqueId: A,
        estoqueDestinoId: B,
        quantidade: 3,
      });
      banco.mov({
        tipo: 'TRANSFERENCIA',
        produtoId: PAPEL,
        estoqueId: B,
        estoqueDestinoId: A,
        quantidade: 4,
      });
      banco.mov({
        tipo: 'AJUSTE_CONTAGEM',
        produtoId: PAPEL,
        estoqueId: A,
        quantidade: -2,
        quantidadeContada: 14,
      });
      expect(await saldo(A)).toBe(14);
    });

    it('CT-F-02: entrada 20 e saída 5 estornada → saldo 20', async () => {
      // Técnica: partição (válida: estornada ignorada) — Requisito: CA-F1 / ESCOPO 5.2
      banco.mov({
        tipo: 'ENTRADA',
        produtoId: PAPEL,
        estoqueId: A,
        quantidade: 20,
      });
      const saida = banco.mov({
        tipo: 'SAIDA',
        produtoId: PAPEL,
        estoqueId: A,
        quantidade: 5,
      });
      banco.mov({
        tipo: 'ESTORNO',
        produtoId: PAPEL,
        estoqueId: A,
        quantidade: 5,
        movimentacaoEstornadaId: saida.id,
      });
      expect(await saldo(A)).toBe(20);
    });

    it('CT-F-03: entrada 10 e BAIXA 4 → saldo 6', async () => {
      // Técnica: partição (válida: baixa de consumo) — Requisito: CA-F1 / ESCOPO 5.2
      banco.mov({
        tipo: 'ENTRADA',
        produtoId: PAPEL,
        estoqueId: A,
        quantidade: 10,
      });
      banco.mov({
        tipo: 'BAIXA',
        produtoId: PAPEL,
        estoqueId: A,
        quantidade: 4,
      });
      expect(await saldo(A)).toBe(6);
    });

    it('CT-F-05: produto de consumo nunca movimentado → saldo 0 (não 404)', async () => {
      // Técnica: partição (válida: nenhuma movimentação) — Requisito: CA-F2
      await expect(
        service.buscarSaldo(A, PAPEL, usuario),
      ).resolves.toMatchObject({ saldo: 0 });
    });

    it('CT-F-06: entrada 10 no estoque A → saldo 0 no estoque B', async () => {
      // Técnica: partição (válida: isolamento por estoque) — Requisito: CA-F3 / RF09
      banco.mov({
        tipo: 'ENTRADA',
        produtoId: PAPEL,
        estoqueId: A,
        quantidade: 10,
      });
      expect(await saldo(A)).toBe(10);
      expect(await saldo(B)).toBe(0);
    });

    it('CT-F-07: saldo de produto PATRIMONIAL = quantidade de bens no estoque (defeito S-01)', async () => {
      // Técnica: partição (válida: produto PATRIMONIAL) — Requisito: CA-F4 / ESCOPO 5.2.
      // O total e as situações vêm dos bens, sem somar as movimentações.
      banco.addProduto({
        id: 20,
        descricao: 'Notebook',
        tipoControle: 'PATRIMONIAL',
      });
      banco.bens.push(
        { id: 1, produtoId: 20, estoqueId: A, situacao: 'DISPONIVEL' },
        { id: 2, produtoId: 20, estoqueId: A, situacao: 'DISPONIVEL' },
        { id: 3, produtoId: 20, estoqueId: A, situacao: 'EMPRESTADO' },
        { id: 4, produtoId: 20, estoqueId: B, situacao: 'DISPONIVEL' },
      );
      await expect(service.buscarSaldo(A, 20, usuario)).resolves.toMatchObject({
        saldo: 3,
        porSituacao: { DISPONIVEL: 2, EMPRESTADO: 1 },
      });
    });

    it('inclui patrimônio na listagem e respeita a busca e o estoque', async () => {
      banco.addProduto({
        id: 20,
        descricao: 'Notebook',
        tipoControle: 'PATRIMONIAL',
      });
      banco.addProduto({
        id: 21,
        descricao: 'Projetor',
        tipoControle: 'PATRIMONIAL',
      });
      banco.bens.push(
        { id: 1, produtoId: 20, estoqueId: A, situacao: 'DISPONIVEL' },
        { id: 2, produtoId: 21, estoqueId: B, situacao: 'EM_USO' },
      );
      expect(await service.listarSaldos(A, {}, usuario)).toEqual([
        expect.objectContaining({
          produto: expect.objectContaining({ id: 20 }),
          saldo: 1,
        }),
      ]);
      expect(
        await service.listarSaldos(A, { busca: 'projetor' }, usuario),
      ).toEqual([]);
      expect(
        await service.listarSaldos(A, { categoriaId: 99 }, usuario),
      ).toEqual([]);
    });
  });

  // ---------------------------------------------------------------------
  // US-E — alerta de estoque baixo e etiqueta "Baixo"
  // ---------------------------------------------------------------------
  describe('alerta de estoque baixo (US-E)', () => {
    const ids = async () =>
      (await service.listarAlertasVisiveis(usuario)).map((a) => [
        a.estoque.id,
        a.produto.id,
      ]);

    it('CT-E-01: mínimo 10 e saldo 9 → em alerta, falta 1', async () => {
      // Técnica: valor-limite (saldo = mínimo − 1) — Requisito: CA-E1 / ESCOPO 5.6
      banco.addMinimo({ produtoId: PAPEL, estoqueId: A, quantidadeMinima: 10 });
      banco.mov({
        tipo: 'ENTRADA',
        produtoId: PAPEL,
        estoqueId: A,
        quantidade: 9,
      });
      const [alerta] = await service.listarAlertas(A, usuario);
      expect(alerta).toMatchObject({
        saldo: 9,
        quantidadeMinima: 10,
        falta: 1,
      });
    });

    it('CT-E-04: mínimo 10 e saldo 50 → fora do alerta', async () => {
      // Técnica: partição (válida: bem acima) — Requisito: CA-E1 / ESCOPO 5.6
      banco.addMinimo({ produtoId: PAPEL, estoqueId: A, quantidadeMinima: 10 });
      banco.mov({
        tipo: 'ENTRADA',
        produtoId: PAPEL,
        estoqueId: A,
        quantidade: 50,
      });
      expect(await service.listarAlertas(A, usuario)).toEqual([]);
    });

    it('CT-E-05: mínimo 0 → saldo 0 em alerta; saldo 1 fora', async () => {
      // Técnica: valor-limite (mínimo 0) — Requisito: CA-E1 / ESCOPO 5.6 (≤)
      banco.addMinimo({ produtoId: PAPEL, estoqueId: A, quantidadeMinima: 0 });
      expect(await service.listarAlertas(A, usuario)).toHaveLength(1);
      banco.mov({
        tipo: 'ENTRADA',
        produtoId: PAPEL,
        estoqueId: A,
        quantidade: 1,
      });
      expect(await service.listarAlertas(A, usuario)).toHaveLength(0);
    });

    it('CT-E-06: mínimo 10 em A (saldo 5) e em B (saldo 20) → alerta só em A', async () => {
      // Técnica: partição (válida: mesmo produto, estoques diferentes) — Requisito: CA-E2 / RF14
      banco.addMinimo({ produtoId: PAPEL, estoqueId: A, quantidadeMinima: 10 });
      banco.addMinimo({ produtoId: PAPEL, estoqueId: B, quantidadeMinima: 10 });
      banco.mov({
        tipo: 'ENTRADA',
        produtoId: PAPEL,
        estoqueId: A,
        quantidade: 5,
      });
      banco.mov({
        tipo: 'ENTRADA',
        produtoId: PAPEL,
        estoqueId: B,
        quantidade: 20,
      });
      expect(await ids()).toEqual([[A, PAPEL]]);
    });

    it('CT-E-07: produto com saldo 0 e sem mínimo → não aparece no alerta', async () => {
      // Técnica: partição (inválida: sem mínimo) — Requisito: CA-E3 / ESCOPO 5.6
      banco.addProduto({ id: 6, descricao: 'Café' });
      banco.addMinimo({ produtoId: 6, estoqueId: A, quantidadeMinima: 1 });
      expect(await ids()).toEqual([[A, 6]]);
    });

    it('CT-E-08: mínimo 5 e nenhuma movimentação → em alerta com saldo 0', async () => {
      // Técnica: partição (válida: nunca movimentado) — Requisito: CA-E4
      banco.addMinimo({ produtoId: PAPEL, estoqueId: A, quantidadeMinima: 5 });
      const [alerta] = await service.listarAlertas(A, usuario);
      expect(alerta).toMatchObject({ saldo: 0, falta: 5 });
    });

    it('alertas vêm ordenados pela maior falta', async () => {
      // Técnica: critério — Requisito: ESCOPO 5.6 (lista de alertas no dashboard)
      banco.addProduto({ id: 6, descricao: 'Café' });
      banco.addMinimo({ produtoId: PAPEL, estoqueId: A, quantidadeMinima: 3 });
      banco.addMinimo({ produtoId: 6, estoqueId: A, quantidadeMinima: 8 });
      banco.addMinimo({ produtoId: 6, estoqueId: B, quantidadeMinima: 8 });
      expect(await ids()).toEqual([
        [A, 6],
        [B, 6],
        [A, PAPEL],
      ]);
    });

    it('CT-E-09/10/11: etiqueta "Baixo" na listagem de saldos (= mínimo, mínimo + 1, sem mínimo)', async () => {
      // Técnica: valor-limite (saldo = mínimo | mínimo + 1) e partição (sem mínimo) — Requisito: CA-E5 / ESCOPO 5.6
      banco.addProduto({ id: 6, descricao: 'Café' });
      banco.addProduto({ id: 7, descricao: 'Grampo' });
      banco.addMinimo({ produtoId: PAPEL, estoqueId: A, quantidadeMinima: 10 });
      banco.addMinimo({ produtoId: 6, estoqueId: A, quantidadeMinima: 10 });
      banco.mov({
        tipo: 'ENTRADA',
        produtoId: PAPEL,
        estoqueId: A,
        quantidade: 10,
      });
      banco.mov({
        tipo: 'ENTRADA',
        produtoId: 6,
        estoqueId: A,
        quantidade: 11,
      });
      banco.mov({ tipo: 'ENTRADA', produtoId: 7, estoqueId: A, quantidade: 1 });
      const linhas = await service.listarSaldos(A, {}, usuario);
      const porId = Object.fromEntries(linhas.map((l) => [l.produto.id, l]));
      expect(porId[PAPEL]).toMatchObject({
        estoqueBaixo: true,
        quantidadeMinima: 10,
      });
      expect(porId[6]).toMatchObject({
        estoqueBaixo: false,
        quantidadeMinima: 10,
      });
      expect(porId[7]).toMatchObject({
        estoqueBaixo: false,
        quantidadeMinima: null,
      });
    });

    it('listarSaldos filtra pela busca na descrição', async () => {
      // Técnica: partição (filtro informado × ausente) — Requisito: RF09 (consulta de saldo)
      banco.addProduto({ id: 6, descricao: 'Café 500g' });
      banco.mov({
        tipo: 'ENTRADA',
        produtoId: PAPEL,
        estoqueId: A,
        quantidade: 1,
      });
      banco.mov({ tipo: 'ENTRADA', produtoId: 6, estoqueId: A, quantidade: 1 });
      const linhas = await service.listarSaldos(
        A,
        { busca: ' café ' },
        usuario,
      );
      expect(linhas.map((l) => l.produto.id)).toEqual([6]);
    });
  });

  // ---------------------------------------------------------------------
  // Branches de concorrência (ESCOPO 5.2: operações em transação)
  // ---------------------------------------------------------------------
  describe('conflito de transação', () => {
    function falharTransacao(erro: Error) {
      banco.$transaction = () => Promise.reject(erro);
    }

    it('conflito de serialização do Prisma (P2034) vira 409', async () => {
      // Técnica: partição (erro de serialização) — Requisito: ESCOPO 5.2 (transação)
      falharTransacao(
        new Prisma.PrismaClientKnownRequestError('conflito', {
          code: 'P2034',
          clientVersion: 'teste',
        }),
      );
      await expect(
        service.registrarEntrada(
          A,
          { produtoId: PAPEL, quantidade: 1 },
          usuario,
        ),
      ).rejects.toBeInstanceOf(ConflictException);
    });

    it('conflito no COMMIT (DriverAdapterError) vira 409', async () => {
      // Técnica: partição (erro do driver) — Requisito: ESCOPO 5.2 (transação)
      const erro = new Error('write conflict');
      erro.name = 'DriverAdapterError';
      (erro as Error & { cause: unknown }).cause = {
        kind: 'TransactionWriteConflict',
      };
      falharTransacao(erro);
      await expect(
        service.registrarEntrada(
          A,
          { produtoId: PAPEL, quantidade: 1 },
          usuario,
        ),
      ).rejects.toBeInstanceOf(ConflictException);
    });

    it('outro erro do Prisma não é mascarado como conflito', async () => {
      // Técnica: partição (erro que não é conflito) — Requisito: ESCOPO 5.2
      falharTransacao(
        new Prisma.PrismaClientKnownRequestError('outro', {
          code: 'P2025',
          clientVersion: 'teste',
        }),
      );
      await expect(
        service.registrarEntrada(
          A,
          { produtoId: PAPEL, quantidade: 1 },
          usuario,
        ),
      ).rejects.toBeInstanceOf(Prisma.PrismaClientKnownRequestError);
    });

    it('erro qualquer no estorno é repassado', async () => {
      // Técnica: partição (erro que não é índice único) — Requisito: ESCOPO 5.2
      falharTransacao(new BadRequestException('x'));
      await expect(
        service.estornar(A, 1, { motivo: 'Erro' }, usuario),
      ).rejects.toBeInstanceOf(BadRequestException);
    });
  });
});
