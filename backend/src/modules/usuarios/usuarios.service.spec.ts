import { PrismaService } from '../../prisma/prisma.service';
import { DadosUsuarioToken, UsuariosService } from './usuarios.service';

describe('UsuariosService.sincronizar', () => {
  const dados: DadosUsuarioToken = {
    keycloakId: 'kc-1',
    username: 'maria',
    nome: 'Maria Souza',
    email: 'maria@cin.ufpe.br',
  };
  const existente = {
    id: 7,
    ...dados,
    ativo: true,
    criadoEm: new Date(),
    atualizadoEm: new Date(),
  };

  let prisma: {
    usuario: { findUnique: jest.Mock; upsert: jest.Mock; update: jest.Mock };
  };
  let service: UsuariosService;

  beforeEach(() => {
    prisma = {
      usuario: { findUnique: jest.fn(), upsert: jest.fn(), update: jest.fn() },
    };
    service = new UsuariosService(prisma as unknown as PrismaService);
  });

  it('cria o usuário no primeiro acesso', async () => {
    prisma.usuario.findUnique.mockResolvedValue(null);
    prisma.usuario.upsert.mockResolvedValue(existente);

    await expect(service.sincronizar(dados)).resolves.toBe(existente);
    expect(prisma.usuario.upsert).toHaveBeenCalledWith(
      expect.objectContaining({ create: dados }),
    );
  });

  it('não grava nada quando os dados não mudaram', async () => {
    prisma.usuario.findUnique.mockResolvedValue(existente);

    await expect(service.sincronizar(dados)).resolves.toBe(existente);
    expect(prisma.usuario.update).not.toHaveBeenCalled();
    expect(prisma.usuario.upsert).not.toHaveBeenCalled();
  });

  it('atualiza quando o nome mudou no Keycloak', async () => {
    prisma.usuario.findUnique.mockResolvedValue(existente);
    prisma.usuario.update.mockResolvedValue({ ...existente, nome: 'Maria S.' });

    await service.sincronizar({ ...dados, nome: 'Maria S.' });
    expect(prisma.usuario.update).toHaveBeenCalledWith({
      where: { id: 7 },
      data: { nome: 'Maria S.', email: dados.email, username: 'maria' },
    });
  });
});

describe('UsuariosService.definirAtivo', () => {
  let prisma: { usuario: { count: jest.Mock; update: jest.Mock } };
  let service: UsuariosService;

  beforeEach(() => {
    prisma = {
      usuario: { count: jest.fn().mockResolvedValue(1), update: jest.fn() },
    };
    service = new UsuariosService(prisma as unknown as PrismaService);
  });

  it('admin não pode desativar a si mesmo', async () => {
    await expect(service.definirAtivo(3, false, 3)).rejects.toThrow(
      'Você não pode desativar a si mesmo.',
    );
    expect(prisma.usuario.update).not.toHaveBeenCalled();
  });

  it('desativa outro usuário', async () => {
    await service.definirAtivo(4, false, 3);
    expect(prisma.usuario.update).toHaveBeenCalledWith({
      where: { id: 4 },
      data: { ativo: false },
    });
  });

  it('responde 404 para usuário inexistente', async () => {
    prisma.usuario.count.mockResolvedValue(0);
    await expect(service.definirAtivo(99, false, 3)).rejects.toThrow(
      'Usuário não encontrado.',
    );
  });
});
