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

// O saldo não é gravado: é calculado a partir das movimentações (ESCOPO 5.2).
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
      'Saldo dos produtos de consumo já movimentados no estoque permitido',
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
      'Saldo de um produto de consumo neste estoque (zero se nunca movimentado)',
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
