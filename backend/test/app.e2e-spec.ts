import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from './../src/app.module';
import { configurarApp } from './../src/app.setup';
import { PrismaService } from './../src/prisma/prisma.service';

// Precisa do PostgreSQL rodando (o login grava o usuário no banco).
describe('API (e2e)', () => {
  let app: INestApplication<App>;

  // AUTH_DEV_USUARIO é lido quando a aplicação sobe, por isso cada teste
  // define o valor antes de criar a aplicação (sobrepõe o .env).
  async function subirApp(authDevUsuario: string) {
    process.env.AUTH_DEV_USUARIO = authDevUsuario;
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    configurarApp(app);
    await app.init();
  }

  afterEach(async () => {
    await app.close();
  });

  describe('com login normal', () => {
    beforeEach(() => subirApp(''));

    it('GET /api/health não exige login', () => {
      return request(app.getHttpServer())
        .get('/api/health')
        .expect(200)
        .expect({ status: 'ok' });
    });

    it('GET /api/docs-json publica o Swagger', () => {
      return request(app.getHttpServer()).get('/api/docs-json').expect(200);
    });

    it('GET /api/auth/eu sem token responde 401', () => {
      return request(app.getHttpServer()).get('/api/auth/eu').expect(401);
    });
  });

  describe('com usuário fixo de desenvolvimento', () => {
    beforeEach(() => subirApp('admin'));

    it('GET /api/auth/eu devolve o usuário e grava no banco', async () => {
      const resposta = await request(app.getHttpServer())
        .get('/api/auth/eu')
        .expect(200);

      expect(resposta.body).toMatchObject({
        keycloakId: 'dev-admin',
        username: 'admin.dev',
        papeis: ['admin'],
      });
      const corpo = resposta.body as { id: unknown };
      expect(typeof corpo.id).toBe('number');
    });
  });

  describe('grupos e permissões', () => {
    const NOME_GRUPO = 'Grupo e2e';
    const NOME_ESTOQUE = 'Estoque e2e';

    // O CRUD de estoques é da Frente 2; aqui o estoque é criado direto no banco.
    async function limpar() {
      const prisma = app.get(PrismaService);
      await prisma.grupo.deleteMany({ where: { nome: NOME_GRUPO } });
      await prisma.estoque.deleteMany({ where: { nome: NOME_ESTOQUE } });
    }

    it('admin cria grupo, adiciona membro e dá permissão no estoque', async () => {
      await subirApp('admin');
      await limpar();
      const servidor = app.getHttpServer();
      const prisma = app.get(PrismaService);
      const estoque = await prisma.estoque.create({
        data: { nome: NOME_ESTOQUE },
      });
      const eu = (await request(servidor).get('/api/auth/eu')).body as {
        id: number;
      };

      const grupo = (
        await request(servidor)
          .post('/api/grupos')
          .send({ nome: NOME_GRUPO })
          .expect(201)
      ).body as { id: number };

      await request(servidor)
        .post('/api/grupos')
        .send({ nome: NOME_GRUPO })
        .expect(409); // nome duplicado
      await request(servidor)
        .post('/api/grupos')
        .send({ nome: NOME_GRUPO, extra: 1 })
        .expect(400); // campo fora do DTO

      await request(servidor)
        .put(`/api/grupos/${grupo.id}/membros/${eu.id}`)
        .expect(200);
      await request(servidor)
        .put(`/api/grupos/${grupo.id}/permissoes/${estoque.id}`)
        .send({ nivel: 'GERENCIAR' })
        .expect(200);
      await request(servidor)
        .put(`/api/grupos/${grupo.id}/permissoes/${estoque.id}`)
        .send({ nivel: 'QUALQUER' })
        .expect(400);

      const detalhe = (
        await request(servidor).get(`/api/grupos/${grupo.id}`).expect(200)
      ).body as {
        membros: { usuario: { id: number } }[];
        permissoes: { nivel: string; estoque: { nome: string } }[];
      };
      expect(detalhe.membros.map((m) => m.usuario.id)).toEqual([eu.id]);
      expect(detalhe.permissoes).toEqual([
        expect.objectContaining({
          nivel: 'GERENCIAR',
          estoque: expect.objectContaining({ nome: NOME_ESTOQUE }) as unknown,
        }),
      ]);

      await request(servidor)
        .patch(`/api/usuarios/${eu.id}`)
        .send({ ativo: false })
        .expect(400); // não pode desativar a si mesmo

      await request(servidor).delete(`/api/grupos/${grupo.id}`).expect(204);
      await request(servidor).get(`/api/grupos/${grupo.id}`).expect(404);
      await limpar();
    });

    it('gestor não acessa grupos nem usuários', async () => {
      await subirApp('gestor');
      await request(app.getHttpServer()).get('/api/grupos').expect(403);
      await request(app.getHttpServer()).get('/api/usuarios').expect(403);
    });
  });
});
