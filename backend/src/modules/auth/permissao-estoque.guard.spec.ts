import { BadRequestException, ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PermissaoEstoqueGuard } from './permissao-estoque.guard';
import { PermissoesEstoqueService } from './permissoes-estoque.service';

describe('PermissaoEstoqueGuard', () => {
  const usuario = { id: 1, papeis: [] };
  let verificar: jest.Mock;
  let opcoes: { nivel: string; campo: string };
  let guard: PermissaoEstoqueGuard;

  function contexto(params: object, body?: object) {
    return {
      getHandler: () => undefined,
      switchToHttp: () => ({
        getRequest: () => ({ params, body, usuario }),
      }),
    } as unknown as ExecutionContext;
  }

  beforeEach(() => {
    verificar = jest.fn().mockResolvedValue(undefined);
    opcoes = { nivel: 'GERENCIAR', campo: 'estoqueId' };
    const reflector = { get: () => opcoes } as unknown as Reflector;
    guard = new PermissaoEstoqueGuard(reflector, {
      verificar,
    } as unknown as PermissoesEstoqueService);
  });

  it('lê o estoque do parâmetro da rota', async () => {
    await expect(guard.canActivate(contexto({ estoqueId: '4' }))).resolves.toBe(
      true,
    );
    expect(verificar).toHaveBeenCalledWith(usuario, 4, 'GERENCIAR');
  });

  it('se não houver parâmetro, lê do corpo', async () => {
    await guard.canActivate(contexto({}, { estoqueId: 9 }));
    expect(verificar).toHaveBeenCalledWith(usuario, 9, 'GERENCIAR');
  });

  it('usa o campo configurado', async () => {
    opcoes = { nivel: 'CONSULTAR', campo: 'id' };
    await guard.canActivate(contexto({ id: '2' }));
    expect(verificar).toHaveBeenCalledWith(usuario, 2, 'CONSULTAR');
  });

  it.each([[{}], [{ estoqueId: 'abc' }], [{ estoqueId: '0' }]])(
    'recusa estoque ausente ou inválido: %j',
    async (params) => {
      await expect(guard.canActivate(contexto(params))).rejects.toThrow(
        BadRequestException,
      );
      expect(verificar).not.toHaveBeenCalled();
    },
  );

  it('propaga o 404/403 da verificação', async () => {
    verificar.mockRejectedValue(new Error('403'));
    await expect(
      guard.canActivate(contexto({ estoqueId: '4' })),
    ).rejects.toThrow('403');
  });
});
