import { Controller, Get, Param, Query } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import type { UsuarioAutenticado } from '../auth/usuario-autenticado';
import { UsuarioAtual } from '../auth/usuario-atual.decorator';
import { ListarSaldosDto } from './dto/listar-saldos.dto';
import {
  ParametrosMovimentacaoDto,
  ParametrosSaldoProdutoDto,
} from './dto/parametros-movimentacao.dto';
import { MovimentacoesService } from './movimentacoes.service';

// Consumo soma movimentações; patrimônio conta bens por situação (ESCOPO 5.2).
@ApiTags('saldos')
@ApiBadRequestResponse({ description: 'Identificadores ou filtros inválidos' })
@ApiNotFoundResponse({
  description: 'Estoque inexistente ou sem acesso, ou produto inexistente',
})
@Controller('estoques/:estoqueId/saldos')
export class SaldosController {
  constructor(private readonly movimentacoes: MovimentacoesService) {}

  @Get()
  @ApiOperation({
    summary:
      'Saldos de consumo e patrimônio no estoque permitido, com bens por situação',
  })
  listar(
    @Param() parametros: ParametrosMovimentacaoDto,
    @Query() filtros: ListarSaldosDto,
    @UsuarioAtual() usuario: UsuarioAutenticado,
  ) {
    return this.movimentacoes.listarSaldos(
      parametros.estoqueId,
      filtros,
      usuario,
    );
  }

  @Get(':produtoId')
  @ApiOperation({
    summary:
      'Saldo de um produto neste estoque; patrimônio inclui porSituacao (zero sem bens)',
  })
  buscar(
    @Param() parametros: ParametrosSaldoProdutoDto,
    @UsuarioAtual() usuario: UsuarioAutenticado,
  ) {
    return this.movimentacoes.buscarSaldo(
      parametros.estoqueId,
      parametros.produtoId,
      usuario,
    );
  }
}
