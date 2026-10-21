import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { UsuarioAutenticado } from '../auth/usuario-autenticado';
import { CatalogoGuard } from './catalogo.guard';

describe('CatalogoGuard', () => {
  let count: jest.Mock;
  let guard: CatalogoGuard;
  const usuario: UsuarioAutenticado = {
    id: 1,
    keycloakId: 'teste',
    username: 'teste',
    nome: 'Teste',
    email: null,
    papeis: [],
  };
  const contexto = (method: string, autenticado?: UsuarioAutenticado) =>
    ({
      switchToHttp: () => ({
        getRequest: () => ({ method, usuario: autenticado }),
      }),
    }) as ExecutionContext;

  beforeEach(() => {
    count = jest.fn();
    guard = new CatalogoGuard({
      permissaoEstoque: { count },
    } as unknown as PrismaService);
  });

  it('não permite acesso sem identidade e não consulta permissões', async () => {
    await expect(guard.canActivate(contexto('GET'))).rejects.toThrow(
      ForbiddenException,
    );
    expect(count).not.toHaveBeenCalled();
  });

  it.each(['GET', 'POST', 'PATCH', 'DELETE'])(
    'admin pode executar %s sem pertencer a grupo',
    async (method) => {
      await expect(
        guard.canActivate(contexto(method, { ...usuario, papeis: ['admin'] })),
      ).resolves.toBe(true);
      expect(count).not.toHaveBeenCalled();
    },
  );

  it.each(['GET', 'HEAD'])(
    '%s aceita vínculo de consulta sem exigir GERENCIAR',
    async (method) => {
      count.mockResolvedValue(1);
      await expect(guard.canActivate(contexto(method, usuario))).resolves.toBe(
        true,
      );
      expect(count).toHaveBeenCalledWith({
        where: { grupo: { membros: { some: { usuarioId: 1 } } } },
      });
    },
  );

  it.each(['POST', 'PATCH', 'DELETE'])(
    '%s exige GERENCIAR em vínculo do próprio usuário',
    async (method) => {
      count.mockResolvedValue(1);
      await expect(guard.canActivate(contexto(method, usuario))).resolves.toBe(
        true,
      );
      expect(count).toHaveBeenCalledWith({
        where: {
          grupo: { membros: { some: { usuarioId: 1 } } },
          nivel: 'GERENCIAR',
        },
      });
    },
  );

  it('papel global de consulta não substitui vínculo com um estoque', async () => {
    count.mockResolvedValue(0);
    await expect(
      guard.canActivate(
        contexto('GET', { ...usuario, papeis: ['gestor_consulta'] }),
      ),
    ).rejects.toThrow(ForbiddenException);
  });

  it('reavalia as permissões na requisição seguinte após revogação', async () => {
    count.mockResolvedValueOnce(1).mockResolvedValueOnce(0);
    await expect(guard.canActivate(contexto('PATCH', usuario))).resolves.toBe(
      true,
    );
    await expect(guard.canActivate(contexto('PATCH', usuario))).rejects.toThrow(
      ForbiddenException,
    );
  });
});
