import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { AtualizarCategoriaDto } from './dto/atualizar-categoria.dto';
import { CriarCategoriaDto } from './dto/criar-categoria.dto';

@Injectable()
export class CategoriasService {
  constructor(private readonly prisma: PrismaService) {}

  listar() {
    return this.prisma.categoria.findMany({ orderBy: { nome: 'asc' } });
  }

  async buscar(id: number) {
    const categoria = await this.prisma.categoria.findUnique({ where: { id } });
    if (!categoria) throw new NotFoundException('Categoria não encontrada.');
    return categoria;
  }

  criar(dto: CriarCategoriaDto) {
    return this.prisma.categoria.create({ data: dto });
  }

  atualizar(id: number, dto: AtualizarCategoriaDto) {
    return this.prisma.categoria.update({ where: { id }, data: dto });
  }

  async remover(id: number) {
    // A FK impede apagar categorias com produtos vinculados.
    await this.prisma.categoria.delete({ where: { id } });
  }
}
