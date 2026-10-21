import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { SomenteAdminGuard } from './somente-admin.guard';
import { UsuarioAutenticado } from './usuario-autenticado';

describe('SomenteAdminGuard', () => {
  const guard = new SomenteAdminGuard();

  function contexto(papeis?: string[]) {
    const usuario = papeis && ({ papeis } as UsuarioAutenticado);
    return {
      switchToHttp: () => ({ getRequest: () => ({ usuario }) }),
    } as unknown as ExecutionContext;
  }

  it('deixa passar quem tem o papel admin', () => {
    expect(guard.canActivate(contexto(['offline_access', 'admin']))).toBe(true);
  });

  it('bloqueia gestor e consulta', () => {
    expect(() => guard.canActivate(contexto([]))).toThrow(ForbiddenException);
    expect(() => guard.canActivate(contexto(['gestor_consulta']))).toThrow(
      ForbiddenException,
    );
  });

  it('bloqueia quando não há usuário na requisição', () => {
    expect(() => guard.canActivate(contexto())).toThrow(ForbiddenException);
  });
});
