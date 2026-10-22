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
import { EstornarMovimentacaoDto } from './dto/estornar-movimentacao.dto';
import { ListarMovimentacoesDto } from './dto/listar-movimentacoes.dto';
import {
  ParametrosEstornoDto,
  ParametrosMovimentacaoDto,
} from './dto/parametros-movimentacao.dto';
import { RegistrarContagemDto } from './dto/registrar-contagem.dto';
import { RegistrarEntradaDto } from './dto/registrar-entrada.dto';
import { RegistrarSaidaDto } from './dto/registrar-saida.dto';
import { RegistrarTransferenciaDto } from './dto/registrar-transferencia.dto';
import { MovimentacoesService } from './movimentacoes.service';

@ApiTags('movimentações')
@ApiBadRequestResponse({
  description:
    'Dados inválidos, data no futuro, produto patrimonial ou desativado, estoque desativado, destino igual à origem',
})
@ApiNotFoundResponse({
  description:
    'Estoque inexistente ou sem acesso, estoque de destino ou produto inexistente',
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

  @Post('contagens')
  @ApiOperation({
    summary:
      'Registra a conferência física: grava a quantidade contada e a diferença para o saldo; exige GERENCIAR',
  })
  @ApiCreatedResponse({ description: 'Contagem registrada' })
  @ApiConflictResponse({ description: 'Saldo alterado durante a operação' })
  registrarContagem(
    @Param() parametros: ParametrosMovimentacaoDto,
    @Body() dto: RegistrarContagemDto,
    @UsuarioAtual() usuario: UsuarioAutenticado,
  ) {
    return this.movimentacoes.registrarContagem(
      parametros.estoqueId,
      dto,
      usuario,
    );
  }

  @Post('transferencias')
  @ApiOperation({
    summary:
      'Transfere um produto de consumo deste estoque para outro; exige GERENCIAR na origem',
  })
  @ApiCreatedResponse({ description: 'Transferência registrada' })
  @ApiConflictResponse({
    description: 'Saldo insuficiente na origem ou alterado durante a operação',
  })
  registrarTransferencia(
    @Param() parametros: ParametrosMovimentacaoDto,
    @Body() dto: RegistrarTransferenciaDto,
    @UsuarioAtual() usuario: UsuarioAutenticado,
  ) {
    return this.movimentacoes.registrarTransferencia(
      parametros.estoqueId,
      dto,
      usuario,
    );
  }

  @Post(':movimentacaoId/estorno')
  @ApiOperation({
    summary:
      'Desfaz uma entrada, saída ou transferência criando um ESTORNO; exige GERENCIAR no estoque da movimentação',
  })
  @ApiCreatedResponse({ description: 'Estorno registrado' })
  @ApiConflictResponse({
    description:
      'Já estornada, contagem posterior, saldo insuficiente ou alterado durante a operação',
  })
  estornar(
    @Param() parametros: ParametrosEstornoDto,
    @Body() dto: EstornarMovimentacaoDto,
    @UsuarioAtual() usuario: UsuarioAutenticado,
  ) {
    return this.movimentacoes.estornar(
      parametros.estoqueId,
      parametros.movimentacaoId,
      dto,
      usuario,
    );
  }
}
