import { randomUUID } from 'node:crypto';
import { INestApplication, UnauthorizedException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { configurarApp } from '../src/app.setup';
import { DadosToken, TokenService } from '../src/modules/auth/token.service';
import { PrismaService } from '../src/prisma/prisma.service';

describe('Estoque mínimo por produto e estoque (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let categoriaId: number;
  const sufixo = randomUUID();
  const estoques: number[] = [];
  const produtos: number[] = [];
  const grupos: number[] = [];
  const usuarios: Record<string, number> = {};
  const perfis = [
    'admin',
    'gestor-a',
    'gestor-b',
    'consulta-a',
    'consulta-global',
    'sem-grupo',
  ];
  const identidades: Record<string, DadosToken> = Object.fromEntries(
    perfis.map((perfil) => [
      perfil,
      {
        keycloakId: `minimo-e2e-${perfil}-${sufixo}`,
        username: `minimo-e2e-${perfil}-${sufixo}`,
        nome: `Teste ${perfil}`,
        email: null,
        papeis:
          perfil === 'admin'
            ? ['admin']
            : perfil === 'consulta-global'
              ? ['gestor_consulta']
              : [],
      },
    ]),
  );
  type Minimo = {
    id: number;
    estoqueId: number;
    produtoId: number;
    quantidadeMinima: number;
  };
  const api = () => request(app.getHttpServer());
  const caminho = (estoqueId: number | string, produtoId?: number | string) =>
    `/api/estoques/${estoqueId}/minimos${produtoId === undefined ? '' : `/${produtoId}`}`;
  const consultar = (perfil: string, estoqueId: number, produtoId?: number) =>
    api().get(caminho(estoqueId, produtoId)).auth(perfil, { type: 'bearer' });
  const definir = (
    perfil: string,
    estoqueId: number,
    produtoId: number,
    quantidadeMinima: unknown,
  ) =>
    api()
      .put(caminho(estoqueId, produtoId))
      .auth(perfil, { type: 'bearer' })
      .send({ quantidadeMinima });
  const remover = (perfil: string, estoqueId: number, produtoId: number) =>
    api()
      .delete(caminho(estoqueId, produtoId))
      .auth(perfil, { type: 'bearer' });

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
    for (const rotulo of ['A', 'B', 'C']) {
      const estoque = await prisma.estoque.create({
        data: { nome: `Mínimos ${rotulo} ${sufixo}` },
      });
      estoques.push(estoque.id);
    }
    const categoria = await prisma.categoria.create({
      data: { nome: `Mínimos ${sufixo}` },
    });
    categoriaId = categoria.id;
    for (const rotulo of ['A', 'B', 'C']) {
      const produto = await prisma.produto.create({
        data: {
          descricao: `${rotulo} Material ${sufixo}`,
          unidade: 'und',
          categoriaId,
          tipoControle: 'CONSUMO',
        },
      });
      produtos.push(produto.id);
    }
    for (const [indice, nivel, membros] of [
      [0, 'CONSULTAR', ['gestor-a', 'gestor-b', 'consulta-a']],
      [0, 'GERENCIAR', ['gestor-a']],
      [1, 'GERENCIAR', ['gestor-b']],
    ] as const) {
      const grupo = await prisma.grupo.create({
        data: {
          nome: `Mínimos grupo ${grupos.length} ${sufixo}`,
          membros: {
            create: membros.map((perfil) => ({ usuarioId: usuarios[perfil] })),
          },
          permissoes: { create: { estoqueId: estoques[indice], nivel } },
        },
      });
      grupos.push(grupo.id);
    }
    await prisma.estoqueMinimo.createMany({
      data: [
        {
          estoqueId: estoques[0],
          produtoId: produtos[0],
          quantidadeMinima: 10,
        },
        {
          estoqueId: estoques[1],
          produtoId: produtos[0],
          quantidadeMinima: 20,
        },
        { estoqueId: estoques[0], produtoId: produtos[1], quantidadeMinima: 3 },
      ],
    });
  });

  afterAll(async () => {
    if (prisma) {
      await prisma.estoqueMinimo.deleteMany({
        where: { estoqueId: { in: estoques }, produtoId: { in: produtos } },
      });
      await prisma.produto.deleteMany({ where: { id: { in: produtos } } });
      if (categoriaId)
        await prisma.categoria.delete({ where: { id: categoriaId } });
      await prisma.grupo.deleteMany({ where: { id: { in: grupos } } });
      await prisma.estoque.deleteMany({ where: { id: { in: estoques } } });
      await prisma.usuario.deleteMany({
        where: { id: { in: Object.values(usuarios) } },
      });
    }
    await app?.close();
  });

  it('todas as operações exigem autenticação', async () => {
    await api().get(caminho(estoques[0])).expect(401);
    await api().get(caminho(estoques[0], produtos[0])).expect(401);
    await api()
      .put(caminho(estoques[0], produtos[0]))
      .send({ quantidadeMinima: 1 })
      .expect(401);
    await api().delete(caminho(estoques[0], produtos[0])).expect(401);
  });

  it('Swagger publica os endpoints e os limites inteiros da configuração', async () => {
    const resposta = await api().get('/api/docs-json').expect(200);
    const documento = resposta.body as {
      paths: Record<string, Record<string, unknown>>;
      components: {
        schemas: {
          DefinirEstoqueMinimoDto: {
            properties: { quantidadeMinima: unknown };
          };
        };
      };
    };
    expect(documento.paths['/api/estoques/{estoqueId}/minimos']).toHaveProperty(
      'get',
    );
    const detalhe =
      documento.paths['/api/estoques/{estoqueId}/minimos/{produtoId}'];
    for (const metodo of ['get', 'put', 'delete'])
      expect(detalhe).toHaveProperty(metodo);
    expect(
      documento.components.schemas.DefinirEstoqueMinimoDto.properties
        .quantidadeMinima,
    ).toMatchObject({ type: 'integer', minimum: 0, maximum: 2147483647 });
  });

  it('lista configurações apenas do estoque solicitado, com o resumo do produto', async () => {
    const resposta = await consultar('consulta-a', estoques[0]).expect(200);
    const lista = resposta.body as (Minimo & {
      produto: { id: number; descricao: string };
    })[];
    expect(lista.map((m) => m.produtoId)).toEqual([produtos[0], produtos[1]]);
    expect(lista.every((m) => m.estoqueId === estoques[0])).toBe(true);
    expect(lista[0].produto).toMatchObject({
      id: produtos[0],
      descricao: `A Material ${sufixo}`,
    });
    expect(lista[0].produto).not.toHaveProperty('minimos');
    expect(lista[0].produto).not.toHaveProperty('movimentacoes');
    const vazia = await consultar('admin', estoques[2]).expect(200);
    expect(vazia.body).toEqual([]);
  });

  it('o mesmo produto tem mínimos independentes em cada estoque', async () => {
    const a = await consultar('gestor-a', estoques[0], produtos[0]).expect(200);
    const b = await consultar('gestor-b', estoques[1], produtos[0]).expect(200);
    expect(a.body).toMatchObject({
      estoqueId: estoques[0],
      produtoId: produtos[0],
      quantidadeMinima: 10,
    });
    expect(b.body).toMatchObject({
      estoqueId: estoques[1],
      produtoId: produtos[0],
      quantidadeMinima: 20,
    });
  });

  it('PUT cria, atualiza sem duplicar e aceita zero e o limite inteiro', async () => {
    const inicial = await definir(
      'gestor-a',
      estoques[0],
      produtos[2],
      8,
    ).expect(200);
    const id = (inicial.body as Minimo).id;
    for (const quantidade of [8, 0, 2147483647]) {
      const atual = await definir(
        'gestor-a',
        estoques[0],
        produtos[2],
        quantidade,
      ).expect(200);
      expect(atual.body).toMatchObject({
        id,
        estoqueId: estoques[0],
        produtoId: produtos[2],
        quantidadeMinima: quantidade,
      });
    }
    expect(
      await prisma.estoqueMinimo.count({
        where: { estoqueId: estoques[0], produtoId: produtos[2] },
      }),
    ).toBe(1);
    const outroEstoque = await consultar(
      'admin',
      estoques[1],
      produtos[2],
    ).expect(404);
    expect(outroEstoque.body).toMatchObject({
      message: 'Estoque mínimo não configurado.',
    });
  });

  it('PUTs concorrentes mantêm apenas uma configuração', async () => {
    const quantidades = [1, 2, 3, 4, 5, 6];
    const respostas = await Promise.all(
      quantidades.map((q) =>
        definir('gestor-b', estoques[1], produtos[2], q).expect(200),
      ),
    );
    const ids = respostas.map((resposta) => (resposta.body as Minimo).id);
    expect(new Set(ids).size).toBe(1);
    const persistidos = await prisma.estoqueMinimo.findMany({
      where: { estoqueId: estoques[1], produtoId: produtos[2] },
    });
    expect(persistidos).toHaveLength(1);
    expect(quantidades).toContain(persistidos[0].quantidadeMinima);
  });

  it.each(['consulta-a', 'gestor-b', 'consulta-global'])(
    '%s consulta A mas não altera sem GERENCIAR em A',
    async (perfil) => {
      await consultar(perfil, estoques[0], produtos[0]).expect(200);
      const antes = await prisma.estoqueMinimo.findUniqueOrThrow({
        where: {
          produtoId_estoqueId: {
            estoqueId: estoques[0],
            produtoId: produtos[0],
          },
        },
      });
      await definir(perfil, estoques[0], produtos[0], 999).expect(403);
      await remover(perfil, estoques[0], produtos[0]).expect(403);
      const depois = await prisma.estoqueMinimo.findUniqueOrThrow({
        where: { id: antes.id },
      });
      expect(depois.quantidadeMinima).toBe(antes.quantidadeMinima);
    },
  );

  it('consulta global acompanha a política da Frente 1 e lê estoques sem vínculo', async () => {
    await consultar('consulta-global', estoques[1], produtos[0]).expect(200);
    const vazia = await consultar('consulta-global', estoques[2]).expect(200);
    expect(vazia.body).toEqual([]);
    await definir('consulta-global', estoques[1], produtos[0], 1).expect(403);
  });

  it('sem acesso ao estoque, leitura e escrita respondem 404 sem revelar os mínimos', async () => {
    for (const [perfil, estoqueId] of [
      ['sem-grupo', estoques[0]],
      ['gestor-a', estoques[1]],
    ] as const) {
      await consultar(perfil, estoqueId).expect(404);
      await consultar(perfil, estoqueId, produtos[0]).expect(404);
      await definir(perfil, estoqueId, produtos[0], 123).expect(404);
      await remover(perfil, estoqueId, produtos[0]).expect(404);
    }
  });

  it('admin configura e remove mínimos sem depender de grupos', async () => {
    await definir('admin', estoques[2], produtos[0], 4).expect(200);
    await remover('admin', estoques[2], produtos[0]).expect(204);
    await consultar('admin', estoques[2], produtos[0]).expect(404);
  });

  it('remover a configuração não remove o produto nem o mínimo em outro estoque', async () => {
    await definir('admin', estoques[0], produtos[1], 2).expect(200);
    await definir('admin', estoques[1], produtos[1], 9).expect(200);
    await remover('gestor-a', estoques[0], produtos[1]).expect(204);
    await consultar('gestor-a', estoques[0], produtos[1]).expect(404);
    await remover('gestor-a', estoques[0], produtos[1]).expect(404);
    const outro = await consultar('gestor-b', estoques[1], produtos[1]).expect(
      200,
    );
    expect(outro.body).toMatchObject({ quantidadeMinima: 9 });
    expect(await prisma.produto.count({ where: { id: produtos[1] } })).toBe(1);
  });

  it('as FKs preservam estoque e produto com mínimos configurados', async () => {
    await api()
      .delete(`/api/produtos/${produtos[0]}`)
      .auth('admin', { type: 'bearer' })
      .expect(400);
    await api()
      .delete(`/api/estoques/${estoques[0]}`)
      .auth('admin', { type: 'bearer' })
      .expect(400);
    await consultar('admin', estoques[0], produtos[0]).expect(200);
  });

  it('revogar GERENCIAR e depois CONSULTAR retira os acessos na requisição seguinte', async () => {
    await prisma.permissaoEstoque.deleteMany({ where: { grupoId: grupos[1] } });
    try {
      await consultar('gestor-a', estoques[0], produtos[0]).expect(200);
      await definir('gestor-a', estoques[0], produtos[0], 1).expect(403);
      await prisma.permissaoEstoque.deleteMany({
        where: { grupoId: grupos[0] },
      });
      await consultar('gestor-a', estoques[0], produtos[0]).expect(404);
      await definir('gestor-a', estoques[0], produtos[0], 1).expect(404);
    } finally {
      for (const [grupoId, nivel] of [
        [grupos[0], 'CONSULTAR'],
        [grupos[1], 'GERENCIAR'],
      ] as const) {
        await prisma.permissaoEstoque.upsert({
          where: { grupoId_estoqueId: { grupoId, estoqueId: estoques[0] } },
          create: { grupoId, estoqueId: estoques[0], nivel },
          update: { nivel },
        });
      }
    }
  });

  it('IDs inexistentes e configuração ausente retornam 404', async () => {
    const ausente = 2147483647;
    await consultar('admin', ausente).expect(404);
    await consultar('admin', ausente, produtos[0]).expect(404);
    await definir('admin', ausente, produtos[0], 1).expect(404);
    await remover('admin', ausente, produtos[0]).expect(404);
    await consultar('admin', estoques[0], ausente).expect(404);
    await definir('admin', estoques[0], ausente, 1).expect(404);
    await remover('admin', estoques[0], ausente).expect(404);
  });

  it('rejeita quantidades inválidas e campos extras sem modificar o mínimo existente', async () => {
    for (const quantidade of [-1, 1.5, 2147483648, null, '10', '', true, [1]]) {
      await definir('admin', estoques[0], produtos[0], quantidade).expect(400);
    }
    for (const corpo of [
      {},
      { quantidadeMinima: 1, produtoId: produtos[1] },
      { quantidadeMinima: 1, estoqueId: estoques[1] },
    ]) {
      await api()
        .put(caminho(estoques[0], produtos[0]))
        .auth('admin', { type: 'bearer' })
        .send(corpo)
        .expect(400);
    }
    const minimo = await consultar('admin', estoques[0], produtos[0]).expect(
      200,
    );
    expect(minimo.body).toMatchObject({ quantidadeMinima: 10 });
  });

  it('valida ambos os identificadores antes de acessar o banco', async () => {
    for (const id of ['0', '-1', '1.5', '1e3', 'abc', '2147483648']) {
      for (const [estoqueId, produtoId] of [
        [id, produtos[0]],
        [estoques[0], id],
      ]) {
        const rota = caminho(estoqueId, produtoId);
        await api().get(rota).auth('admin', { type: 'bearer' }).expect(400);
        await api()
          .put(rota)
          .auth('admin', { type: 'bearer' })
          .send({ quantidadeMinima: 1 })
          .expect(400);
        await api().delete(rota).auth('admin', { type: 'bearer' }).expect(400);
      }
      await api()
        .get(caminho(id))
        .auth('admin', { type: 'bearer' })
        .expect(400);
    }
  });

  it('integra CRUD de estoques e catálogo com concessão, redução e revogação de acesso pela API', async () => {
    const estoque = await api()
      .post('/api/estoques')
      .auth('admin', { type: 'bearer' })
      .send({ nome: `Jornada ${sufixo}` })
      .expect(201);
    const estoqueId = (estoque.body as { id: number }).id;
    estoques.push(estoqueId);
    const grupo = await api()
      .post('/api/grupos')
      .auth('admin', { type: 'bearer' })
      .send({ nome: `Jornada ${sufixo}` })
      .expect(201);
    const grupoId = (grupo.body as { id: number }).id;
    grupos.push(grupoId);
    await consultar('sem-grupo', estoqueId).expect(404);
    await api()
      .get('/api/produtos')
      .auth('sem-grupo', { type: 'bearer' })
      .expect(403);

    await api()
      .put(`/api/grupos/${grupoId}/membros/${usuarios['sem-grupo']}`)
      .auth('admin', { type: 'bearer' })
      .expect(200);
    await api()
      .put(`/api/grupos/${grupoId}/permissoes/${estoqueId}`)
      .auth('admin', { type: 'bearer' })
      .send({ nivel: 'GERENCIAR' })
      .expect(200);
    const produto = await api()
      .post('/api/produtos')
      .auth('sem-grupo', { type: 'bearer' })
      .send({
        descricao: `Jornada ${sufixo}`,
        unidade: 'und',
        categoriaId,
        tipoControle: 'CONSUMO',
      })
      .expect(201);
    const produtoId = (produto.body as { id: number }).id;
    produtos.push(produtoId);
    await definir('sem-grupo', estoqueId, produtoId, 5).expect(200);
    const visivel = await api()
      .get(`/api/estoques/${estoqueId}`)
      .auth('sem-grupo', { type: 'bearer' })
      .expect(200);
    expect(visivel.body).toMatchObject({ id: estoqueId });

    await api()
      .put(`/api/grupos/${grupoId}/permissoes/${estoqueId}`)
      .auth('admin', { type: 'bearer' })
      .send({ nivel: 'CONSULTAR' })
      .expect(200);
    await consultar('sem-grupo', estoqueId, produtoId).expect(200);
    await definir('sem-grupo', estoqueId, produtoId, 6).expect(403);
    await api()
      .patch(`/api/produtos/${produtoId}`)
      .auth('sem-grupo', { type: 'bearer' })
      .send({ ativo: false })
      .expect(403);

    await api()
      .delete(`/api/grupos/${grupoId}/permissoes/${estoqueId}`)
      .auth('admin', { type: 'bearer' })
      .expect(204);
    await consultar('sem-grupo', estoqueId, produtoId).expect(404);
    await api()
      .get(`/api/estoques/${estoqueId}`)
      .auth('sem-grupo', { type: 'bearer' })
      .expect(404);
    await api()
      .get('/api/produtos')
      .auth('sem-grupo', { type: 'bearer' })
      .expect(403);
    const preservado = await consultar('admin', estoqueId, produtoId).expect(
      200,
    );
    expect(preservado.body).toMatchObject({ quantidadeMinima: 5 });
  });
});
