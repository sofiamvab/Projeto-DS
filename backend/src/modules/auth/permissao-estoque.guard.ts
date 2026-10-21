import {
  applyDecorators,
  BadRequestException,
  CanActivate,
  ExecutionContext,
  Injectable,
  SetMetadata,
  UseGuards,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ApiForbiddenResponse, ApiNotFoundResponse } from '@nestjs/swagger';
import { NivelPermissao } from '../../generated/prisma/client';
import { PermissoesEstoqueService } from './permissoes-estoque.service';
import { RequisicaoAutenticada } from './usuario-autenticado';

interface OpcoesPermissao {
  nivel: NivelPermissao;
  // Onde está o id do estoque: parâmetro da rota ou campo do corpo.
  // Padrão: parâmetro ":estoqueId" e, se não houver, campo "estoqueId" do corpo.
  campo: string;
}

const PERMISSAO_ESTOQUE = 'permissaoEstoque';

@Injectable()
export class PermissaoEstoqueGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly permissoes: PermissoesEstoqueService,
  ) {}

  async canActivate(contexto: ExecutionContext): Promise<boolean> {
    const opcoes = this.reflector.get<OpcoesPermissao>(
      PERMISSAO_ESTOQUE,
      contexto.getHandler(),
    );
    const requisicao = contexto
      .switchToHttp()
      .getRequest<RequisicaoAutenticada>();
    const params = requisicao.params as Record<string, string | undefined>;
    const corpo = (requisicao.body ?? {}) as Record<string, unknown>;

    const bruto = params[opcoes.campo] ?? corpo[opcoes.campo];
    const estoqueId = Number(bruto);
    if (!Number.isInteger(estoqueId) || estoqueId <= 0) {
      throw new BadRequestException(`Informe um "${opcoes.campo}" válido.`);
    }

    // O AuthGuard global já rodou, então o usuário está na requisição.
    await this.permissoes.verificar(
      requisicao.usuario!,
      estoqueId,
      opcoes.nivel,
    );
    return true;
  }
}

// Uso numa rota:
//   @PermissaoEstoque('GERENCIAR')                       -> :estoqueId ou body.estoqueId
//   @PermissaoEstoque('CONSULTAR', { campo: 'id' })      -> /estoques/:id
// Listagens não usam o decorator: filtre com PermissoesEstoqueService.estoquesVisiveis().
export const PermissaoEstoque = (
  nivel: NivelPermissao,
  { campo = 'estoqueId' }: { campo?: string } = {},
) =>
  applyDecorators(
    SetMetadata(PERMISSAO_ESTOQUE, { nivel, campo } satisfies OpcoesPermissao),
    UseGuards(PermissaoEstoqueGuard),
    ApiNotFoundResponse({ description: 'Estoque inexistente ou sem acesso' }),
    ApiForbiddenResponse({
      description: 'Usuário só pode consultar o estoque',
    }),
  );
