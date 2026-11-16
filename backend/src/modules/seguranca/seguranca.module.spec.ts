// Limite de requisições por IP (ESCOPO §11).
//
// Como em app.setup.spec.ts, monta um módulo mínimo em vez do AppModule, para
// rodar na CI sem PostgreSQL. O limite vem das mesmas variáveis de ambiente
// que a aplicação usa, então o teste exercita a configuração de verdade.
import { Controller, Get, INestApplication, Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { LIMITE_PADRAO, SegurancaModule } from './seguranca.module';

@Controller('exemplo')
class ExemploController {
  @Get()
  listar() {
    return { ok: true };
  }
}

@Module({ controllers: [ExemploController] })
class ModuloDeTeste {}

describe('SegurancaModule — limite de requisições', () => {
  let app: INestApplication<App>;
  const ambiente = { ...process.env };

  async function subir(maximo?: string) {
    if (maximo) process.env.RATE_LIMIT_MAXIMO = maximo;
    const modulo = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({ isGlobal: true, ignoreEnvFile: true }),
        SegurancaModule,
        ModuloDeTeste,
      ],
    }).compile();
    app = modulo.createNestApplication();
    await app.init();
    return request(app.getHttpServer());
  }

  afterEach(async () => {
    process.env = { ...ambiente };
    await app?.close();
  });

  it('responde 429 depois de estourar o limite', async () => {
    // Técnica: valor-limite (limite | limite + 1) — Requisito: ESCOPO §11
    const api = await subir('3');
    for (let i = 0; i < 3; i++) {
      await api.get('/exemplo').expect(200);
    }
    await api.get('/exemplo').expect(429);
  });

  it('deixa passar as requisições dentro do limite', async () => {
    // Técnica: valor-limite (limite exato) — Requisito: MVP
    const api = await subir('3');
    await api.get('/exemplo').expect(200);
    await api.get('/exemplo').expect(200);
    await api.get('/exemplo').expect(200);
  });

  it('o padrão é folgado o bastante para a suíte e2e', () => {
    // Técnica: partição (válida: configuração omitida) — Requisito: ESCOPO §11
    // A suíte e2e dispara mais de 170 requisições do mesmo IP. Um padrão
    // apertado reprovaria os testes em vez de proteger alguém.
    expect(LIMITE_PADRAO).toBeGreaterThanOrEqual(200);
  });
});
