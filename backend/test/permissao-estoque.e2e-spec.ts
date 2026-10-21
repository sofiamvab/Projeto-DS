import { randomUUID } from 'node:crypto';
import {
  Controller,
  Get,
  INestApplication,
  Post,
  UnauthorizedException,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { configurarApp } from '../src/app.setup';
import { PermissaoEstoque } from '../src/modules/auth/permissao-estoque.guard';
import { PermissoesEstoqueService } from '../src/modules/auth/permissoes-estoque.service';
import { DadosToken, TokenService } from '../src/modules/auth/token.service';
import { UsuarioAtual } from '../src/modules/auth/usuario-atual.decorator';
import type { UsuarioAutenticado } from '../src/modules/auth/usuario-autenticado';
import { PrismaService } from '../src/prisma/prisma.service';

// Precisa do PostgreSQL. Identidades de teste no lugar do Keycloak; guards,
// sincronização de usuários e banco são reais. Tudo é removido ao final.
const sufixo = randomUUID();
const idsDoTeste: number[] = [];

// Rotas que existem só neste teste, para exercitar o decorator.
@Controller('teste-permissao')
class RotasDeTeste {
  constructor(
    private readonly prisma: PrismaService,
    private readonly permissoes: PermissoesEstoqueService,
  ) {}

  @Get(':estoqueId')
  @PermissaoEstoque('CONSULTAR')
  consultar() {
    return { ok: true };
  }

  @Post()
  @PermissaoEstoque('GERENCIAR')
  gerenciar() {
    // o guard lê o estoqueId direto do corpo da requisição
    return { ok: true };
  }

  @Get()
  async listar(@UsuarioAtual() usuario: UsuarioAutenticado) {
    const estoques = await this.prisma.estoque.findMany({
      where: {
        id: { in: idsDoTeste },
        ...this.permissoes.estoquesVisiveis(usuario),
      },
      orderBy: { nome: 'asc' },
    });
    return estoques.map((e) => e.nome.split(' ')[0]);
  }
}

describe('Permissão por estoque (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  const perfis = ['admin', 'gestor', 'consulta', 'semgrupo'] as const;
  const identidades = Object.fromEntries(
    perfis.map((perfil): [string, DadosToken] => [
      perfil,
      {
        keycloakId: `perm-e2e-${perfil}-${sufixo}`,
        username: `perm-e2e-${perfil}-${sufixo}`,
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
  const estoque: Record<'A' | 'B' | 'C', number> = { A: 0, B: 0, C: 0 };
  let grupoId = 0;

  const como = (perfil: string) => ({
    get: (url: string) =>
      request(app.getHttpServer()).get(url).auth(perfil, { type: 'bearer' }),
    post: (url: string, corpo: object) =>
      request(app.getHttpServer())
        .post(url)
        .send(corpo)
        .auth(perfil, { type: 'bearer' }),
  });

  beforeAll(async () => {
    const modulo = await Test.createTestingModule({
      imports: [AppModule],
      controllers: [RotasDeTeste],
    })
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

    // Cria os usuários pelo próprio login.
    const usuarios: Record<string, number> = {};
    for (const perfil of perfis) {
      const resposta = await como(perfil).get('/api/auth/eu').expect(200);
      usuarios[perfil] = (resposta.body as { id: number }).id;
    }
    for (const rotulo of ['A', 'B', 'C'] as const) {
      const criado = await prisma.estoque.create({
        data: { nome: `${rotulo} ${sufixo}` },
      });
      estoque[rotulo] = criado.id;
      idsDoTeste.push(criado.id);
    }
    // gestor: GERENCIAR em A, CONSULTAR em B, nada em C.
    const grupo = await prisma.grupo.create({
      data: {
        nome: `Grupo ${sufixo}`,
        membros: { create: { usuarioId: usuarios.gestor } },
        permissoes: {
          create: [
            { estoqueId: estoque.A, nivel: 'GERENCIAR' },
            { estoqueId: estoque.B, nivel: 'CONSULTAR' },
          ],
        },
      },
    });
    grupoId = grupo.id;
  });

  afterAll(async () => {
    await prisma.grupo.deleteMany({ where: { id: grupoId } });
    await prisma.estoque.deleteMany({ where: { id: { in: idsDoTeste } } });
    await prisma.usuario.deleteMany({
      where: { keycloakId: { endsWith: sufixo } },
    });
    await app.close();
  });

  it('consultar: gestor vê A e B, não C; sem grupo não vê nada', async () => {
    await como('gestor').get(`/api/teste-permissao/${estoque.A}`).expect(200);
    await como('gestor').get(`/api/teste-permissao/${estoque.B}`).expect(200);
    await como('gestor').get(`/api/teste-permissao/${estoque.C}`).expect(404);
    await como('semgrupo').get(`/api/teste-permissao/${estoque.A}`).expect(404);
  });

  it('consultar: admin e gestor_consulta veem todos', async () => {
    for (const perfil of ['admin', 'consulta']) {
      await como(perfil).get(`/api/teste-permissao/${estoque.C}`).expect(200);
    }
  });

  it('gerenciar: só com GERENCIAR ou admin', async () => {
    const url = '/api/teste-permissao';
    await como('gestor').post(url, { estoqueId: estoque.A }).expect(201);
    await como('gestor').post(url, { estoqueId: estoque.B }).expect(403);
    await como('gestor').post(url, { estoqueId: estoque.C }).expect(404);
    await como('consulta').post(url, { estoqueId: estoque.A }).expect(403);
    await como('semgrupo').post(url, { estoqueId: estoque.A }).expect(404);
    await como('admin').post(url, { estoqueId: estoque.C }).expect(201);
    await como('gestor').post(url, {}).expect(400);
  });

  it('/api/auth/eu diz se o usuário gerencia ou consulta estoques', async () => {
    const resumo = async (perfil: string) =>
      (await como(perfil).get('/api/auth/eu').expect(200)).body as {
        gerenciaEstoques: boolean;
        consultaEstoques: boolean;
      };
    expect(await resumo('gestor')).toMatchObject({
      gerenciaEstoques: true,
      consultaEstoques: true, // CONSULTAR no estoque B
    });
    expect(await resumo('consulta')).toMatchObject({
      gerenciaEstoques: false,
      consultaEstoques: true,
    });
    expect(await resumo('semgrupo')).toMatchObject({
      gerenciaEstoques: false,
      consultaEstoques: false,
    });
  });

  it('listagem filtrada pelos estoques visíveis', async () => {
    const listar = async (perfil: string) =>
      (await como(perfil).get('/api/teste-permissao').expect(200))
        .body as string[];
    expect(await listar('gestor')).toEqual(['A', 'B']);
    expect(await listar('consulta')).toEqual(['A', 'B', 'C']);
    expect(await listar('admin')).toEqual(['A', 'B', 'C']);
    expect(await listar('semgrupo')).toEqual([]);
  });
});
