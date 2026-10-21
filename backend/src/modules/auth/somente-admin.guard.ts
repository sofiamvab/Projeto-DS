import {
  applyDecorators,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UseGuards,
} from '@nestjs/common';
import { ApiForbiddenResponse } from '@nestjs/swagger';
import { PAPEL_ADMIN, RequisicaoAutenticada } from './usuario-autenticado';

// Roda depois do AuthGuard global, que já colocou o usuário na requisição.
@Injectable()
export class SomenteAdminGuard implements CanActivate {
  canActivate(contexto: ExecutionContext): boolean {
    const { usuario } = contexto
      .switchToHttp()
      .getRequest<RequisicaoAutenticada>();
    if (!usuario?.papeis.includes(PAPEL_ADMIN)) {
      throw new ForbiddenException('Apenas a administração central.');
    }
    return true;
  }
}

// Uso: @SomenteAdmin() no controller ou na rota.
export const SomenteAdmin = () =>
  applyDecorators(
    UseGuards(SomenteAdminGuard),
    ApiForbiddenResponse({ description: 'Usuário sem papel admin' }),
  );
