import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import type { UsuarioAutenticado } from '../auth/usuario-autenticado';
import { UsuarioAtual } from '../auth/usuario-atual.decorator';
import { ListarMovimentacoesDto } from './dto/listar-movimentacoes.dto';
import { ParametrosMovimentacaoDto } from './dto/parametros-movimentacao.dto';
import { RegistrarEntradaDto } from './dto/registrar-entrada.dto';
import { RegistrarSaidaDto } from './dto/registrar-saida.dto';
import { MovimentacoesService } from './movimentacoes.service';

@ApiTags('movimentações')
@ApiBadRequestResponse({
  description:
    'Dados inválidos, data no futuro, produto patrimonial ou desativado, estoque desativado',
})
@ApiNotFoundResponse({
  description: 'Estoque inexistente ou sem acesso, ou produto inexistente',
})
@ApiForbiddenResponse({
  description: 'Permissão de consulta não permite movimentar',
})
@Controller('estoques/:estoqueId/movimentacoes')
export class MovimentacoesController {
  constructor(private readonly movimentacoes: MovimentacoesService) {}

  @Get()
  @ApiOperation({
    summary:
      'Lista as movimentações do estoque, incluindo transferências recebidas, da mais recente para a mais antiga',
  })
  @ApiOkResponse({ description: 'Página de movimentações e total filtrado' })
  listar(
    @Param() parametros: ParametrosMovimentacaoDto,
    @Query() filtros: ListarMovimentacoesDto,
    @UsuarioAtual() usuario: UsuarioAutenticado,
  ) {
    return this.movimentacoes.listarMovimentacoes(
      parametros.estoqueId,
      filtros,
      usuario,
    );
  }

  @Post('entradas')
  @ApiOperation({
    summary: 'Registra a entrada de um produto de consumo; exige GERENCIAR',
  })
  @ApiCreatedResponse({ description: 'Entrada registrada' })
  registrarEntrada(
    @Param() parametros: ParametrosMovimentacaoDto,
    @Body() dto: RegistrarEntradaDto,
    @UsuarioAtual() usuario: UsuarioAutenticado,
  ) {
    return this.movimentacoes.registrarEntrada(
      parametros.estoqueId,
      dto,
      usuario,
    );
  }

  @Post('saidas')
  @ApiOperation({
    summary: 'Registra a saída de um produto de consumo; exige GERENCIAR',
  })
  @ApiCreatedResponse({ description: 'Saída registrada' })
  @ApiConflictResponse({
    description: 'Saldo insuficiente ou saldo alterado durante a operação',
  })
  registrarSaida(
    @Param() parametros: ParametrosMovimentacaoDto,
    @Body() dto: RegistrarSaidaDto,
    @UsuarioAtual() usuario: UsuarioAutenticado,
  ) {
    return this.movimentacoes.registrarSaida(
      parametros.estoqueId,
      dto,
      usuario,
    );
  }
}
