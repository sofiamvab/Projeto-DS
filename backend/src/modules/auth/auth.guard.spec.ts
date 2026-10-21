import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { UsuariosService } from '../usuarios/usuarios.service';
import { AuthGuard } from './auth.guard';
import { TokenService } from './token.service';
import { RequisicaoAutenticada } from './usuario-autenticado';

describe('AuthGuard', () => {
  const dadosToken = {
    keycloakId: 'kc-1',
    username: 'maria',
    nome: 'Maria',
    email: null,
    papeis: ['admin'],
  };
  const usuarioBanco = {
    id: 3,
    keycloakId: 'kc-1',
    username: 'maria',
    nome: 'Maria',
    email: null,
    ativo: true,
    criadoEm: new Date(),
    atualizadoEm: new Date(),
  };

  let reflector: { getAllAndOverride: jest.Mock };
  let tokens: { autenticar: jest.Mock };
  let usuarios: { sincronizar: jest.Mock };
  let guard: AuthGuard;

  function contexto(requisicao: Partial<RequisicaoAutenticada>) {
    return {
      getHandler: () => undefined,
      getClass: () => undefined,
      switchToHttp: () => ({ getRequest: () => requisicao }),
    } as unknown as ExecutionContext;
  }

  beforeEach(() => {
    reflector = { getAllAndOverride: jest.fn().mockReturnValue(false) };
    tokens = { autenticar: jest.fn().mockResolvedValue(dadosToken) };
    usuarios = { sincronizar: jest.fn().mockResolvedValue(usuarioBanco) };
    guard = new AuthGuard(
      reflector as unknown as Reflector,
      tokens as unknown as TokenService,
      usuarios as unknown as UsuariosService,
    );
  });

  it('libera rota @Publico() sem olhar o token', async () => {
    reflector.getAllAndOverride.mockReturnValue(true);
    await expect(guard.canActivate(contexto({ headers: {} }))).resolves.toBe(
      true,
    );
    expect(tokens.autenticar).not.toHaveBeenCalled();
  });

  it('autentica, sincroniza o usuário e coloca na requisição', async () => {
    const requisicao = { headers: { authorization: 'Bearer abc' } };
    await expect(guard.canActivate(contexto(requisicao))).resolves.toBe(true);

    expect(tokens.autenticar).toHaveBeenCalledWith('Bearer abc');
    expect(usuarios.sincronizar).toHaveBeenCalledWith({
      keycloakId: 'kc-1',
      username: 'maria',
      nome: 'Maria',
      email: null,
    });
    expect((requisicao as RequisicaoAutenticada).usuario).toEqual({
      id: 3,
      keycloakId: 'kc-1',
      username: 'maria',
      nome: 'Maria',
      email: null,
      papeis: ['admin'],
    });
  });

  it('propaga o 401 do TokenService', async () => {
    tokens.autenticar.mockRejectedValue(new Error('401'));
    await expect(guard.canActivate(contexto({ headers: {} }))).rejects.toThrow(
      '401',
    );
    expect(usuarios.sincronizar).not.toHaveBeenCalled();
  });

  it('bloqueia usuário desativado', async () => {
    usuarios.sincronizar.mockResolvedValue({ ...usuarioBanco, ativo: false });
    await expect(guard.canActivate(contexto({ headers: {} }))).rejects.toThrow(
      ForbiddenException,
    );
  });
});
