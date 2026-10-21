import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Put,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import type { UsuarioAutenticado } from '../auth/usuario-autenticado';
import { UsuarioAtual } from '../auth/usuario-atual.decorator';
import { DefinirEstoqueMinimoDto } from './dto/definir-estoque-minimo.dto';
import {
  ParametrosEstoqueMinimoDto,
  ParametrosProdutoEstoqueMinimoDto,
} from './dto/parametros-estoque-minimo.dto';
import { EstoquesMinimosService } from './estoques-minimos.service';

@ApiTags('estoques mínimos')
@ApiBadRequestResponse({
  description: 'Identificadores ou quantidade inválidos',
})
@ApiNotFoundResponse({
  description: 'Estoque inexistente, sem acesso ou mínimo não configurado',
})
@ApiForbiddenResponse({
  description: 'Permissão de consulta não permite alterar mínimos',
})
@Controller('estoques/:estoqueId/minimos')
export class EstoquesMinimosController {
  constructor(private readonly minimos: EstoquesMinimosService) {}

  @Get()
  @ApiOperation({
    summary: 'Lista os mínimos configurados no estoque permitido',
  })
  listar(
    @Param() parametros: ParametrosEstoqueMinimoDto,
    @UsuarioAtual() usuario: UsuarioAutenticado,
  ) {
    return this.minimos.listar(parametros.estoqueId, usuario);
  }

  @Get(':produtoId')
  @ApiOperation({ summary: 'Consulta o mínimo de um produto neste estoque' })
  buscar(
    @Param() parametros: ParametrosProdutoEstoqueMinimoDto,
    @UsuarioAtual() usuario: UsuarioAutenticado,
  ) {
    return this.minimos.buscar(
      parametros.estoqueId,
      parametros.produtoId,
      usuario,
    );
  }

  @Put(':produtoId')
  @ApiOperation({
    summary: 'Cria ou substitui o mínimo; exige GERENCIAR neste estoque',
  })
  @ApiOkResponse({
    description: 'Configuração criada ou atualizada, sem duplicação',
  })
  definir(
    @Param() parametros: ParametrosProdutoEstoqueMinimoDto,
    @Body() dto: DefinirEstoqueMinimoDto,
    @UsuarioAtual() usuario: UsuarioAutenticado,
  ) {
    return this.minimos.definir(
      parametros.estoqueId,
      parametros.produtoId,
      dto,
      usuario,
    );
  }

  @Delete(':produtoId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Remove a configuração de mínimo deste produto no estoque',
  })
  remover(
    @Param() parametros: ParametrosProdutoEstoqueMinimoDto,
    @UsuarioAtual() usuario: UsuarioAutenticado,
  ) {
    return this.minimos.remover(
      parametros.estoqueId,
      parametros.produtoId,
      usuario,
    );
  }
}
