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
  Put,
} from '@nestjs/common';
import { ApiNotFoundResponse, ApiTags } from '@nestjs/swagger';
import { SomenteAdmin } from '../auth/somente-admin.guard';
import { AtualizarGrupoDto } from './dto/atualizar-grupo.dto';
import { CriarGrupoDto } from './dto/criar-grupo.dto';
import { DefinirPermissaoDto } from './dto/definir-permissao.dto';
import { GruposService } from './grupos.service';

// Grupos ligam pessoas a estoques (GERENCIAR/CONSULTAR). Só o admin mexe aqui.
@ApiTags('grupos')
@SomenteAdmin()
@Controller('grupos')
export class GruposController {
  constructor(private readonly grupos: GruposService) {}

  @Get()
  listar() {
    return this.grupos.listar();
  }

  @Get(':id')
  @ApiNotFoundResponse({ description: 'Grupo não encontrado' })
  buscar(@Param('id', ParseIntPipe) id: number) {
    return this.grupos.buscar(id);
  }

  @Post()
  criar(@Body() dto: CriarGrupoDto) {
    return this.grupos.criar(dto);
  }

  @Patch(':id')
  atualizar(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: AtualizarGrupoDto,
  ) {
    return this.grupos.atualizar(id, dto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  remover(@Param('id', ParseIntPipe) id: number) {
    return this.grupos.remover(id);
  }

  @Put(':id/membros/:usuarioId')
  adicionarMembro(
    @Param('id', ParseIntPipe) id: number,
    @Param('usuarioId', ParseIntPipe) usuarioId: number,
  ) {
    return this.grupos.adicionarMembro(id, usuarioId);
  }

  @Delete(':id/membros/:usuarioId')
  @HttpCode(HttpStatus.NO_CONTENT)
  removerMembro(
    @Param('id', ParseIntPipe) id: number,
    @Param('usuarioId', ParseIntPipe) usuarioId: number,
  ) {
    return this.grupos.removerMembro(id, usuarioId);
  }

  @Put(':id/permissoes/:estoqueId')
  definirPermissao(
    @Param('id', ParseIntPipe) id: number,
    @Param('estoqueId', ParseIntPipe) estoqueId: number,
    @Body() dto: DefinirPermissaoDto,
  ) {
    return this.grupos.definirPermissao(id, estoqueId, dto.nivel);
  }

  @Delete(':id/permissoes/:estoqueId')
  @HttpCode(HttpStatus.NO_CONTENT)
  removerPermissao(
    @Param('id', ParseIntPipe) id: number,
    @Param('estoqueId', ParseIntPipe) estoqueId: number,
  ) {
    return this.grupos.removerPermissao(id, estoqueId);
  }
}
