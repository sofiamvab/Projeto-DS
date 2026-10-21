import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Patch,
  Post,
} from '@nestjs/common';
import { ApiNotFoundResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { SomenteAdmin } from '../auth/somente-admin.guard';
import type { UsuarioAutenticado } from '../auth/usuario-autenticado';
import { UsuarioAtual } from '../auth/usuario-atual.decorator';
import { AtualizarEstoqueDto } from './dto/atualizar-estoque.dto';
import { CriarEstoqueDto } from './dto/criar-estoque.dto';
import { EstoquesService } from './estoques.service';

@ApiTags('estoques')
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
    @Param('id', ParseIntPipe) id: number,
    @UsuarioAtual() usuario: UsuarioAutenticado,
  ) {
    return this.estoques.buscar(id, usuario);
  }

  @Post()
  @SomenteAdmin()
  criar(@Body() dto: CriarEstoqueDto) {
    return this.estoques.criar(dto);
  }

  @Patch(':id')
  @SomenteAdmin()
  atualizar(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: AtualizarEstoqueDto,
  ) {
    return this.estoques.atualizar(id, dto);
  }

  @Delete(':id')
  @SomenteAdmin()
  @HttpCode(HttpStatus.NO_CONTENT)
  remover(@Param('id', ParseIntPipe) id: number) {
    return this.estoques.remover(id);
  }
}
