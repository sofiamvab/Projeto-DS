import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { PermissoesEstoqueService } from '../auth/permissoes-estoque.service';
import { UsuarioAutenticado } from '../auth/usuario-autenticado';
import { AtualizarEstoqueDto } from './dto/atualizar-estoque.dto';
import { CriarEstoqueDto } from './dto/criar-estoque.dto';

@Injectable()
export class EstoquesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly permissoes: PermissoesEstoqueService,
  ) {}

  async listar(usuario: UsuarioAutenticado) {
    const estoques = await this.prisma.estoque.findMany({
      where: this.permissoes.estoquesVisiveis(usuario),
      orderBy: { nome: 'asc' },
    });
    return Promise.all(
      estoques.map(async (estoque) => ({
        ...estoque,
        podeGerenciar:
          (await this.permissoes.nivel(usuario, estoque.id)) === 'GERENCIAR',
      })),
    );
  }

  async buscar(id: number, usuario: UsuarioAutenticado) {
    const estoque = await this.prisma.estoque.findFirst({
      where: { id, ...this.permissoes.estoquesVisiveis(usuario) },
    });
    if (!estoque) throw new NotFoundException('Estoque não encontrado.');
    return estoque;
  }

  criar(dto: CriarEstoqueDto) {
    return this.prisma.estoque.create({ data: dto });
  }

  atualizar(id: number, dto: AtualizarEstoqueDto) {
    return this.prisma.estoque.update({ where: { id }, data: dto });
  }

  async remover(id: number) {
    // As FKs preservam bens, movimentações e empréstimos vinculados. Para
    // manter o histórico de um estoque em uso, o admin pode desativá-lo.
    await this.prisma.estoque.delete({ where: { id } });
  }
}
