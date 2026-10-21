import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { UsuariosService } from '../usuarios/usuarios.service';
import { ROTA_PUBLICA } from './publico.decorator';
import { TokenService } from './token.service';
import { RequisicaoAutenticada } from './usuario-autenticado';

// Registrado como guard global: toda rota exige token, exceto as marcadas com @Publico().
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly tokens: TokenService,
    private readonly usuarios: UsuariosService,
  ) {}

  async canActivate(contexto: ExecutionContext): Promise<boolean> {
    const publica = this.reflector.getAllAndOverride<boolean>(ROTA_PUBLICA, [
      contexto.getHandler(),
      contexto.getClass(),
    ]);
    if (publica) {
      return true;
    }

    const requisicao = contexto
      .switchToHttp()
      .getRequest<RequisicaoAutenticada>();
    const { papeis, ...dados } = await this.tokens.autenticar(
      requisicao.headers.authorization,
    );

    const usuario = await this.usuarios.sincronizar(dados);
    if (!usuario.ativo) {
      throw new ForbiddenException('Usuário desativado.');
    }

    requisicao.usuario = {
      id: usuario.id,
      keycloakId: usuario.keycloakId,
      username: usuario.username,
      nome: usuario.nome,
      email: usuario.email,
      papeis,
    };
    return true;
  }
}
