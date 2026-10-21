import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from './../src/app.module';
import { configurarApp } from './../src/app.setup';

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
});
