import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '../../generated/prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { PAPEL_ADMIN, UsuarioAutenticado } from '../auth/usuario-autenticado';
import { AtualizarEstoqueDto } from './dto/atualizar-estoque.dto';
import { CriarEstoqueDto } from './dto/criar-estoque.dto';

@Injectable()
export class EstoquesService {
  constructor(private readonly prisma: PrismaService) {}

  // Ambos os níveis permitem leitura. A role global de consulta não concede
  // acesso a estoques sem vínculo; somente admin ignora os grupos (ESCOPO 5.1).
  private estoquesVisiveis(
    usuario: UsuarioAutenticado,
  ): Prisma.EstoqueWhereInput {
    if (usuario.papeis.includes(PAPEL_ADMIN)) return {};
    return {
      permissoes: {
        some: { grupo: { membros: { some: { usuarioId: usuario.id } } } },
      },
    };
  }

  listar(usuario: UsuarioAutenticado) {
    return this.prisma.estoque.findMany({
      where: this.estoquesVisiveis(usuario),
      orderBy: { nome: 'asc' },
    });
  }

  async buscar(id: number, usuario: UsuarioAutenticado) {
    const estoque = await this.prisma.estoque.findFirst({
      where: { id, ...this.estoquesVisiveis(usuario) },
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
