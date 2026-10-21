import { randomUUID } from 'node:crypto';
import { INestApplication, UnauthorizedException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { configurarApp } from '../src/app.setup';
import { DadosToken, TokenService } from '../src/modules/auth/token.service';
import { PrismaService } from '../src/prisma/prisma.service';

describe('Estoques (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  const sufixo = randomUUID();
  const estoques: number[] = [];
  const grupos: number[] = [];
  const usuarios: number[] = [];
  const identidades: Record<string, DadosToken> = Object.fromEntries(
    ['admin', 'gestor', 'consulta', 'sem-grupo', 'consulta-local'].map(
      (perfil) => [
        perfil,
        {
          keycloakId: `estoques-e2e-${perfil}-${sufixo}`,
          username: `estoques-e2e-${perfil}-${sufixo}`,
          nome: `Teste ${perfil}`,
          email: null,
          papeis:
            perfil === 'admin'
              ? ['admin']
              : perfil === 'consulta'
                ? ['gestor_consulta']
                : [],
        },
      ],
    ),
  );

  const api = () => request(app.getHttpServer());
  const nome = (valor: string) => `${valor} ${sufixo}`;

  beforeAll(async () => {
    const modulo = await Test.createTestingModule({ imports: [AppModule] })
      // Substitui somente a validação externa do JWT; mantém AuthGuard,
      // sincronização de usuários, autorização e banco reais.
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

    for (const perfil of Object.keys(identidades)) {
      const resposta = await api()
        .get('/api/auth/eu')
        .auth(perfil, { type: 'bearer' })
        .expect(200);
      usuarios.push((resposta.body as { id: number }).id);
    }
    for (const rotulo of ['A', 'B', 'C']) {
      const estoque = await prisma.estoque.create({
        data: { nome: nome(rotulo) },
      });
      estoques.push(estoque.id);
    }
    const grupoConsulta = await prisma.grupo.create({
      data: {
        nome: nome('Consulta'),
        membros: {
          create: [{ usuarioId: usuarios[1] }, { usuarioId: usuarios[4] }],
        },
        permissoes: { create: { estoqueId: estoques[0], nivel: 'CONSULTAR' } },
      },
    });
    grupos.push(grupoConsulta.id);
    const grupoGestao = await prisma.grupo.create({
      data: {
        nome: nome('Gestão'),
        membros: { create: { usuarioId: usuarios[1] } },
        permissoes: {
          create: [
            { estoqueId: estoques[0], nivel: 'GERENCIAR' },
            { estoqueId: estoques[1], nivel: 'GERENCIAR' },
          ],
        },
      },
    });
    grupos.push(grupoGestao.id);
  });

  afterAll(async () => {
    if (prisma) {
      await prisma.grupo.deleteMany({ where: { id: { in: grupos } } });
      await prisma.estoque.deleteMany({ where: { id: { in: estoques } } });
      await prisma.usuario.deleteMany({ where: { id: { in: usuarios } } });
    }
    await app?.close();
  });

  it('exige autenticação para listar e consultar', async () => {
    await api().get('/api/estoques').expect(401);
    await api().get(`/api/estoques/${estoques[0]}`).expect(401);
  });

  it.each([
    ['gestor', [0, 1]],
    ['consulta-local', [0]],
    ['sem-grupo', []],
  ] as const)(
    'filtra a listagem para %s, sem duplicar por grupo',
    async (perfil, indices) => {
      const resposta = await api()
        .get('/api/estoques')
        .auth(perfil, { type: 'bearer' })
        .expect(200);
      expect((resposta.body as { id: number }[]).map((e) => e.id)).toEqual(
        indices.map((indice) => estoques[indice]),
      );
    },
  );

  it('admin vê estoques mesmo sem pertencer a grupos', async () => {
    const resposta = await api()
      .get('/api/estoques')
      .auth('admin', { type: 'bearer' })
      .expect(200);
    expect((resposta.body as { id: number }[]).map((e) => e.id)).toEqual(
      expect.arrayContaining(estoques),
    );
  });

  it('papel global de consulta enxerga todos os estoques, inclusive fora dos grupos', async () => {
    const resposta = await api()
      .get('/api/estoques')
      .auth('consulta', { type: 'bearer' })
      .expect(200);
    expect((resposta.body as { id: number }[]).map((e) => e.id)).toEqual(
      expect.arrayContaining(estoques),
    );
    for (const id of estoques) {
      await api()
        .get(`/api/estoques/${id}`)
        .auth('consulta', { type: 'bearer' })
        .expect(200);
    }
  });

  it('Swagger publica os campos opcionais de estoque como texto anulável', async () => {
    const resposta = await api().get('/api/docs-json').expect(200);
    const documento = resposta.body as {
      components: {
        schemas: Record<string, { properties: Record<string, unknown> }>;
      };
    };
    for (const tipo of ['CriarEstoqueDto', 'AtualizarEstoqueDto']) {
      for (const campo of ['descricao', 'localizacao']) {
        expect(
          documento.components.schemas[tipo].properties[campo],
        ).toMatchObject({ type: 'string', nullable: true });
      }
    }
  });

  it('rejeita identificadores fora do domínio inteiro do banco sem responder 500', async () => {
    for (const id of [
      '2147483648',
      '999999999999999999999',
      '0',
      '-1',
      '1.5',
      '1e3',
    ]) {
      await api()
        .get(`/api/estoques/${id}`)
        .auth('admin', { type: 'bearer' })
        .expect(400);
      await api()
        .patch(`/api/estoques/${id}`)
        .auth('admin', { type: 'bearer' })
        .send({ ativo: false })
        .expect(400);
      await api()
        .delete(`/api/estoques/${id}`)
        .auth('admin', { type: 'bearer' })
        .expect(400);
    }
  });

  it('consulta somente detalhes autorizados, sem revelar estoque de outro grupo', async () => {
    await api()
      .get(`/api/estoques/${estoques[0]}`)
      .auth('consulta-local', { type: 'bearer' })
      .expect(200);
    await api()
      .get(`/api/estoques/${estoques[1]}`)
      .auth('consulta-local', { type: 'bearer' })
      .expect(404);
    await api()
      .get('/api/estoques/2147483647')
      .auth('admin', { type: 'bearer' })
      .expect(404);
    await api()
      .get('/api/estoques/invalido')
      .auth('admin', { type: 'bearer' })
      .expect(400);
  });

  it.each(['gestor', 'consulta', 'sem-grupo', 'consulta-local'])(
    'recusa todas as escritas de %s',
    async (perfil) => {
      await api()
        .post('/api/estoques')
        .auth(perfil, { type: 'bearer' })
        .send({ nome: nome('Proibido') })
        .expect(403);
      await api()
        .patch(`/api/estoques/${estoques[0]}`)
        .auth(perfil, { type: 'bearer' })
        .send({ ativo: false })
        .expect(403);
      await api()
        .delete(`/api/estoques/${estoques[0]}`)
        .auth(perfil, { type: 'bearer' })
        .expect(403);
    },
  );

  it('admin cria, altera, desativa e exclui estoque vazio; trata duplicidade e inexistência', async () => {
    const criado = await api()
      .post('/api/estoques')
      .auth('admin', { type: 'bearer' })
      .send({ nome: nome('Novo'), descricao: 'Teste', localizacao: 'Sala 1' })
      .expect(201);
    const id = (criado.body as { id: number }).id;
    estoques.push(id);
    expect(criado.body).toMatchObject({ ativo: true, localizacao: 'Sala 1' });
    await api()
      .post('/api/estoques')
      .auth('admin', { type: 'bearer' })
      .send({ nome: nome('Novo') })
      .expect(409);
    const alterado = await api()
      .patch(`/api/estoques/${id}`)
      .auth('admin', { type: 'bearer' })
      .send({
        nome: nome('Renomeado'),
        descricao: null,
        localizacao: null,
        ativo: false,
      })
      .expect(200);
    expect(alterado.body).toMatchObject({
      nome: nome('Renomeado'),
      descricao: null,
      localizacao: null,
      ativo: false,
    });
    await api()
      .delete(`/api/estoques/${id}`)
      .auth('admin', { type: 'bearer' })
      .expect(204);
    await api()
      .patch(`/api/estoques/${id}`)
      .auth('admin', { type: 'bearer' })
      .send({ ativo: true })
      .expect(404);
    await api()
      .delete(`/api/estoques/${id}`)
      .auth('admin', { type: 'bearer' })
      .expect(404);
  });

  it('não exclui estoque com bem vinculado', async () => {
    const categoria = await prisma.categoria.create({
      data: { nome: nome('Categoria') },
    });
    const produto = await prisma.produto.create({
      data: {
        descricao: 'Notebook de teste',
        unidade: 'und',
        categoriaId: categoria.id,
        tipoControle: 'PATRIMONIAL',
      },
    });
    const bem = await prisma.bem.create({
      data: {
        produtoId: produto.id,
        estoqueId: estoques[0],
        numeroSerie: sufixo,
      },
    });
    try {
      await api()
        .delete(`/api/estoques/${estoques[0]}`)
        .auth('admin', { type: 'bearer' })
        .expect(400);
      await api()
        .get(`/api/estoques/${estoques[0]}`)
        .auth('admin', { type: 'bearer' })
        .expect(200);
    } finally {
      await prisma.bem.delete({ where: { id: bem.id } });
      await prisma.produto.delete({ where: { id: produto.id } });
      await prisma.categoria.delete({ where: { id: categoria.id } });
    }
  });

  it('valida nomes, tipos, nulos e campos fora do contrato', async () => {
    for (const corpo of [
      {},
      { nome: '   ' },
      { nome: null },
      { nome: 123 },
      { nome: nome('Extra'), usuarioId: 1 },
    ]) {
      await api()
        .post('/api/estoques')
        .auth('admin', { type: 'bearer' })
        .send(corpo)
        .expect(400);
    }
    for (const corpo of [
      { nome: ' ' },
      { nome: null },
      { ativo: null },
      { ativo: 'false' },
      { descricao: 123 },
    ]) {
      await api()
        .patch(`/api/estoques/${estoques[0]}`)
        .auth('admin', { type: 'bearer' })
        .send(corpo)
        .expect(400);
    }
  });
});
