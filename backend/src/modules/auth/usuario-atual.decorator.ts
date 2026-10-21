import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { RequisicaoAutenticada } from './usuario-autenticado';

// Injeta no controller o usuário que o AuthGuard colocou na requisição.
// Ex.: listar(@UsuarioAtual() usuario: UsuarioAutenticado)
export const UsuarioAtual = createParamDecorator(
  (_dado: unknown, ctx: ExecutionContext) =>
    ctx.switchToHttp().getRequest<RequisicaoAutenticada>().usuario,
);
