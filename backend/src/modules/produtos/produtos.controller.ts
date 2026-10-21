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
  Query,
} from '@nestjs/common';
import { ApiNotFoundResponse, ApiTags } from '@nestjs/swagger';
import { AcessoCatalogo } from '../catalogo/catalogo.guard';
import { IdentificadorCatalogoDto } from '../catalogo/identificador-catalogo.dto';
import { AtualizarProdutoDto } from './dto/atualizar-produto.dto';
import { CriarProdutoDto } from './dto/criar-produto.dto';
import { ListarProdutosDto } from './dto/listar-produtos.dto';
import { ProdutosService } from './produtos.service';

@ApiTags('produtos')
@AcessoCatalogo()
@Controller('produtos')
export class ProdutosController {
  constructor(private readonly produtos: ProdutosService) {}

  @Get()
  listar(@Query() filtros: ListarProdutosDto) {
    return this.produtos.listar(filtros);
  }

  @Get(':id')
  @ApiNotFoundResponse({ description: 'Produto não encontrado' })
  buscar(@Param() parametros: IdentificadorCatalogoDto) {
    return this.produtos.buscar(parametros.id);
  }

  @Post()
  criar(@Body() dto: CriarProdutoDto) {
    return this.produtos.criar(dto);
  }

  @Patch(':id')
  atualizar(
    @Param() parametros: IdentificadorCatalogoDto,
    @Body() dto: AtualizarProdutoDto,
  ) {
    return this.produtos.atualizar(parametros.id, dto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  remover(@Param() parametros: IdentificadorCatalogoDto) {
    return this.produtos.remover(parametros.id);
  }
}
