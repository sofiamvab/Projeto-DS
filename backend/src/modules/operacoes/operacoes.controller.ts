import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { SomenteAdmin } from '../auth/somente-admin.guard';
import { UsuarioAtual } from '../auth/usuario-atual.decorator';
import type { UsuarioAutenticado } from '../auth/usuario-autenticado';
import { DashboardService } from './dashboard.service';
import { OperacoesService } from './operacoes.service';
import {
  AtualizarBemDto,
  ConfiguracaoDto,
  CriarBemDto,
  CriarEmprestimoDto,
  DevolverDto,
  ListarOperacoesDto,
} from './operacoes.dto';
@ApiTags('patrimônio e empréstimos')
@Controller()
export class OperacoesController {
  constructor(
    private readonly operacoes: OperacoesService,
    private readonly painel: DashboardService,
  ) {}
  @Get('bens') bens(
    @Query() q: ListarOperacoesDto,
    @UsuarioAtual() u: UsuarioAutenticado,
  ) {
    return this.operacoes.listarBens(u, q.estoqueId);
  }
  @Post('bens') criarBem(
    @Body() dto: CriarBemDto,
    @UsuarioAtual() u: UsuarioAutenticado,
  ) {
    return this.operacoes.criarBem(dto, u);
  }
  @Patch('bens/:id') atualizarBem(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: AtualizarBemDto,
    @UsuarioAtual() u: UsuarioAutenticado,
  ) {
    return this.operacoes.atualizarBem(id, dto, u);
  }
  @Get('bens/:id/historico') historico(
    @Param('id', ParseIntPipe) id: number,
    @UsuarioAtual() u: UsuarioAutenticado,
  ) {
    return this.operacoes.historicoBem(id, u);
  }
  @Get('emprestimos') emprestimos(
    @Query() q: ListarOperacoesDto,
    @UsuarioAtual() u: UsuarioAutenticado,
  ) {
    return this.operacoes.listarEmprestimos(u, q.estoqueId);
  }
  @Post('emprestimos') criarEmprestimo(
    @Body() dto: CriarEmprestimoDto,
    @UsuarioAtual() u: UsuarioAutenticado,
  ) {
    return this.operacoes.criarEmprestimo(dto, u);
  }
  @Post('emprestimos/:id/devolucoes') devolver(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: DevolverDto,
    @UsuarioAtual() u: UsuarioAutenticado,
  ) {
    return this.operacoes.devolver(id, dto, u);
  }
  @Get('dashboard') dashboard(@UsuarioAtual() u: UsuarioAutenticado) {
    return this.painel.dashboard(u);
  }
  @Get('configuracoes') configuracao() {
    return this.operacoes.configuracao();
  }
  @Patch('configuracoes') @SomenteAdmin() salvarConfig(
    @Body() dto: ConfiguracaoDto,
  ) {
    return this.operacoes.salvarConfiguracao(dto);
  }
}
