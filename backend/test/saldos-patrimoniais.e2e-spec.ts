import { randomUUID } from 'node:crypto';
import { INestApplication, UnauthorizedException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { configurarApp } from '../src/app.setup';
import { SituacaoBem } from '../src/generated/prisma/client';
import { TokenService } from '../src/modules/auth/token.service';
import { PrismaService } from '../src/prisma/prisma.service';

describe('S-01: saldo patrimonial por estoque e situação (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  const chave = randomUUID();
  const usuarios: number[] = [];
  const estoques: number[] = [];
  const categorias: number[] = [];
  const produtos: number[] = [];
  let grupoId: number;
  let notebook: number;
  let projetor: number;
  let todosEstados: number;
  let semBens: number;
  let consumo: number;
  const api = () => request(app.getHttpServer());
  const consultar = (caminho: string, perfil = 'admin') =>
    api()
      .get(caminho)
      .set('Authorization', 'Bearer ' + perfil);
  const saldo = (estoqueId: number, produtoId: number) =>
    `/api/estoques/${estoqueId}/saldos/${produtoId}`;

  beforeAll(async () => {
    const modulo = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(TokenService)
      .useValue({
        autenticar: (header?: string) => {
          const perfil = header?.replace('Bearer ', '');
          if (!perfil) throw new UnauthorizedException();
          return {
            keycloakId: chave + perfil,
            username: chave + perfil,
            nome: 'Teste ' + perfil,
            email: null,
            papeis: perfil === 'admin' ? ['admin'] : [],
          };
        },
      })
      .compile();
    app = modulo.createNestApplication();
    configurarApp(app);
    await app.init();
    prisma = app.get(PrismaService);
    for (const perfil of ['admin', 'consulta', 'sem-acesso']) {
      const r = await consultar('/api/auth/eu', perfil).expect(200);
      usuarios.push((r.body as { id: number }).id);
    }
    for (const nome of ['A', 'B']) {
      estoques.push(
        (await prisma.estoque.create({ data: { nome: chave + nome } })).id,
      );
      categorias.push(
        (await prisma.categoria.create({ data: { nome: chave + nome } })).id,
      );
    }
    grupoId = (
      await prisma.grupo.create({
        data: {
          nome: chave,
          membros: { create: { usuarioId: usuarios[1] } },
          permissoes: {
            create: { estoqueId: estoques[0], nivel: 'CONSULTAR' },
          },
        },
      })
    ).id;
    for (const [descricao, tipoControle, categoriaId] of [
      ['Notebook', 'PATRIMONIAL', categorias[0]],
      ['Projetor', 'PATRIMONIAL', categorias[1]],
      ['Todos estados', 'PATRIMONIAL', categorias[0]],
      ['Sem bens', 'PATRIMONIAL', categorias[0]],
      ['Papel', 'CONSUMO', categorias[0]],
    ] as const) {
      produtos.push(
        (
          await prisma.produto.create({
            data: {
              descricao: descricao + chave,
              tipoControle,
              categoriaId,
              unidade: 'und',
              codigo: descricao + chave,
            },
          })
        ).id,
      );
    }
    [notebook, projetor, todosEstados, semBens, consumo] = produtos;
    await prisma.bem.createMany({
      data: [
        {
          produtoId: notebook,
          estoqueId: estoques[0],
          situacao: 'DISPONIVEL',
          numeroSerie: chave + '1',
        },
        {
          produtoId: notebook,
          estoqueId: estoques[0],
          situacao: 'DISPONIVEL',
          numeroSerie: chave + '2',
        },
        {
          produtoId: notebook,
          estoqueId: estoques[0],
          situacao: 'EMPRESTADO',
          numeroSerie: chave + '3',
        },
        {
          produtoId: notebook,
          estoqueId: estoques[1],
          situacao: 'DISPONIVEL',
          numeroSerie: chave + '4',
        },
        {
          produtoId: projetor,
          estoqueId: estoques[0],
          situacao: 'EM_USO',
          numeroSerie: chave + '5',
        },
        ...Object.values(SituacaoBem).map((situacao) => ({
          produtoId: todosEstados,
          estoqueId: estoques[0],
          situacao,
          numeroSerie: chave + situacao,
        })),
      ],
    });
    await prisma.movimentacao.createMany({
      data: [
        {
          tipo: 'ENTRADA',
          produtoId: notebook,
          estoqueId: estoques[0],
          quantidade: 100,
          usuarioId: usuarios[0],
        },
        {
          tipo: 'ENTRADA',
          produtoId: consumo,
          estoqueId: estoques[0],
          quantidade: 5,
          usuarioId: usuarios[0],
        },
      ],
    });
    await prisma.estoqueMinimo.createMany({
      data: [
        { produtoId: notebook, estoqueId: estoques[0], quantidadeMinima: 999 },
        { produtoId: consumo, estoqueId: estoques[0], quantidadeMinima: 5 },
      ],
    });
  }, 60000);

  afterAll(async () => {
    if (prisma) {
      const filtro = { produtoId: { in: produtos } };
      await prisma.movimentacao.deleteMany({ where: filtro });
      await prisma.bem.deleteMany({ where: filtro });
      await prisma.estoqueMinimo.deleteMany({ where: filtro });
      await prisma.produto.deleteMany({ where: { id: { in: produtos } } });
      await prisma.categoria.deleteMany({ where: { id: { in: categorias } } });
      if (grupoId) await prisma.grupo.delete({ where: { id: grupoId } });
      await prisma.estoque.deleteMany({ where: { id: { in: estoques } } });
      await prisma.usuario.deleteMany({ where: { id: { in: usuarios } } });
    }
    await app?.close();
  });

  it('CT-F-07: conta os bens por situação e não suas movimentações', async () => {
    const r = await consultar(saldo(estoques[0], notebook)).expect(200);
    expect(r.body).toMatchObject({
      saldo: 3,
      porSituacao: { DISPONIVEL: 2, EMPRESTADO: 1, BAIXADO: 0 },
      quantidadeMinima: null,
      estoqueBaixo: false,
    });
    const outro = await consultar(saldo(estoques[1], notebook)).expect(200);
    expect(outro.body).toMatchObject({
      saldo: 1,
      porSituacao: { DISPONIVEL: 1, EMPRESTADO: 0 },
    });
  });

  it('conta todas as situações, inclusive estados finais, sem confundir total com disponível', async () => {
    const r = await consultar(saldo(estoques[0], todosEstados)).expect(200);
    expect(r.body).toMatchObject({ saldo: 7 });
    expect((r.body as { porSituacao: object }).porSituacao).toEqual(
      Object.fromEntries(Object.values(SituacaoBem).map((s) => [s, 1])),
    );
  });

  it('retorna zero por situação para um produto sem bens no estoque', async () => {
    const r = await consultar(saldo(estoques[0], semBens)).expect(200);
    expect(r.body).toMatchObject({ saldo: 0 });
    expect((r.body as { porSituacao: object }).porSituacao).toEqual(
      Object.fromEntries(Object.values(SituacaoBem).map((s) => [s, 0])),
    );
  });

  it('lista consumo e patrimônio sem mudar o mínimo do consumo', async () => {
    const r = await consultar(`/api/estoques/${estoques[0]}/saldos`).expect(
      200,
    );
    expect(r.body).toHaveLength(4);
    expect(r.body).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          produto: expect.objectContaining({ id: notebook }),
          saldo: 3,
          porSituacao: {
            ...Object.fromEntries(
              Object.values(SituacaoBem).map((s) => [s, 0]),
            ),
            DISPONIVEL: 2,
            EMPRESTADO: 1,
          },
        }),
        expect.objectContaining({
          produto: expect.objectContaining({ id: consumo }),
          saldo: 5,
          quantidadeMinima: 5,
          estoqueBaixo: true,
        }),
      ]),
    );
    const b = await consultar(`/api/estoques/${estoques[1]}/saldos`).expect(
      200,
    );
    expect(b.body).toHaveLength(1);
  });

  it('aplica busca e categoria também ao patrimônio', async () => {
    const base = `/api/estoques/${estoques[0]}/saldos`;
    const busca = await consultar(base + '?busca=NOTEBOOK').expect(200);
    expect(busca.body).toEqual([
      expect.objectContaining({
        produto: expect.objectContaining({ id: notebook }),
      }),
    ]);
    const categoria = await consultar(
      base + '?categoriaId=' + categorias[1],
    ).expect(200);
    expect(categoria.body).toEqual([
      expect.objectContaining({
        produto: expect.objectContaining({ id: projetor }),
      }),
    ]);
    const nenhum = await consultar(base + '?busca=inexistente').expect(200);
    expect(nenhum.body).toEqual([]);
  });

  it('preserva autenticação e permissão por estoque', async () => {
    await api().get(saldo(estoques[0], notebook)).expect(401);
    await consultar(saldo(estoques[0], notebook), 'consulta').expect(200);
    await consultar(saldo(estoques[1], notebook), 'consulta').expect(404);
    await consultar(saldo(estoques[0], notebook), 'sem-acesso').expect(404);
    await consultar(`/api/estoques/${estoques[0]}/saldos`, 'sem-acesso').expect(
      404,
    );
  });

  it('inclui patrimônio nos saldos do dashboard consumidos pelo relatório', async () => {
    const r = await consultar('/api/dashboard', 'consulta').expect(200);
    expect((r.body as { saldos: object[] }).saldos).toEqual([
      expect.objectContaining({
        estoque: expect.objectContaining({ id: estoques[0] }),
        saldos: expect.arrayContaining([
          expect.objectContaining({
            produto: expect.objectContaining({ id: notebook }),
            saldo: 3,
          }),
        ]),
      }),
    ]);
  });
});
