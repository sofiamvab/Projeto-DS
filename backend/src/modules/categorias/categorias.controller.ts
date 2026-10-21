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
import { ApiNotFoundResponse, ApiTags } from '@nestjs/swagger';
import { AcessoCatalogo } from '../catalogo/catalogo.guard';
import { IdentificadorCatalogoDto } from '../catalogo/identificador-catalogo.dto';
import { CategoriasService } from './categorias.service';
import { AtualizarCategoriaDto } from './dto/atualizar-categoria.dto';
import { CriarCategoriaDto } from './dto/criar-categoria.dto';

@ApiTags('categorias')
@AcessoCatalogo()
@Controller('categorias')
export class CategoriasController {
  constructor(private readonly categorias: CategoriasService) {}

  @Get()
  listar() {
    return this.categorias.listar();
  }

  @Get(':id')
  @ApiNotFoundResponse({ description: 'Categoria não encontrada' })
  buscar(@Param() parametros: IdentificadorCatalogoDto) {
    return this.categorias.buscar(parametros.id);
  }

  @Post()
  criar(@Body() dto: CriarCategoriaDto) {
    return this.categorias.criar(dto);
  }

  @Patch(':id')
  atualizar(
    @Param() parametros: IdentificadorCatalogoDto,
    @Body() dto: AtualizarCategoriaDto,
  ) {
    return this.categorias.atualizar(parametros.id, dto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  remover(@Param() parametros: IdentificadorCatalogoDto) {
    return this.categorias.remover(parametros.id);
  }
}
