import { Controller, Get } from '@nestjs/common';
import {
  ApiOkResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { UsuarioAtual } from './usuario-atual.decorator';
import type { UsuarioAutenticado } from './usuario-autenticado';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  // Usado pelo front para saber quem está logado e quais papéis tem.
  @Get('eu')
  @ApiOkResponse({ description: 'Usuário logado' })
  @ApiUnauthorizedResponse({ description: 'Sem token ou token inválido' })
  eu(@UsuarioAtual() usuario: UsuarioAutenticado): UsuarioAutenticado {
    return usuario;
  }
}
