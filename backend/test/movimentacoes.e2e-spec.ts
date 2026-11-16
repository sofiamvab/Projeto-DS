import { randomUUID } from 'node:crypto';
import { INestApplication, UnauthorizedException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { configurarApp } from '../src/app.setup';
import { DadosToken, TokenService } from '../src/modules/auth/token.service';
import { PrismaService } from '../src/prisma/prisma.service';

describe('Movimentações de consumo e saldo (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  const sufixo = randomUUID();
  const estoques: number[] = [];
  const categorias: number[] = [];
  const grupos: number[] = [];
  const usuarios: Record<string, number> = {};
  // Produtos de consumo comuns, de água mineral e um patrimonial.
  const produto: Record<
    | 'papel'
    | 'cafe'
    | 'agua'
    | 'clips'
    | 'grampo'
    | 'fita'
    | 'cola'
    | 'notebook',
    number
  > = {
    papel: 0,
    cafe: 0,
    agua: 0,
    clips: 0,
    grampo: 0,
    fita: 0,
    cola: 0,
    notebook: 0,
  };
  const perfis = ['admin', 'gestor-a', 'consulta-a', 'sem-grupo'];
  const identidades: Record<string, DadosToken> = Object.fromEntries(
    perfis.map((perfil) => [
      perfil,
      {
        keycloakId: `mov-e2e-${perfil}-${sufixo}`,
        username: `mov-e2e-${perfil}-${sufixo}`,
        nome: `Teste ${perfil}`,
        email: null,
        papeis: perfil === 'admin' ? ['admin'] : [],
      },
    ]),
  );
  type Saldo = { produto: { id: number }; saldo: number };
  type Pagina = {
    itens: { id: number; tipo: string; produto: { id: number } }[];
    total: number;
    pagina: number;
    limite: number;
  };

  const api = () => request(app.getHttpServer());
  const registrar = (
    perfil: string,
    tipo: 'entradas' | 'saidas' | 'contagens' | 'transferencias',
    estoqueId: number,
    corpo: object,
  ) =>
    api()
      .post(`/api/estoques/${estoqueId}/movimentacoes/${tipo}`)
      .auth(perfil, { type: 'bearer' })
      .send(corpo);
  const consultar = (perfil: string, caminho: string) =>
    api().get(caminho).auth(perfil, { type: 'bearer' });
  const saldo = async (estoqueId: number, produtoId: number) => {
    const resposta = await consultar(
      'admin',
      `/api/estoques/${estoqueId}/saldos/${produtoId}`,
    ).expect(200);
    return (resposta.body as Saldo).saldo;
  };

  beforeAll(async () => {
    const modulo = await Test.createTestingModule({ imports: [AppModule] })
      // Somente a validação externa do JWT é substituída. Autenticação,
      // sincronização de usuários, permissões e PostgreSQL continuam reais.
      .overrideProvider(TokenService)
      .useValue({
        autenticar: (authorization?: string) => {
          const perfil = authorization?.replace(/^Bearer /, '') ?? '';
          if (!identidades[perfil]) throw new UnauthorizedException();
          return Promise.resolve(identidades[perfil]);
        },
      })
      .compile();
    app = modulo.createNestApplication();
    configurarApp(app);
    await app.init();
    prisma = app.get(PrismaService);
    for (const perfil of perfis) {
      const resposta = await api()
        .get('/api/auth/eu')
        .auth(perfil, { type: 'bearer' })
        .expect(200);
      usuarios[perfil] = (resposta.body as { id: number }).id;
    }
    for (const rotulo of ['A', 'B']) {
      const estoque = await prisma.estoque.create({
        data: { nome: `Movimentações ${rotulo} ${sufixo}` },
      });
      estoques.push(estoque.id);
    }
    const expediente = await prisma.categoria.create({
      data: { nome: `Expediente ${sufixo}` },
    });
    categorias.push(expediente.id);
    // A regra da nota fiscal reconhece a categoria pelo nome, então ela não
    // leva o sufixo. Reaproveita a do banco de desenvolvimento, se existir, e
    // só a cria (e depois apaga) quando não existe.
    const aguaExistente = await prisma.categoria.findFirst({
      where: { nome: { equals: 'Água mineral', mode: 'insensitive' } },
    });
    const agua =
      aguaExistente ??
      (await prisma.categoria.create({ data: { nome: 'Água mineral' } }));
    if (!aguaExistente) categorias.push(agua.id);
    for (const [chave, descricao, categoriaId, tipoControle] of [
      ['papel', 'Papel A4', expediente.id, 'CONSUMO'],
      ['cafe', 'Café', expediente.id, 'CONSUMO'],
      ['agua', 'Galão 20L', agua.id, 'CONSUMO'],
      ['clips', 'Clips', expediente.id, 'CONSUMO'],
      ['grampo', 'Grampo', expediente.id, 'CONSUMO'],
      ['fita', 'Fita adesiva', expediente.id, 'CONSUMO'],
      ['cola', 'Cola', expediente.id, 'CONSUMO'],
      ['notebook', 'Notebook', expediente.id, 'PATRIMONIAL'],
    ] as const) {
      const criado = await prisma.produto.create({
        data: {
          descricao: `${descricao} ${sufixo}`,
          unidade: 'und',
          categoriaId,
          tipoControle,
        },
      });
      produto[chave] = criado.id;
    }
    for (const [nivel, membros] of [
      ['GERENCIAR', ['gestor-a']],
      ['CONSULTAR', ['consulta-a']],
    ] as const) {
      const grupo = await prisma.grupo.create({
        data: {
          nome: `Movimentações grupo ${grupos.length} ${sufixo}`,
          membros: {
            create: membros.map((perfil) => ({ usuarioId: usuarios[perfil] })),
          },
          permissoes: { create: { estoqueId: estoques[0], nivel } },
        },
      });
      grupos.push(grupo.id);
    }
  });

  afterAll(async () => {
    if (prisma) {
      await prisma.movimentacao.deleteMany({
        where: { produtoId: { in: Object.values(produto) } },
      });
      await prisma.estoqueMinimo.deleteMany({
        where: { produtoId: { in: Object.values(produto) } },
      });
      await prisma.produto.deleteMany({
        where: { id: { in: Object.values(produto) } },
      });
      await prisma.categoria.deleteMany({ where: { id: { in: categorias } } });
      await prisma.grupo.deleteMany({ where: { id: { in: grupos } } });
      await prisma.estoque.deleteMany({ where: { id: { in: estoques } } });
      await prisma.usuario.deleteMany({
        where: { id: { in: Object.values(usuarios) } },
      });
    }
    await app?.close();
  });

  it('todas as rotas exigem autenticação', async () => {
    const base = `/api/estoques/${estoques[0]}`;
    await api().get(`${base}/movimentacoes`).expect(401);
    await api().get(`${base}/saldos`).expect(401);
    await api().get(`${base}/saldos/${produto.papel}`).expect(401);
    await api()
      .post(`${base}/movimentacoes/entradas`)
      .send({ produtoId: produto.papel, quantidade: 1 })
      .expect(401);
    await api()
      .post(`${base}/movimentacoes/saidas`)
      .send({ produtoId: produto.papel, quantidade: 1 })
      .expect(401);
  });

  it('registra entrada e saída, e o saldo é calculado a partir delas', async () => {
    const entrada = await registrar('gestor-a', 'entradas', estoques[0], {
      produtoId: produto.papel,
      quantidade: 20,
      observacao: '  Compra  ',
    }).expect(201);
    expect(entrada.body).toMatchObject({
      tipo: 'ENTRADA',
      quantidade: 20,
      usuarioId: usuarios['gestor-a'],
      observacao: 'Compra',
      produto: { id: produto.papel },
    });
    await registrar('gestor-a', 'saidas', estoques[0], {
      produtoId: produto.papel,
      quantidade: 8,
    }).expect(201);
    expect(await saldo(estoques[0], produto.papel)).toBe(12);
    // Mesmo produto em outro estoque tem saldo próprio.
    expect(await saldo(estoques[1], produto.papel)).toBe(0);
  });

  it('recusa saída maior que o saldo e permite zerar', async () => {
    await registrar('gestor-a', 'entradas', estoques[0], {
      produtoId: produto.cafe,
      quantidade: 3,
    }).expect(201);
    const recusa = await registrar('gestor-a', 'saidas', estoques[0], {
      produtoId: produto.cafe,
      quantidade: 4,
    }).expect(409);
    expect((recusa.body as { message: string }).message).toBe(
      'Saldo insuficiente: há 3 und neste estoque.',
    );
    await registrar('gestor-a', 'saidas', estoques[0], {
      produtoId: produto.cafe,
      quantidade: 3,
    }).expect(201);
    expect(await saldo(estoques[0], produto.cafe)).toBe(0);
  });

  it('saídas simultâneas nunca deixam o saldo negativo', async () => {
    await registrar('admin', 'entradas', estoques[1], {
      produtoId: produto.cafe,
      quantidade: 10,
    }).expect(201);
    const respostas = await Promise.all(
      Array.from({ length: 6 }, () =>
        registrar('admin', 'saidas', estoques[1], {
          produtoId: produto.cafe,
          quantidade: 3,
        }),
      ),
    );
    const aceitas = respostas.filter((r) => r.status === 201).length;
    expect(respostas.every((r) => [201, 409].includes(r.status))).toBe(true);
    expect(aceitas).toBeGreaterThanOrEqual(1);
    expect(aceitas).toBeLessThanOrEqual(3);
    expect(await saldo(estoques[1], produto.cafe)).toBe(10 - 3 * aceitas);
  });

  it('respeita a permissão por estoque', async () => {
    const corpo = { produtoId: produto.papel, quantidade: 1 };
    await registrar('consulta-a', 'entradas', estoques[0], corpo).expect(403);
    await registrar('consulta-a', 'saidas', estoques[0], corpo).expect(403);
    await registrar('gestor-a', 'entradas', estoques[1], corpo).expect(404);
    await registrar('sem-grupo', 'entradas', estoques[0], corpo).expect(404);

    await consultar('consulta-a', `/api/estoques/${estoques[0]}/saldos`).expect(
      200,
    );
    await consultar(
      'consulta-a',
      `/api/estoques/${estoques[0]}/movimentacoes`,
    ).expect(200);
    await consultar('consulta-a', `/api/estoques/${estoques[1]}/saldos`).expect(
      404,
    );
    await consultar(
      'sem-grupo',
      `/api/estoques/${estoques[0]}/movimentacoes`,
    ).expect(404);
    await consultar('admin', '/api/estoques/2147483647/saldos').expect(404);
  });

  it('exige nota fiscal e fornecedor na categoria Água mineral', async () => {
    await registrar('gestor-a', 'entradas', estoques[0], {
      produtoId: produto.agua,
      quantidade: 10,
      notaFiscal: '123',
    }).expect(400);
    await registrar('gestor-a', 'entradas', estoques[0], {
      produtoId: produto.agua,
      quantidade: 10,
      notaFiscal: '123',
      fornecedor: 'Distribuidora',
    }).expect(201);
    // A saída de água não pede nota.
    await registrar('gestor-a', 'saidas', estoques[0], {
      produtoId: produto.agua,
      quantidade: 2,
    }).expect(201);
  });

  it('recusa produto patrimonial, dados inválidos e data no futuro', async () => {
    await registrar('admin', 'entradas', estoques[0], {
      produtoId: produto.notebook,
      quantidade: 1,
    }).expect(400);
    const patrimonial = await consultar(
      'admin',
      `/api/estoques/${estoques[0]}/saldos/${produto.notebook}`,
    ).expect(200);
    expect(patrimonial.body).toMatchObject({
      saldo: 0,
      porSituacao: { DISPONIVEL: 0 },
    });
    for (const corpo of [
      { produtoId: produto.papel, quantidade: 0 },
      { produtoId: produto.papel, quantidade: 1.5 },
      { produtoId: produto.papel, quantidade: '1' },
      { produtoId: produto.papel, quantidade: 1, extra: true },
      { produtoId: produto.papel, quantidade: 1, dataHora: 'ontem' },
      // Nota fiscal não faz parte da saída.
      { produtoId: produto.papel, quantidade: 1, notaFiscal: '1' },
    ]) {
      await registrar('admin', 'saidas', estoques[0], corpo).expect(400);
    }
    await registrar('admin', 'entradas', estoques[0], {
      produtoId: produto.papel,
      quantidade: 1,
      dataHora: new Date(Date.now() + 3_600_000).toISOString(),
    }).expect(400);
    await registrar('admin', 'entradas', estoques[0], {
      produtoId: 2147483647,
      quantidade: 1,
    }).expect(404);
  });

  it('lista saldos e histórico, incluindo transferências recebidas', async () => {
    await registrar('admin', 'transferencias', estoques[0], {
      produtoId: produto.papel,
      estoqueDestinoId: estoques[1],
      quantidade: 5,
      dataHora: '2026-09-15T12:00:00-03:00',
    }).expect(201);
    expect(await saldo(estoques[0], produto.papel)).toBe(7);
    expect(await saldo(estoques[1], produto.papel)).toBe(5);

    const saldos = await consultar(
      'consulta-a',
      `/api/estoques/${estoques[0]}/saldos?busca=${sufixo}`,
    ).expect(200);
    expect(
      (saldos.body as Saldo[]).map((s) => [s.produto.id, s.saldo]),
    ).toEqual([
      [produto.cafe, 0],
      [produto.agua, 8],
      [produto.papel, 7],
    ]);

    const recebidas = await consultar(
      'admin',
      `/api/estoques/${estoques[1]}/movimentacoes?produtoId=${produto.papel}`,
    ).expect(200);
    expect((recebidas.body as Pagina).itens).toEqual([
      expect.objectContaining({ tipo: 'TRANSFERENCIA' }),
    ]);

    const setembro = await consultar(
      'admin',
      `/api/estoques/${estoques[0]}/movimentacoes?de=2026-09-15&ate=2026-09-15`,
    ).expect(200);
    expect((setembro.body as Pagina).total).toBe(1);

    const pagina = await consultar(
      'admin',
      `/api/estoques/${estoques[0]}/movimentacoes?tipo=ENTRADA&limite=2&pagina=1`,
    ).expect(200);
    expect(pagina.body).toMatchObject({ total: 3, pagina: 1, limite: 2 });
    expect((pagina.body as Pagina).itens).toHaveLength(2);

    for (const consulta of [
      'de=15/09/2026',
      'de=2026-02-30',
      'de=2026-09-16&ate=2026-09-15',
      'limite=201',
      'tipo=QUALQUER',
    ]) {
      await consultar(
        'admin',
        `/api/estoques/${estoques[0]}/movimentacoes?${consulta}`,
      ).expect(400);
    }
  });

  it('contagem grava o contado e a diferença, e o saldo passa a ser o contado', async () => {
    await registrar('gestor-a', 'entradas', estoques[0], {
      produtoId: produto.clips,
      quantidade: 20,
    }).expect(201);
    const falta = await registrar('gestor-a', 'contagens', estoques[0], {
      produtoId: produto.clips,
      quantidadeContada: 17,
      observacao: 'Conferência mensal',
    }).expect(201);
    expect(falta.body).toMatchObject({
      tipo: 'AJUSTE_CONTAGEM',
      quantidade: -3,
      quantidadeContada: 17,
      usuarioId: usuarios['gestor-a'],
    });
    expect(await saldo(estoques[0], produto.clips)).toBe(17);

    // Contagem sem diferença também fica registrada.
    const igual = await registrar('gestor-a', 'contagens', estoques[0], {
      produtoId: produto.clips,
      quantidadeContada: 17,
    }).expect(201);
    expect(igual.body).toMatchObject({ quantidade: 0, quantidadeContada: 17 });

    await registrar('gestor-a', 'contagens', estoques[0], {
      produtoId: produto.clips,
      quantidadeContada: 0,
    }).expect(201);
    expect(await saldo(estoques[0], produto.clips)).toBe(0);

    const contagens = await consultar(
      'consulta-a',
      `/api/estoques/${estoques[0]}/movimentacoes?tipo=AJUSTE_CONTAGEM&produtoId=${produto.clips}`,
    ).expect(200);
    expect((contagens.body as Pagina).total).toBe(3);
  });

  it('contagem recusa data, quantidade negativa e quem só consulta', async () => {
    for (const corpo of [
      { produtoId: produto.clips, quantidadeContada: -1 },
      { produtoId: produto.clips, quantidadeContada: 1.5 },
      { produtoId: produto.clips },
      {
        produtoId: produto.clips,
        quantidadeContada: 1,
        dataHora: '2026-10-01T10:00:00-03:00',
      },
    ]) {
      await registrar('admin', 'contagens', estoques[0], corpo).expect(400);
    }
    await registrar('consulta-a', 'contagens', estoques[0], {
      produtoId: produto.clips,
      quantidadeContada: 1,
    }).expect(403);
    await registrar('admin', 'contagens', estoques[0], {
      produtoId: produto.notebook,
      quantidadeContada: 1,
    }).expect(400);
  });

  it('transferência move o saldo entre estoques com permissão só na origem', async () => {
    await registrar('gestor-a', 'entradas', estoques[0], {
      produtoId: produto.clips,
      quantidade: 10,
    }).expect(201);
    // gestor-a não tem acesso ao estoque B, mas pode enviar para ele.
    const transferencia = await registrar(
      'gestor-a',
      'transferencias',
      estoques[0],
      {
        produtoId: produto.clips,
        estoqueDestinoId: estoques[1],
        quantidade: 4,
      },
    ).expect(201);
    expect(transferencia.body).toMatchObject({
      tipo: 'TRANSFERENCIA',
      estoqueId: estoques[0],
      estoqueDestinoId: estoques[1],
      quantidade: 4,
      estoqueDestino: { id: estoques[1] },
    });
    expect(await saldo(estoques[0], produto.clips)).toBe(6);
    expect(await saldo(estoques[1], produto.clips)).toBe(4);
    // Mas não pode tirar do estoque B.
    await registrar('gestor-a', 'transferencias', estoques[1], {
      produtoId: produto.clips,
      estoqueDestinoId: estoques[0],
      quantidade: 1,
    }).expect(404);

    await registrar('gestor-a', 'transferencias', estoques[0], {
      produtoId: produto.clips,
      estoqueDestinoId: estoques[1],
      quantidade: 7,
    }).expect(409);
    await registrar('consulta-a', 'transferencias', estoques[0], {
      produtoId: produto.clips,
      estoqueDestinoId: estoques[1],
      quantidade: 1,
    }).expect(403);
    await registrar('gestor-a', 'transferencias', estoques[0], {
      produtoId: produto.clips,
      estoqueDestinoId: estoques[0],
      quantidade: 1,
    }).expect(400);
    await registrar('gestor-a', 'transferencias', estoques[0], {
      produtoId: produto.clips,
      estoqueDestinoId: 2147483647,
      quantidade: 1,
    }).expect(404);
    await registrar('gestor-a', 'transferencias', estoques[0], {
      produtoId: produto.clips,
      quantidade: 1,
    }).expect(400);
    expect(await saldo(estoques[0], produto.clips)).toBe(6);
  });

  it('transferência para estoque desativado é recusada', async () => {
    await prisma.estoque.update({
      where: { id: estoques[1] },
      data: { ativo: false },
    });
    try {
      const recusa = await registrar('admin', 'transferencias', estoques[0], {
        produtoId: produto.clips,
        estoqueDestinoId: estoques[1],
        quantidade: 1,
      }).expect(400);
      expect((recusa.body as { message: string }).message).toBe(
        'Estoque de destino desativado não recebe movimentações.',
      );
    } finally {
      await prisma.estoque.update({
        where: { id: estoques[1] },
        data: { ativo: true },
      });
    }
  });

  describe('estorno', () => {
    type Movimentacao = {
      id: number;
      tipo: string;
      estorno: { id: number } | null;
      movimentacaoEstornada: { id: number } | null;
    };
    const estornar = (
      perfil: string,
      estoqueId: number,
      movimentacaoId: number,
      corpo: object = { motivo: 'Digitado errado' },
    ) =>
      api()
        .post(
          `/api/estoques/${estoqueId}/movimentacoes/${movimentacaoId}/estorno`,
        )
        .auth(perfil, { type: 'bearer' })
        .send(corpo);
    const historico = async (estoqueId: number) => {
      const resposta = await consultar(
        'admin',
        `/api/estoques/${estoqueId}/movimentacoes?produtoId=${produto.grampo}&limite=200`,
      ).expect(200);
      return (resposta.body as { itens: Movimentacao[] }).itens;
    };
    const idDe = (resposta: { body: unknown }) =>
      (resposta.body as { id: number }).id;
    const ids: Record<string, number> = {};

    beforeAll(async () => {
      for (const [chave, tipo, quantidade] of [
        ['entrada', 'entradas', 10],
        ['saida', 'saidas', 3],
      ] as const) {
        const resposta = await registrar('gestor-a', tipo, estoques[0], {
          produtoId: produto.grampo,
          quantidade,
        }).expect(201);
        ids[chave] = idDe(resposta);
      }
    });

    it('desfaz a saída sem alterar a original e marca no histórico', async () => {
      expect(await saldo(estoques[0], produto.grampo)).toBe(7);
      const estorno = await estornar('gestor-a', estoques[0], ids.saida, {
        motivo: '  Saída lançada no produto errado  ',
      }).expect(201);
      expect(estorno.body).toMatchObject({
        tipo: 'ESTORNO',
        quantidade: 3,
        usuarioId: usuarios['gestor-a'],
        observacao: 'Saída lançada no produto errado',
        movimentacaoEstornada: { id: ids.saida, tipo: 'SAIDA', quantidade: 3 },
      });
      ids.estornoSaida = idDe(estorno);
      expect(await saldo(estoques[0], produto.grampo)).toBe(10);

      const itens = await historico(estoques[0]);
      expect(itens.find((m) => m.id === ids.saida)).toMatchObject({
        tipo: 'SAIDA',
        estorno: { id: ids.estornoSaida },
      });
      expect(itens.find((m) => m.id === ids.estornoSaida)).toMatchObject({
        movimentacaoEstornada: { id: ids.saida },
      });
    });

    it('não estorna duas vezes, nem estorno, nem sem motivo ou permissão', async () => {
      await estornar('gestor-a', estoques[0], ids.saida).expect(409);
      await estornar('gestor-a', estoques[0], ids.estornoSaida).expect(400);
      await estornar('gestor-a', estoques[0], ids.entrada, {}).expect(400);
      await estornar('gestor-a', estoques[0], ids.entrada, {
        motivo: '   ',
      }).expect(400);
      await estornar('consulta-a', estoques[0], ids.entrada).expect(403);
      await estornar('sem-grupo', estoques[0], ids.entrada).expect(404);
      // A movimentação existe, mas não é deste estoque.
      await estornar('admin', estoques[1], ids.entrada).expect(404);
      await estornar('admin', estoques[0], 2147483647).expect(404);
      await api()
        .post(
          `/api/estoques/${estoques[0]}/movimentacoes/${ids.entrada}/estorno`,
        )
        .send({ motivo: 'x' })
        .expect(401);
    });

    it('não deixa o saldo negativo ao estornar uma entrada', async () => {
      const nova = await registrar('gestor-a', 'entradas', estoques[0], {
        produtoId: produto.grampo,
        quantidade: 5,
      }).expect(201);
      await registrar('gestor-a', 'saidas', estoques[0], {
        produtoId: produto.grampo,
        quantidade: 12,
      }).expect(201);
      expect(await saldo(estoques[0], produto.grampo)).toBe(3);
      const recusa = await estornar('gestor-a', estoques[0], idDe(nova)).expect(
        409,
      );
      expect((recusa.body as { message: string }).message).toBe(
        'Saldo insuficiente: há 3 und neste estoque.',
      );
    });

    it('estorno de transferência devolve à origem e aparece no destino', async () => {
      const transferencia = await registrar(
        'gestor-a',
        'transferencias',
        estoques[0],
        {
          produtoId: produto.grampo,
          estoqueDestinoId: estoques[1],
          quantidade: 2,
        },
      ).expect(201);
      const id = idDe(transferencia);
      expect(await saldo(estoques[0], produto.grampo)).toBe(1);
      expect(await saldo(estoques[1], produto.grampo)).toBe(2);

      // Só pela origem, onde foi registrada.
      await estornar('admin', estoques[1], id).expect(404);
      const estorno = await estornar('gestor-a', estoques[0], id).expect(201);
      expect(await saldo(estoques[0], produto.grampo)).toBe(3);
      expect(await saldo(estoques[1], produto.grampo)).toBe(0);

      const destino = await historico(estoques[1]);
      expect(destino.map((m) => [m.id, m.tipo])).toEqual([
        [idDe(estorno), 'ESTORNO'],
        [id, 'TRANSFERENCIA'],
      ]);
    });

    it('confere o saldo do destino ao estornar transferência', async () => {
      const transferencia = await registrar(
        'admin',
        'transferencias',
        estoques[0],
        {
          produtoId: produto.grampo,
          estoqueDestinoId: estoques[1],
          quantidade: 2,
        },
      ).expect(201);
      await registrar('admin', 'saidas', estoques[1], {
        produtoId: produto.grampo,
        quantidade: 1,
      }).expect(201);
      const recusa = await estornar(
        'admin',
        estoques[0],
        idDe(transferencia),
      ).expect(409);
      expect((recusa.body as { message: string }).message).toBe(
        'Saldo insuficiente: há 1 und no estoque de destino.',
      );
    });

    it('não estorna o que veio antes da última contagem nem a contagem', async () => {
      const contagem = await registrar('gestor-a', 'contagens', estoques[0], {
        produtoId: produto.grampo,
        quantidadeContada: 1,
      }).expect(201);
      const recusa = await estornar(
        'gestor-a',
        estoques[0],
        ids.entrada,
      ).expect(409);
      expect((recusa.body as { message: string }).message).toContain(
        'Há uma contagem registrada depois desta movimentação',
      );
      await estornar('gestor-a', estoques[0], idDe(contagem)).expect(400);

      // O que for registrado depois da contagem continua estornável.
      const depois = await registrar('gestor-a', 'entradas', estoques[0], {
        produtoId: produto.grampo,
        quantidade: 4,
      }).expect(201);
      await estornar('gestor-a', estoques[0], idDe(depois)).expect(201);
      expect(await saldo(estoques[0], produto.grampo)).toBe(1);
    });
  });

  describe('alerta de estoque baixo', () => {
    type Alerta = {
      estoque: { id: number };
      produto: { id: number };
      saldo: number;
      quantidadeMinima: number;
      falta: number;
    };
    // Só os alertas deste teste: o banco de desenvolvimento pode ter outros.
    const alertas = async (perfil: string, estoqueId?: number) => {
      const resposta = await consultar(
        perfil,
        estoqueId === undefined
          ? '/api/alertas'
          : `/api/estoques/${estoqueId}/alertas`,
      ).expect(200);
      return (resposta.body as Alerta[]).filter((a) =>
        [produto.fita, produto.cola].includes(a.produto.id),
      );
    };

    beforeAll(async () => {
      await prisma.estoqueMinimo.createMany({
        data: [
          {
            estoqueId: estoques[0],
            produtoId: produto.fita,
            quantidadeMinima: 5,
          },
          {
            estoqueId: estoques[1],
            produtoId: produto.fita,
            quantidadeMinima: 1,
          },
          {
            estoqueId: estoques[0],
            produtoId: produto.cola,
            quantidadeMinima: 3,
          },
        ],
      });
    });

    it('alerta produto com mínimo que nunca teve entrada', async () => {
      expect(await alertas('consulta-a', estoques[0])).toEqual([
        expect.objectContaining({
          produto: expect.objectContaining({ id: produto.fita }) as object,
          saldo: 0,
          quantidadeMinima: 5,
          falta: 5,
        }),
        expect.objectContaining({
          produto: expect.objectContaining({ id: produto.cola }) as object,
          falta: 3,
        }),
      ]);
    });

    it('acompanha o saldo: sai do alerta acima do mínimo e volta ao atingi-lo', async () => {
      await registrar('gestor-a', 'entradas', estoques[0], {
        produtoId: produto.fita,
        quantidade: 7,
      }).expect(201);
      expect(
        (await alertas('admin', estoques[0])).map((a) => a.produto.id),
      ).toEqual([produto.cola]);

      await registrar('gestor-a', 'saidas', estoques[0], {
        produtoId: produto.fita,
        quantidade: 2,
      }).expect(201);
      expect(await alertas('admin', estoques[0])).toEqual([
        expect.objectContaining({
          produto: expect.objectContaining({ id: produto.cola }) as object,
        }),
        // Saldo igual ao mínimo já é baixo.
        expect.objectContaining({
          produto: expect.objectContaining({ id: produto.fita }) as object,
          saldo: 5,
          falta: 0,
        }),
      ]);

      const saldos = await consultar(
        'consulta-a',
        `/api/estoques/${estoques[0]}/saldos?busca=Fita adesiva ${sufixo}`,
      ).expect(200);
      expect(saldos.body).toEqual([
        expect.objectContaining({
          saldo: 5,
          quantidadeMinima: 5,
          estoqueBaixo: true,
        }),
      ]);
    });

    it('a visão geral junta só os estoques que o usuário pode ver', async () => {
      const doAdmin = await alertas('admin');
      expect(doAdmin.map((a) => [a.estoque.id, a.produto.id])).toEqual(
        expect.arrayContaining([
          [estoques[0], produto.fita],
          [estoques[1], produto.fita],
          [estoques[0], produto.cola],
        ]),
      );
      expect(
        (await alertas('gestor-a')).every((a) => a.estoque.id === estoques[0]),
      ).toBe(true);
      expect(await alertas('sem-grupo')).toEqual([]);
      await consultar(
        'sem-grupo',
        `/api/estoques/${estoques[0]}/alertas`,
      ).expect(404);
      await api().get('/api/alertas').expect(401);
    });

    it('produto desativado sai do alerta', async () => {
      await prisma.produto.update({
        where: { id: produto.cola },
        data: { ativo: false },
      });
      try {
        expect(
          (await alertas('admin', estoques[0])).map((a) => a.produto.id),
        ).not.toContain(produto.cola);
      } finally {
        await prisma.produto.update({
          where: { id: produto.cola },
          data: { ativo: true },
        });
      }
    });
  });
});
