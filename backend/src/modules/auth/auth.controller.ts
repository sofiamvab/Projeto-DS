import { Controller, Get } from '@nestjs/common';
import {
  ApiOkResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { PermissoesEstoqueService } from './permissoes-estoque.service';
import { UsuarioAtual } from './usuario-atual.decorator';
import type { UsuarioAutenticado } from './usuario-autenticado';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly permissoes: PermissoesEstoqueService) {}

  // Usado pelo front para saber quem está logado, os papéis e se gerencia ou
  // consulta algum estoque pelos grupos (para montar o menu).
  @Get('eu')
  @ApiOkResponse({ description: 'Usuário logado' })
  @ApiUnauthorizedResponse({ description: 'Sem token ou token inválido' })
  async eu(@UsuarioAtual() usuario: UsuarioAutenticado) {
    return { ...usuario, ...(await this.permissoes.resumo(usuario)) };
  }
}
