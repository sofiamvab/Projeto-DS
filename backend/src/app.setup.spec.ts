// Configuração de segurança aplicada a toda a API (ESCOPO §11).
//
// Monta um módulo mínimo, com um controller de mentira, em vez do AppModule:
// assim o teste roda na CI sem PostgreSQL, e exercita só o que o
// `configurarApp` acrescenta. O AppModule é coberto pelos testes e2e.
import { Controller, Get, INestApplication, Module } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { configurarApp } from './app.setup';

@Controller('exemplo')
class ExemploController {
  @Get()
  listar() {
    return { ok: true };
  }
}

@Module({ controllers: [ExemploController] })
class ModuloDeTeste {}

describe('configurarApp — segurança', () => {
  let app: INestApplication<App>;
  const ambienteOriginal = process.env.NODE_ENV;

  async function subir() {
    const modulo = await Test.createTestingModule({
      imports: [ModuloDeTeste],
    }).compile();
    app = modulo.createNestApplication();
    configurarApp(app);
    await app.init();
    return request(app.getHttpServer());
  }

  afterEach(async () => {
    process.env.NODE_ENV = ambienteOriginal;
    await app?.close();
  });

  describe('cabeçalhos de segurança', () => {
    it('responde com os cabeçalhos do helmet', async () => {
      // Técnica: partição (válida: resposta comum) — Requisito: ESCOPO §11
      const api = await subir();
      const r = await api.get('/api/exemplo').expect(200);
      expect(r.headers['x-content-type-options']).toBe('nosniff');
      expect(r.headers['x-frame-options']).toBeDefined();
      expect(r.headers['strict-transport-security']).toBeDefined();
    });

    it('não revela qual servidor está por trás', async () => {
      // Técnica: partição (inválida: cabeçalho que entrega a stack) — Requisito: ESCOPO §11
      const api = await subir();
      const r = await api.get('/api/exemplo').expect(200);
      expect(r.headers['x-powered-by']).toBeUndefined();
    });
  });

  describe('documentação da API', () => {
    it('fica disponível fora de produção', async () => {
      // Técnica: partição (válida: ambiente de desenvolvimento) — Requisito: ESCOPO §11 (Qualidade)
      process.env.NODE_ENV = 'development';
      const api = await subir();
      await api.get('/api/docs-json').expect(200);
    });

    it('não é publicada em produção', async () => {
      // Técnica: partição (inválida: produção) — Requisito: ESCOPO §11
      // O Swagger descreve todas as rotas, parâmetros e respostas da API.
      process.env.NODE_ENV = 'production';
      const api = await subir();
      await api.get('/api/docs-json').expect(404);
      await api.get('/api/docs').expect(404);
    });

    it('fechar a documentação não derruba as rotas normais', async () => {
      // Técnica: partição (válida: produção, rota comum) — Requisito: MVP
      process.env.NODE_ENV = 'production';
      const api = await subir();
      await api.get('/api/exemplo').expect(200);
    });
  });
});
