import { randomUUID } from 'node:crypto';
import { INestApplication, UnauthorizedException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { configurarApp } from '../src/app.setup';
import { TokenService } from '../src/modules/auth/token.service';
import { PrismaService } from '../src/prisma/prisma.service';

describe('Patrimônio, tomadores, empréstimos e termos (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  const chave = randomUUID();
  const usuarios: number[] = [];
  const estoques: number[] = [];
  const bens: number[] = [];
  const tomadores: number[] = [];
  const emprestimos: number[] = [];
  let categoriaId: number;
  let produtoId: number;
  let grupoId: number;
  let emprestimoId: number;
  let itemIds: number[];
  const api = () => request(app.getHttpServer());
  const auth = (perfil = 'admin') => ({ Authorization: 'Bearer ' + perfil });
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
            papeis:
              perfil === 'admin'
                ? ['admin']
                : perfil === 'consulta'
                  ? ['gestor_consulta']
                  : [],
          };
        },
      })
      .compile();
    app = modulo.createNestApplication();
    configurarApp(app);
    await app.init();
    prisma = app.get(PrismaService);
    for (const perfil of ['admin', 'gestor', 'consulta', 'sem-grupo']) {
      const r = await api().get('/api/auth/eu').set(auth(perfil)).expect(200);
      usuarios.push((r.body as { id: number }).id);
    }
    for (let i = 0; i < 2; i++) {
      const r = await api()
        .post('/api/estoques')
        .set(auth())
        .send({ nome: 'Empréstimo ' + chave + i })
        .expect(201);
      estoques.push((r.body as { id: number }).id);
    }
    const g = await prisma.grupo.create({
      data: {
        nome: chave,
        membros: { create: { usuarioId: usuarios[1] } },
        permissoes: { create: { estoqueId: estoques[0], nivel: 'GERENCIAR' } },
      },
    });
    grupoId = g.id;
    const c = await api()
      .post('/api/categorias')
      .set(auth())
      .send({ nome: 'Patrimônio ' + chave })
      .expect(201);
    categoriaId = (c.body as { id: number }).id;
    const p = await api()
      .post('/api/produtos')
      .set(auth())
      .send({
        descricao: 'Notebook ' + chave,
        unidade: 'und',
        categoriaId,
        tipoControle: 'PATRIMONIAL',
      })
      .expect(201);
    produtoId = (p.body as { id: number }).id;
  }, 60000);
  afterAll(async () => {
    if (prisma) {
      await prisma.movimentacao.deleteMany({ where: { produtoId } });
      await prisma.emprestimoItem.deleteMany({
        where: { emprestimoId: { in: emprestimos } },
      });
      await prisma.emprestimo.deleteMany({
        where: { id: { in: emprestimos } },
      });
      await prisma.bem.deleteMany({ where: { id: { in: bens } } });
      await prisma.tomador.deleteMany({ where: { id: { in: tomadores } } });
      if (produtoId) await prisma.produto.delete({ where: { id: produtoId } });
      if (categoriaId)
        await prisma.categoria.delete({ where: { id: categoriaId } });
      if (grupoId) await prisma.grupo.delete({ where: { id: grupoId } });
      await prisma.estoque.deleteMany({ where: { id: { in: estoques } } });
      await prisma.auditoria.deleteMany({
        where: { usuarioId: { in: usuarios } },
      });
      await prisma.usuario.deleteMany({ where: { id: { in: usuarios } } });
    }
    await app?.close();
  });
  it('exige campos corretos por vínculo, sem SIAPE para terceirizado', async () => {
    await api()
      .post('/api/tomadores')
      .set(auth())
      .send({ nome: 'Aluno', tipoVinculo: 'ALUNO', cpf: '12345678901' })
      .expect(400);
    const casos = [
      {
        nome: 'Aluno teste',
        tipoVinculo: 'ALUNO',
        cpf: ('1' + Date.now()).slice(-11),
        curso: 'Computação',
        telefone: '81999999999',
        email: 'aluno@example.invalid',
      },
      {
        nome: 'Servidor teste',
        tipoVinculo: 'SERVIDOR',
        siape: chave.slice(0, 20),
        lotacao: 'CIn',
        cargo: 'Técnico',
      },
      {
        nome: 'Terceirizado teste',
        tipoVinculo: 'CELETISTA_TERCEIRIZADO',
        cpf: ('2' + Date.now()).slice(-11),
        lotacao: 'CIn',
        cargo: 'Assistente',
        email: 'colaborador@example.invalid',
      },
    ];
    // CPF distinto, inclusive quando as requisições são rápidas.
    casos[2].cpf = '98765432101';
    for (const dto of casos) {
      const r = await api()
        .post('/api/tomadores')
        .set(auth())
        .send(dto)
        .expect(201);
      tomadores.push((r.body as { id: number }).id);
    }
    await api()
      .post('/api/tomadores')
      .set(auth('consulta'))
      .send(casos[1])
      .expect(403);
    await api().get('/api/tomadores').set(auth('sem-grupo')).expect(403);
    const r = await api()
      .get('/api/tomadores/' + tomadores[0])
      .set(auth('consulta'))
      .expect(200);
    expect((r.body as { cpf: string }).cpf).toBe('***.***.***-**');
    expect((r.body as { telefone: string }).telefone).toBe('(**) *****-****');
  });
  it('cadastra bens e protege o estoque de origem', async () => {
    for (let i = 0; i < 3; i++) {
      const r = await api()
        .post('/api/bens')
        .set(auth())
        .send({
          produtoId,
          estoqueId: estoques[0],
          numeroSerie: chave + i,
          setorProprietario: i === 2 ? 'Gerência de Sistemas' : 'GERINFRA',
        })
        .expect(201);
      bens.push((r.body as { id: number }).id);
    }
    await api()
      .post('/api/bens')
      .set(auth('gestor'))
      .send({ produtoId, estoqueId: estoques[1], numeroSerie: chave + 'outro' })
      .expect(404);
    await api()
      .post('/api/bens')
      .set(auth())
      .send({ produtoId, estoqueId: estoques[0] })
      .expect(400);
  });
  it('não permite estornar a entrada patrimonial pelo fluxo de consumo', async () => {
    const m = await prisma.movimentacao.findFirstOrThrow({
      where: { bemId: bens[0], tipo: 'ENTRADA' },
    });
    await api()
      .post(
        '/api/estoques/' + estoques[0] + '/movimentacoes/' + m.id + '/estorno',
      )
      .set(auth())
      .send({ motivo: 'Teste' })
      .expect(400);
  });
  it('bloqueia bem de outro setor e prazo indefinido para aluno', async () => {
    await api()
      .post('/api/emprestimos')
      .set(auth())
      .send({
        estoqueId: estoques[0],
        tomadorId: tomadores[0],
        bemIds: [bens[2]],
      })
      .expect(409);
    await api()
      .post('/api/emprestimos')
      .set(auth())
      .send({
        estoqueId: estoques[0],
        tomadorId: tomadores[0],
        bemIds: [bens[0]],
        prazoDevolucao: null,
      })
      .expect(400);
  });
  it('registra empréstimo com vários bens e impede emprestar duas vezes', async () => {
    const r = await api()
      .post('/api/emprestimos')
      .set(auth('gestor'))
      .send({
        estoqueId: estoques[0],
        tomadorId: tomadores[0],
        bemIds: bens.slice(0, 2),
      })
      .expect(201);
    emprestimoId = (r.body as { id: number }).id;
    emprestimos.push(emprestimoId);
    expect((r.body as { numeroTermo: string }).numeroTermo).toMatch(
      /^\d+\/\d{4}$/,
    );
    expect(
      await prisma.bem.count({
        where: { id: { in: bens.slice(0, 2) }, situacao: 'EMPRESTADO' },
      }),
    ).toBe(2);
    await api()
      .post('/api/emprestimos')
      .set(auth())
      .send({
        estoqueId: estoques[0],
        tomadorId: tomadores[0],
        bemIds: [bens[0]],
      })
      .expect(409);
    itemIds = (
      await prisma.emprestimoItem.findMany({
        where: { emprestimoId },
        orderBy: { id: 'asc' },
      })
    ).map((i) => i.id);
  });
  it('gera PDF, restringe dados pessoais e valida o upload', async () => {
    await api()
      .get('/api/termos/' + emprestimoId + '/pdf')
      .expect(401);
    await api()
      .get('/api/termos/' + emprestimoId + '/pdf')
      .set(auth('consulta'))
      .expect(403);
    const pdf = await api()
      .get('/api/termos/' + emprestimoId + '/pdf')
      .set(auth('gestor'))
      .expect(200)
      .expect('Content-Type', /application\/pdf/);
    expect(Buffer.isBuffer(pdf.body)).toBe(true);
    await api()
      .post('/api/termos/' + emprestimoId + '/upload')
      .set(auth())
      .expect(400);
    await api()
      .post('/api/termos/' + emprestimoId + '/upload')
      .set(auth())
      .attach('ficheiro', Buffer.from('arquivo inválido'), 'teste.pdf')
      .expect(400);
    await api()
      .post('/api/termos/' + emprestimoId + '/upload')
      .set(auth('consulta'))
      .attach('ficheiro', pdf.body as Buffer, 'termo.pdf')
      .expect(403);
    await api()
      .post('/api/termos/' + emprestimoId + '/upload')
      .set(auth())
      .attach('ficheiro', pdf.body as Buffer, 'termo.pdf')
      .expect(201);
    await api()
      .get('/api/termos/' + emprestimoId + '/assinado')
      .set(auth())
      .expect(200);
    const e = await prisma.emprestimo.findUniqueOrThrow({
      where: { id: emprestimoId },
    });
    if (e.arquivoTermoAssinado) {
      const { unlink } = await import('node:fs/promises');
      await unlink(e.arquivoTermoAssinado);
    }
  });
  it('devolve parcialmente e recusa devolução repetida', async () => {
    await api()
      .post('/api/emprestimos/' + emprestimoId + '/devolucoes')
      .set(auth('gestor'))
      .send({ itemIds: [itemIds[0]], estadoDevolucao: 'Bom estado' })
      .expect(201);
    expect(
      (
        await prisma.emprestimo.findUniqueOrThrow({
          where: { id: emprestimoId },
        })
      ).status,
    ).toBe('DEVOLVIDO_PARCIAL');
    await api()
      .post('/api/emprestimos/' + emprestimoId + '/devolucoes')
      .set(auth())
      .send({ itemIds: [itemIds[0]], estadoDevolucao: 'Bom estado' })
      .expect(409);
    await api()
      .post('/api/emprestimos/' + emprestimoId + '/devolucoes')
      .set(auth())
      .send({ itemIds: [itemIds[1]], estadoDevolucao: 'Bom estado' })
      .expect(201);
    expect(
      (
        await prisma.emprestimo.findUniqueOrThrow({
          where: { id: emprestimoId },
        })
      ).status,
    ).toBe('DEVOLVIDO');
    expect(
      await prisma.movimentacao.count({
        where: { emprestimoId, tipo: 'DEVOLUCAO' },
      }),
    ).toBe(2);
  });
  it('duas retiradas simultâneas do mesmo bem não duplicam o empréstimo', async () => {
    const respostas = await Promise.all(
      [1, 2].map(() =>
        api()
          .post('/api/emprestimos')
          .set(auth())
          .send({
            estoqueId: estoques[0],
            tomadorId: tomadores[1],
            bemIds: [bens[0]],
            prazoDevolucao: null,
          }),
      ),
    );
    for (const r of respostas)
      if (r.status === 201) emprestimos.push((r.body as { id: number }).id);
    expect(respostas.map((r) => r.status).sort()).toEqual([201, 409]);
    expect(
      await prisma.emprestimoItem.count({
        where: { bemId: bens[0], dataDevolucao: null },
      }),
    ).toBe(1);
  });
  it('configurações validam limites e exigem administração', async () => {
    const antes = await api().get('/api/configuracoes').set(auth()).expect(200);
    const config = antes.body as {
      prazoPadraoDias: number;
      unidadeAcautelamento: string;
      alertasAtivos: boolean;
    };
    const original = {
      prazoPadraoDias: config.prazoPadraoDias,
      unidadeAcautelamento: config.unidadeAcautelamento,
      alertasAtivos: config.alertasAtivos,
    };
    await api()
      .patch('/api/configuracoes')
      .set(auth('consulta'))
      .send(original)
      .expect(403);
    await api()
      .patch('/api/configuracoes')
      .set(auth())
      .send({ ...original, prazoPadraoDias: 366 })
      .expect(400);
    await api()
      .patch('/api/configuracoes')
      .set(auth())
      .send({ ...original, prazoPadraoDias: 14 })
      .expect(200);
    await api()
      .patch('/api/configuracoes')
      .set(auth())
      .send(original)
      .expect(200);
  });
  it('termos de outro estoque não são acessíveis pelo ID e há auditoria', async () => {
    const b = await prisma.bem.create({
      data: {
        produtoId,
        estoqueId: estoques[1],
        numeroSerie: chave + 'externo',
      },
    });
    bens.push(b.id);
    const r = await api()
      .post('/api/emprestimos')
      .set(auth())
      .send({ estoqueId: estoques[1], tomadorId: tomadores[2], bemIds: [b.id] })
      .expect(201);
    emprestimos.push((r.body as { id: number }).id);
    await api()
      .get('/api/termos/' + String((r.body as { id: number }).id) + '/pdf')
      .set(auth('gestor'))
      .expect(404);
    const visiveis = await api()
      .get('/api/emprestimos')
      .set(auth('gestor'))
      .expect(200);
    expect(
      (visiveis.body as { estoqueId: number }[]).every(
        (e) => e.estoqueId === estoques[0],
      ),
    ).toBe(true);
    expect(
      await prisma.auditoria.count({ where: { usuarioId: { in: usuarios } } }),
    ).toBeGreaterThan(0);
  });
});
