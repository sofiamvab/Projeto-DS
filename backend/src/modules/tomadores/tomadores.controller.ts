import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  ParseIntPipe,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { TomadoresService } from './tomadores.service';
import { CriarTomadorDto } from './dto/criar-tomador.dto';
import { AtualizarTomadorDto } from './dto/atualizar-tomador.dto';
import { UsuarioAtual } from '../auth/usuario-atual.decorator';
import type { UsuarioAutenticado } from '../auth/usuario-autenticado';

@ApiTags('tomadores')
@Controller('tomadores')
export class TomadoresController {
  constructor(private readonly tomadores: TomadoresService) {}
  @Post() criar(
    @Body() dto: CriarTomadorDto,
    @UsuarioAtual() u: UsuarioAutenticado,
  ) {
    return this.tomadores.criar(dto, u);
  }
  @Get() listar(@UsuarioAtual() u: UsuarioAutenticado) {
    return this.tomadores.listar(u);
  }
  @Get(':id') buscar(
    @Param('id', ParseIntPipe) id: number,
    @UsuarioAtual() u: UsuarioAutenticado,
  ) {
    return this.tomadores.buscarPorId(id, u);
  }
  @Patch(':id') atualizar(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: AtualizarTomadorDto,
    @UsuarioAtual() u: UsuarioAutenticado,
  ) {
    return this.tomadores.atualizar(id, dto, u);
  }
  @Delete(':id') remover(
    @Param('id', ParseIntPipe) id: number,
    @UsuarioAtual() u: UsuarioAutenticado,
  ) {
    return this.tomadores.remover(id, u);
  }
}
