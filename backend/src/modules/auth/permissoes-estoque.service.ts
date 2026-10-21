import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { NivelPermissao, Prisma } from '../../generated/prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import {
  PAPEL_ADMIN,
  PAPEL_GESTOR_CONSULTA,
  UsuarioAutenticado,
} from './usuario-autenticado';

// Regras de acesso por estoque (ESCOPO 3 e 5.1):
// - admin: GERENCIAR em todos os estoques;
// - gestor_consulta (papel global): CONSULTAR em todos os estoques;
// - demais: o maior nível entre os grupos do usuário naquele estoque;
// - sem acesso: o estoque é tratado como inexistente (404), para não revelar
//   estoques de outros setores.
@Injectable()
export class PermissoesEstoqueService {
  constructor(private readonly prisma: PrismaService) {}

  async nivel(
    usuario: UsuarioAutenticado,
    estoqueId: number,
  ): Promise<NivelPermissao | null> {
    if (usuario.papeis.includes(PAPEL_ADMIN)) {
      return NivelPermissao.GERENCIAR;
    }
    const permissoes = await this.prisma.permissaoEstoque.findMany({
      where: { estoqueId, grupo: this.gruposDoUsuario(usuario) },
      select: { nivel: true },
    });
    if (permissoes.some((p) => p.nivel === NivelPermissao.GERENCIAR)) {
      return NivelPermissao.GERENCIAR;
    }
    if (
      permissoes.length > 0 ||
      usuario.papeis.includes(PAPEL_GESTOR_CONSULTA)
    ) {
      return NivelPermissao.CONSULTAR;
    }
    return null;
  }

  // Lança 404 sem acesso e 403 quando o usuário só pode consultar.
  async verificar(
    usuario: UsuarioAutenticado,
    estoqueId: number,
    exigido: NivelPermissao,
  ): Promise<void> {
    const nivel = await this.nivel(usuario, estoqueId);
    if (!nivel) {
      throw new NotFoundException('Estoque não encontrado.');
    }
    if (
      exigido === NivelPermissao.GERENCIAR &&
      nivel !== NivelPermissao.GERENCIAR
    ) {
      throw new ForbiddenException(
        'Você só tem permissão de consulta neste estoque.',
      );
    }
  }

  // Filtro para listagens. Uso:
  //   prisma.estoque.findMany({ where: permissoes.estoquesVisiveis(usuario) })
  //   prisma.bem.findMany({ where: { estoque: permissoes.estoquesVisiveis(usuario) } })
  estoquesVisiveis(usuario: UsuarioAutenticado): Prisma.EstoqueWhereInput {
    if (
      usuario.papeis.includes(PAPEL_ADMIN) ||
      usuario.papeis.includes(PAPEL_GESTOR_CONSULTA)
    ) {
      return {};
    }
    return { permissoes: { some: { grupo: this.gruposDoUsuario(usuario) } } };
  }

  estoquesGerenciaveis(usuario: UsuarioAutenticado): Prisma.EstoqueWhereInput {
    if (usuario.papeis.includes(PAPEL_ADMIN)) {
      return {};
    }
    return {
      permissoes: {
        some: {
          nivel: NivelPermissao.GERENCIAR,
          grupo: this.gruposDoUsuario(usuario),
        },
      },
    };
  }

  private gruposDoUsuario(usuario: UsuarioAutenticado): Prisma.GrupoWhereInput {
    return { membros: { some: { usuarioId: usuario.id } } };
  }

  // Resumo para o front montar o menu (ESCOPO 7): o gestor de estoque não tem
  // papel no Keycloak, só grupos com GERENCIAR.
  async resumo(usuario: UsuarioAutenticado) {
    if (usuario.papeis.includes(PAPEL_ADMIN)) {
      return { gerenciaEstoques: true, consultaEstoques: true };
    }
    const niveis = await this.prisma.permissaoEstoque.findMany({
      where: { grupo: this.gruposDoUsuario(usuario) },
      select: { nivel: true },
      distinct: ['nivel'],
    });
    return {
      gerenciaEstoques: niveis.some(
        (p) => p.nivel === NivelPermissao.GERENCIAR,
      ),
      consultaEstoques:
        niveis.some((p) => p.nivel === NivelPermissao.CONSULTAR) ||
        usuario.papeis.includes(PAPEL_GESTOR_CONSULTA),
    };
  }
}
