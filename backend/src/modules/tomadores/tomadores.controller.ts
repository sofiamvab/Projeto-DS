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
import { TomadoresService } from './tomadores.service';
import { CriarTomadorDto } from './dto/criar-tomador.dto';
import { AtualizarTomadorDto } from './dto/atualizar-tomador.dto';

@Controller('tomadores')
export class TomadoresController {
  constructor(private readonly tomadoresService: TomadoresService) {}

  @Post()
  criar(@Body() criarTomadorDto: CriarTomadorDto) {
    return this.tomadoresService.criar(criarTomadorDto);
  }

  @Get()
  listar() {
    return this.tomadoresService.listar();
  }

  @Get(':id')
  buscarPorId(@Param('id', ParseIntPipe) id: number) {
    return this.tomadoresService.buscarPorId(id);
  }

  @Patch(':id')
  atualizar(
    @Param('id', ParseIntPipe) id: number,
    @Body() atualizarTomadorDto: AtualizarTomadorDto,
  ) {
    return this.tomadoresService.atualizar(id, atualizarTomadorDto);
  }

  @Delete(':id')
  remover(@Param('id', ParseIntPipe) id: number) {
    return this.tomadoresService.remover(id);
  }
}
