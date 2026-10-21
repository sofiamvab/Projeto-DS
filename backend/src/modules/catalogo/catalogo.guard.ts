import {
  applyDecorators,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UseGuards,
} from '@nestjs/common';
import { ApiForbiddenResponse } from '@nestjs/swagger';
import { NivelPermissao } from '../../generated/prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import {
  PAPEL_ADMIN,
  RequisicaoAutenticada,
} from '../auth/usuario-autenticado';

// Catálogo global compartilhado: a autorização não concede acesso aos dados
// operacionais dos estoques. Esses continuam sujeitos às permissões locais.
@Injectable()
export class CatalogoGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}

  async canActivate(contexto: ExecutionContext): Promise<boolean> {
    const requisicao = contexto
      .switchToHttp()
      .getRequest<RequisicaoAutenticada>();
    const { usuario } = requisicao;
    if (!usuario) throw new ForbiddenException('Usuário não autenticado.');
    if (usuario.papeis.includes(PAPEL_ADMIN)) return true;

    const escrita = !['GET', 'HEAD'].includes(requisicao.method);
    const permissoes = await this.prisma.permissaoEstoque.count({
      where: {
        grupo: { membros: { some: { usuarioId: usuario.id } } },
        ...(escrita ? { nivel: NivelPermissao.GERENCIAR } : {}),
      },
    });
    if (!permissoes) {
      throw new ForbiddenException(
        escrita
          ? 'É necessário gerenciar ao menos um estoque para alterar o catálogo.'
          : 'É necessário acesso a ao menos um estoque para consultar o catálogo.',
      );
    }
    return true;
  }
}

export const AcessoCatalogo = () =>
  applyDecorators(
    UseGuards(CatalogoGuard),
    ApiForbiddenResponse({
      description: 'Sem permissão para acessar o catálogo',
    }),
  );
