import { Controller, Post, Body, Get, Req, UseGuards } from '@nestjs/common';
import { EmprestimosService } from './emprestimos.service';
import { CriarEmprestimoDto } from './dto/criar-emprestimo.dto';
import { DevolverEmprestimoDto } from './dto/devolver-emprestimo.dto';
// Importe o Guard de Autenticação configurado na sua base
// import { AuthGuard } from '../auth/auth.guard';

@Controller('emprestimos')
// @UseGuards(AuthGuard) // Descomente quando a autenticação (Tarefa 1) for fundida
export class EmprestimosController {
  constructor(private readonly emprestimosService: EmprestimosService) {}

  @Post()
  criar(@Body() dados: CriarEmprestimoDto, @Req() req: any) {
    // req.user.id virá do Keycloak/Auth. Usamos 1 temporariamente para dev
    const usuarioId = req.user?.id || 1;
    return this.emprestimosService.criar(dados, usuarioId);
  }

  @Post('devolucao')
  devolver(@Body() dados: DevolverEmprestimoDto, @Req() req: any) {
    const usuarioId = req.user?.id || 1;
    return this.emprestimosService.devolver(dados, usuarioId);
  }

  @Get()
  listar() {
    return this.emprestimosService.listarTodos();
  }
}
