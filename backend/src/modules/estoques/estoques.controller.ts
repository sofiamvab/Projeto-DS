import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { SomenteAdmin } from '../auth/somente-admin.guard';
import type { UsuarioAutenticado } from '../auth/usuario-autenticado';
import { UsuarioAtual } from '../auth/usuario-atual.decorator';
import { AtualizarEstoqueDto } from './dto/atualizar-estoque.dto';
import { CriarEstoqueDto } from './dto/criar-estoque.dto';
import { IdentificadorEstoqueDto } from './dto/identificador-estoque.dto';
import { EstoquesService } from './estoques.service';

@ApiTags('estoques')
@ApiBadRequestResponse({ description: 'Dados ou identificador inválidos' })
@Controller('estoques')
export class EstoquesController {
  constructor(private readonly estoques: EstoquesService) {}

  @Get()
  @ApiOperation({ summary: 'Lista somente os estoques permitidos ao usuário' })
  listar(@UsuarioAtual() usuario: UsuarioAutenticado) {
    return this.estoques.listar(usuario);
  }

  @Get(':id')
  @ApiNotFoundResponse({ description: 'Estoque inexistente ou sem acesso' })
  buscar(
    @Param() parametros: IdentificadorEstoqueDto,
    @UsuarioAtual() usuario: UsuarioAutenticado,
  ) {
    return this.estoques.buscar(parametros.id, usuario);
  }

  @Post()
  @SomenteAdmin()
  criar(@Body() dto: CriarEstoqueDto) {
    return this.estoques.criar(dto);
  }

  @Patch(':id')
  @SomenteAdmin()
  atualizar(
    @Param() parametros: IdentificadorEstoqueDto,
    @Body() dto: AtualizarEstoqueDto,
  ) {
    return this.estoques.atualizar(parametros.id, dto);
  }

  @Delete(':id')
  @SomenteAdmin()
  @HttpCode(HttpStatus.NO_CONTENT)
  remover(@Param() parametros: IdentificadorEstoqueDto) {
    return this.estoques.remover(parametros.id);
  }
}
