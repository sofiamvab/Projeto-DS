import { randomUUID } from 'node:crypto';
import { INestApplication, UnauthorizedException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { configurarApp } from '../src/app.setup';
import { DadosToken, TokenService } from '../src/modules/auth/token.service';
import { PrismaService } from '../src/prisma/prisma.service';

describe('Catálogo (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  const sufixo = randomUUID();
  const categorias: number[] = [];
  const produtos: number[] = [];
  const usuarios: number[] = [];
  const estoques: number[] = [];
  const grupos: number[] = [];
  const bens: number[] = [];
  const movimentos: number[] = [];
  const identidades: Record<string, DadosToken> = Object.fromEntries(
    ['admin', 'gestor', 'consulta', 'sem-grupo'].map((perfil) => [
      perfil,
      {
        keycloakId: `catalogo-e2e-${perfil}-${sufixo}`,
        username: `catalogo-e2e-${perfil}-${sufixo}`,
        nome: `Teste ${perfil}`,
        email: null,
        papeis:
          perfil === 'admin'
            ? ['admin']
            : perfil === 'consulta'
              ? ['gestor_consulta']
              : [],
      },
    ]),
  );
  const api = () => request(app.getHttpServer());
  const nome = (rotulo: string) => `${rotulo} ${sufixo}`;
  const dadosProduto = (campos: Record<string, unknown> = {}) => ({
    descricao: 'Papel A4',
    unidade: 'resma',
    categoriaId: categorias[0],
    tipoControle: 'CONSUMO',
    ...campos,
  });

  async function criarProduto(campos: Record<string, unknown> = {}) {
    const resposta = await api()
      .post('/api/produtos')
      .auth('admin', { type: 'bearer' })
      .send(dadosProduto(campos))
      .expect(201);
    produtos.push((resposta.body as { id: number }).id);
    return resposta.body as { id: number };
  }

  beforeAll(async () => {
    const modulo = await Test.createTestingModule({ imports: [AppModule] })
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
    for (const rotulo of ['Expediente', 'TI']) {
      const resposta = await api()
        .post('/api/categorias')
        .auth('admin', { type: 'bearer' })
        .send({ nome: nome(rotulo) })
        .expect(201);
      categorias.push((resposta.body as { id: number }).id);
    }
    const estoque = await prisma.estoque.create({
      data: { nome: nome('Catálogo e2e') },
    });
    estoques.push(estoque.id);
    for (const [indice, nivel] of [
      [1, 'GERENCIAR'],
      [2, 'CONSULTAR'],
    ] as const) {
      const grupo = await prisma.grupo.create({
        data: {
          nome: nome(nivel),
          membros: { create: { usuarioId: usuarios[indice] } },
          permissoes: { create: { estoqueId: estoque.id, nivel } },
        },
      });
      grupos.push(grupo.id);
    }
  });

  afterAll(async () => {
    if (prisma) {
      await prisma.movimentacao.deleteMany({
        where: { id: { in: movimentos } },
      });
      await prisma.bem.deleteMany({ where: { id: { in: bens } } });
      await prisma.produto.deleteMany({ where: { id: { in: produtos } } });
      await prisma.categoria.deleteMany({ where: { id: { in: categorias } } });
      await prisma.grupo.deleteMany({ where: { id: { in: grupos } } });
      await prisma.estoque.deleteMany({ where: { id: { in: estoques } } });
      await prisma.usuario.deleteMany({ where: { id: { in: usuarios } } });
    }
    await app?.close();
  });

  it.each(['categorias', 'produtos'])(
    'exige login em todas as operações de %s',
    async (recurso) => {
      await api().get(`/api/${recurso}`).expect(401);
      await api().get(`/api/${recurso}/1`).expect(401);
      await api().post(`/api/${recurso}`).send({}).expect(401);
      await api().patch(`/api/${recurso}/1`).send({}).expect(401);
      await api().delete(`/api/${recurso}/1`).expect(401);
    },
  );

  it('Swagger descreve campos opcionais como texto anulável para os clientes da API', async () => {
    const resposta = await api().get('/api/docs-json').expect(200);
    const documento = resposta.body as {
      components: {
        schemas: {
          CriarProdutoDto: { properties: Record<string, unknown> };
          AtualizarProdutoDto: { properties: Record<string, unknown> };
        };
      };
    };
    for (const schema of [
      documento.components.schemas.CriarProdutoDto,
      documento.components.schemas.AtualizarProdutoDto,
    ]) {
      for (const campo of ['codigo', 'marca', 'modelo']) {
        expect(schema.properties[campo]).toMatchObject({
          type: 'string',
          nullable: true,
        });
      }
    }
  });

  it('gestor com GERENCIAR mantém categorias e produtos do catálogo compartilhado', async () => {
    const categoria = await api()
      .post('/api/categorias')
      .auth('gestor', { type: 'bearer' })
      .send({ nome: nome('Criada pelo gestor') })
      .expect(201);
    const categoriaId = (categoria.body as { id: number }).id;
    categorias.push(categoriaId);
    const produto = await api()
      .post('/api/produtos')
      .auth('gestor', { type: 'bearer' })
      .send(dadosProduto({ categoriaId }))
      .expect(201);
    const produtoId = (produto.body as { id: number }).id;
    produtos.push(produtoId);
    const detalhe = await api()
      .get(`/api/produtos/${produtoId}`)
      .auth('consulta', { type: 'bearer' })
      .expect(200);
    expect(detalhe.body).toMatchObject({ categoria: { id: categoriaId } });
    for (const campo of ['minimos', 'bens', 'movimentacoes']) {
      expect(detalhe.body).not.toHaveProperty(campo);
    }
    await api()
      .patch(`/api/produtos/${produtoId}`)
      .auth('gestor', { type: 'bearer' })
      .send({ ativo: false })
      .expect(200);
    await api()
      .patch(`/api/categorias/${categoriaId}`)
      .auth('gestor', { type: 'bearer' })
      .send({ nome: nome('Renomeada pelo gestor') })
      .expect(200);
    await api()
      .delete(`/api/produtos/${produtoId}`)
      .auth('gestor', { type: 'bearer' })
      .expect(204);
    await api()
      .delete(`/api/categorias/${categoriaId}`)
      .auth('gestor', { type: 'bearer' })
      .expect(204);
  });

  it('CONSULTAR permite leitura global do catálogo, mas recusa todas as escritas', async () => {
    const produto = await criarProduto();
    for (const [recurso, id, corpo] of [
      ['categorias', categorias[0], { nome: nome('Não permitido') }],
      ['produtos', produto.id, dadosProduto()],
    ] as const) {
      await api()
        .get(`/api/${recurso}`)
        .auth('consulta', { type: 'bearer' })
        .expect(200);
      await api()
        .get(`/api/${recurso}/${id}`)
        .auth('consulta', { type: 'bearer' })
        .expect(200);
      await api()
        .post(`/api/${recurso}`)
        .auth('consulta', { type: 'bearer' })
        .send(corpo)
        .expect(403);
      await api()
        .patch(`/api/${recurso}/${id}`)
        .auth('consulta', { type: 'bearer' })
        .send(corpo)
        .expect(403);
      await api()
        .delete(`/api/${recurso}/${id}`)
        .auth('consulta', { type: 'bearer' })
        .expect(403);
    }
  });

  it('membro sem qualquer permissão de estoque não acessa o catálogo', async () => {
    const grupo = await prisma.grupo.create({
      data: {
        nome: nome('Sem permissão'),
        membros: { create: { usuarioId: usuarios[3] } },
      },
    });
    grupos.push(grupo.id);
    for (const recurso of ['categorias', 'produtos']) {
      await api()
        .get(`/api/${recurso}`)
        .auth('sem-grupo', { type: 'bearer' })
        .expect(403);
      await api()
        .get(`/api/${recurso}/1`)
        .auth('sem-grupo', { type: 'bearer' })
        .expect(403);
      await api()
        .post(`/api/${recurso}`)
        .auth('sem-grupo', { type: 'bearer' })
        .send({})
        .expect(403);
      await api()
        .patch(`/api/${recurso}/1`)
        .auth('sem-grupo', { type: 'bearer' })
        .send({})
        .expect(403);
      await api()
        .delete(`/api/${recurso}/1`)
        .auth('sem-grupo', { type: 'bearer' })
        .expect(403);
    }
  });

  it('revogar a permissão retira o acesso mesmo mantendo o papel global de consulta', async () => {
    await prisma.permissaoEstoque.deleteMany({ where: { grupoId: grupos[1] } });
    try {
      await api()
        .get('/api/produtos')
        .auth('consulta', { type: 'bearer' })
        .expect(403);
      await api()
        .get('/api/categorias')
        .auth('consulta', { type: 'bearer' })
        .expect(403);
    } finally {
      await prisma.permissaoEstoque.create({
        data: {
          grupoId: grupos[1],
          estoqueId: estoques[0],
          nivel: 'CONSULTAR',
        },
      });
    }
  });

  it('admin lista, consulta, renomeia e exclui categoria sem produtos', async () => {
    const resposta = await api()
      .post('/api/categorias')
      .auth('admin', { type: 'bearer' })
      .send({ nome: ` ${nome('Temporária')} ` })
      .expect(201);
    const id = (resposta.body as { id: number }).id;
    categorias.push(id);
    expect(resposta.body).toMatchObject({ nome: nome('Temporária') });
    const lista = await api()
      .get('/api/categorias')
      .auth('admin', { type: 'bearer' })
      .expect(200);
    expect(lista.body).toEqual(
      expect.arrayContaining([expect.objectContaining({ id })]),
    );
    await api()
      .get(`/api/categorias/${id}`)
      .auth('admin', { type: 'bearer' })
      .expect(200);
    const alterada = await api()
      .patch(`/api/categorias/${id}`)
      .auth('admin', { type: 'bearer' })
      .send({ nome: nome('Renomeada') })
      .expect(200);
    expect(alterada.body).toMatchObject({ nome: nome('Renomeada') });
    await api()
      .delete(`/api/categorias/${id}`)
      .auth('admin', { type: 'bearer' })
      .expect(204);
    await api()
      .get(`/api/categorias/${id}`)
      .auth('admin', { type: 'bearer' })
      .expect(404);
    await api()
      .patch(`/api/categorias/${id}`)
      .auth('admin', { type: 'bearer' })
      .send({ nome: 'Inexistente' })
      .expect(404);
    await api()
      .delete(`/api/categorias/${id}`)
      .auth('admin', { type: 'bearer' })
      .expect(404);
  });

  it('recusa categorias duplicadas na criação e edição', async () => {
    await api()
      .post('/api/categorias')
      .auth('admin', { type: 'bearer' })
      .send({ nome: nome('Expediente') })
      .expect(409);
    await api()
      .patch(`/api/categorias/${categorias[1]}`)
      .auth('admin', { type: 'bearer' })
      .send({ nome: nome('Expediente') })
      .expect(409);
  });

  it('cria produtos sem código e permite limpar os opcionais; desativa e reativa', async () => {
    const produto = await criarProduto({ marca: 'Teste', modelo: 'Modelo 1' });
    await criarProduto(); // vários produtos sem código, sem falsa duplicidade
    const detalhe = await api()
      .get(`/api/produtos/${produto.id}`)
      .auth('admin', { type: 'bearer' })
      .expect(200);
    expect(detalhe.body).toMatchObject({
      codigo: null,
      ativo: true,
      categoria: { id: categorias[0] },
    });
    const alterado = await api()
      .patch(`/api/produtos/${produto.id}`)
      .auth('admin', { type: 'bearer' })
      .send({
        codigo: nome('COD'),
        descricao: 'Descrição corrigida',
        unidade: 'und',
        categoriaId: categorias[1],
        marca: null,
        modelo: null,
        ativo: false,
      })
      .expect(200);
    expect(alterado.body).toMatchObject({
      descricao: 'Descrição corrigida',
      unidade: 'und',
      categoriaId: categorias[1],
      marca: null,
      modelo: null,
      ativo: false,
    });
    await api()
      .patch(`/api/produtos/${produto.id}`)
      .auth('admin', { type: 'bearer' })
      .send({ codigo: null, ativo: true })
      .expect(200);
    await api()
      .delete(`/api/produtos/${produto.id}`)
      .auth('admin', { type: 'bearer' })
      .expect(204);
    await api()
      .get(`/api/produtos/${produto.id}`)
      .auth('admin', { type: 'bearer' })
      .expect(404);
    await api()
      .patch(`/api/produtos/${produto.id}`)
      .auth('admin', { type: 'bearer' })
      .send({ ativo: true })
      .expect(404);
    await api()
      .delete(`/api/produtos/${produto.id}`)
      .auth('admin', { type: 'bearer' })
      .expect(404);
  });

  it('recusa código duplicado e categoria inexistente na criação e edição', async () => {
    const codigo = nome('UNICO');
    const primeiro = await criarProduto({ codigo });
    const segundo = await criarProduto();
    await api()
      .post('/api/produtos')
      .auth('admin', { type: 'bearer' })
      .send(dadosProduto({ codigo }))
      .expect(409);
    await api()
      .patch(`/api/produtos/${segundo.id}`)
      .auth('admin', { type: 'bearer' })
      .send({ codigo })
      .expect(409);
    await api()
      .post('/api/produtos')
      .auth('admin', { type: 'bearer' })
      .send(dadosProduto({ categoriaId: 2147483647 }))
      .expect(400);
    await api()
      .patch(`/api/produtos/${primeiro.id}`)
      .auth('admin', { type: 'bearer' })
      .send({ categoriaId: 2147483647 })
      .expect(400);
  });

  it('combina busca sem diferenciar maiúsculas com filtros de tipo, categoria e ativo=false', async () => {
    const alvo = await criarProduto({
      descricao: nome('Caneta Azul'),
      codigo: nome('BUSCA'),
    });
    await api()
      .patch(`/api/produtos/${alvo.id}`)
      .auth('admin', { type: 'bearer' })
      .send({ ativo: false })
      .expect(200);
    await criarProduto({ descricao: nome('Caneta Ativa') });
    await criarProduto({
      descricao: nome('Caneta Patrimonial'),
      tipoControle: 'PATRIMONIAL',
    });
    const resposta = await api()
      .get('/api/produtos')
      .query({
        busca: 'caneta',
        categoriaId: categorias[0],
        tipoControle: 'CONSUMO',
        ativo: false,
      })
      .auth('admin', { type: 'bearer' })
      .expect(200);
    expect((resposta.body as { id: number }[]).map((p) => p.id)).toEqual([
      alvo.id,
    ]);
    const porCodigo = await api()
      .get('/api/produtos')
      .query({ busca: nome('busca') })
      .auth('admin', { type: 'bearer' })
      .expect(200);
    expect((porCodigo.body as { id: number }[]).map((p) => p.id)).toEqual([
      alvo.id,
    ]);
  });

  it('protege categoria em uso, produto com bem e tipo patrimonial já utilizado', async () => {
    const produto = await criarProduto({ tipoControle: 'PATRIMONIAL' });
    const bem = await prisma.bem.create({
      data: {
        produtoId: produto.id,
        estoqueId: estoques[0],
        numeroSerie: sufixo,
      },
    });
    bens.push(bem.id);
    await api()
      .delete(`/api/categorias/${categorias[0]}`)
      .auth('admin', { type: 'bearer' })
      .expect(400);
    await api()
      .delete(`/api/produtos/${produto.id}`)
      .auth('admin', { type: 'bearer' })
      .expect(400);
    await api()
      .patch(`/api/produtos/${produto.id}`)
      .auth('admin', { type: 'bearer' })
      .send({ tipoControle: 'CONSUMO' })
      .expect(409);
    await api()
      .patch(`/api/produtos/${produto.id}`)
      .auth('admin', { type: 'bearer' })
      .send({ tipoControle: 'PATRIMONIAL', ativo: false })
      .expect(200);
  });

  it('permite corrigir tipo sem histórico, mas não reclassificar nem excluir produto movimentado', async () => {
    const produto = await criarProduto();
    await api()
      .patch(`/api/produtos/${produto.id}`)
      .auth('admin', { type: 'bearer' })
      .send({ tipoControle: 'PATRIMONIAL' })
      .expect(200);
    await api()
      .patch(`/api/produtos/${produto.id}`)
      .auth('admin', { type: 'bearer' })
      .send({ tipoControle: 'CONSUMO' })
      .expect(200);
    const movimento = await prisma.movimentacao.create({
      data: {
        produtoId: produto.id,
        estoqueId: estoques[0],
        tipo: 'ENTRADA',
        quantidade: 1,
        usuarioId: usuarios[0],
      },
    });
    movimentos.push(movimento.id);
    await api()
      .patch(`/api/produtos/${produto.id}`)
      .auth('admin', { type: 'bearer' })
      .send({ tipoControle: 'PATRIMONIAL' })
      .expect(409);
    await api()
      .delete(`/api/produtos/${produto.id}`)
      .auth('admin', { type: 'bearer' })
      .expect(400);
  });

  it('valida corpos, IDs e filtros inválidos sem coerção de tipos nos corpos', async () => {
    for (const corpo of [
      {},
      { nome: null },
      { nome: ' ' },
      { nome: 'Teste', campoExtra: 1 },
    ]) {
      await api()
        .post('/api/categorias')
        .auth('admin', { type: 'bearer' })
        .send(corpo)
        .expect(400);
    }
    await api()
      .patch(`/api/categorias/${categorias[0]}`)
      .auth('admin', { type: 'bearer' })
      .send({ nome: null })
      .expect(400);
    for (const campos of [
      { descricao: null },
      { descricao: ' ' },
      { codigo: '' },
      { categoriaId: '1' },
      { categoriaId: 0 },
      { tipoControle: 'OUTRO' },
      { campoExtra: true },
    ]) {
      await api()
        .post('/api/produtos')
        .auth('admin', { type: 'bearer' })
        .send(dadosProduto(campos))
        .expect(400);
    }
    const produto = await criarProduto();
    for (const corpo of [
      { descricao: null },
      { categoriaId: null },
      { tipoControle: null },
      { ativo: null },
      { ativo: 'false' },
    ]) {
      await api()
        .patch(`/api/produtos/${produto.id}`)
        .auth('admin', { type: 'bearer' })
        .send(corpo)
        .expect(400);
    }
    for (const query of [
      { ativo: 'sim' },
      { categoriaId: 'abc' },
      { categoriaId: '1.5' },
      { tipoControle: 'OUTRO' },
      { estoqueId: '1' },
    ]) {
      await api()
        .get('/api/produtos')
        .query(query)
        .auth('admin', { type: 'bearer' })
        .expect(400);
    }
    await api()
      .get('/api/produtos/invalido')
      .auth('admin', { type: 'bearer' })
      .expect(400);
    await api()
      .get('/api/categorias/invalido')
      .auth('admin', { type: 'bearer' })
      .expect(400);
    for (const recurso of ['categorias', 'produtos']) {
      for (const id of ['0', '-1', '1.5', '1e3', '2147483648']) {
        await api()
          .get(`/api/${recurso}/${id}`)
          .auth('admin', { type: 'bearer' })
          .expect(400);
        await api()
          .patch(`/api/${recurso}/${id}`)
          .auth('admin', { type: 'bearer' })
          .send({})
          .expect(400);
        await api()
          .delete(`/api/${recurso}/${id}`)
          .auth('admin', { type: 'bearer' })
          .expect(400);
      }
    }
  });
});
