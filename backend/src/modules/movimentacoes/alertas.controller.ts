import { Controller, Get, Param } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import type { UsuarioAutenticado } from '../auth/usuario-autenticado';
import { UsuarioAtual } from '../auth/usuario-atual.decorator';
import { ParametrosMovimentacaoDto } from './dto/parametros-movimentacao.dto';
import { MovimentacoesService } from './movimentacoes.service';

// Alerta de estoque baixo: saldo ≤ mínimo, calculado na consulta (ESCOPO 5.6).
@ApiTags('alertas')
@Controller()
export class AlertasController {
  constructor(private readonly movimentacoes: MovimentacoesService) {}

  @Get('alertas')
  @ApiOperation({
    summary:
      'Produtos com estoque baixo em todos os estoques que o usuário pode ver, dos mais críticos para os menos',
  })
  listarVisiveis(@UsuarioAtual() usuario: UsuarioAutenticado) {
    return this.movimentacoes.listarAlertasVisiveis(usuario);
  }

  @Get('estoques/:estoqueId/alertas')
  @ApiOperation({
    summary: 'Produtos com estoque baixo no estoque permitido',
  })
  @ApiBadRequestResponse({ description: 'Identificador inválido' })
  @ApiNotFoundResponse({ description: 'Estoque inexistente ou sem acesso' })
  listar(
    @Param() parametros: ParametrosMovimentacaoDto,
    @UsuarioAtual() usuario: UsuarioAutenticado,
  ) {
    return this.movimentacoes.listarAlertas(parametros.estoqueId, usuario);
  }
}
