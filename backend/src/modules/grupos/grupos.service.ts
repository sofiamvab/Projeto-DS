import { Injectable, NotFoundException } from '@nestjs/common';
import { NivelPermissao } from '../../generated/prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { AtualizarGrupoDto } from './dto/atualizar-grupo.dto';
import { CriarGrupoDto } from './dto/criar-grupo.dto';

const USUARIO_RESUMO = { id: true, nome: true, username: true, email: true };
const ESTOQUE_RESUMO = { id: true, nome: true };

@Injectable()
export class GruposService {
  constructor(private readonly prisma: PrismaService) {}

  listar() {
    return this.prisma.grupo.findMany({
      orderBy: { nome: 'asc' },
      include: {
        _count: { select: { membros: true } },
        permissoes: { include: { estoque: { select: ESTOQUE_RESUMO } } },
      },
    });
  }

  async buscar(id: number) {
    const grupo = await this.prisma.grupo.findUnique({
      where: { id },
      include: {
        membros: { include: { usuario: { select: USUARIO_RESUMO } } },
        permissoes: { include: { estoque: { select: ESTOQUE_RESUMO } } },
      },
    });
    if (!grupo) {
      throw new NotFoundException('Grupo não encontrado.');
    }
    return grupo;
  }

  criar(dto: CriarGrupoDto) {
    return this.prisma.grupo.create({ data: dto });
  }

  async atualizar(id: number, dto: AtualizarGrupoDto) {
    await this.garantirGrupo(id);
    return this.prisma.grupo.update({ where: { id }, data: dto });
  }

  // Membros e permissões do grupo são apagados junto (onDelete: Cascade).
  async remover(id: number) {
    await this.garantirGrupo(id);
    await this.prisma.grupo.delete({ where: { id } });
  }

  // Idempotente: adicionar quem já é membro não dá erro.
  async adicionarMembro(grupoId: number, usuarioId: number) {
    await this.garantirGrupo(grupoId);
    await this.garantirUsuario(usuarioId);
    return this.prisma.grupoMembro.upsert({
      where: { grupoId_usuarioId: { grupoId, usuarioId } },
      create: { grupoId, usuarioId },
      update: {},
      include: { usuario: { select: USUARIO_RESUMO } },
    });
  }

  async removerMembro(grupoId: number, usuarioId: number) {
    const { count } = await this.prisma.grupoMembro.deleteMany({
      where: { grupoId, usuarioId },
    });
    if (count === 0) {
      throw new NotFoundException('Usuário não é membro deste grupo.');
    }
  }

  // Cria ou troca o nível do grupo no estoque (um nível por grupo e estoque).
  async definirPermissao(
    grupoId: number,
    estoqueId: number,
    nivel: NivelPermissao,
  ) {
    await this.garantirGrupo(grupoId);
    await this.garantirEstoque(estoqueId);
    return this.prisma.permissaoEstoque.upsert({
      where: { grupoId_estoqueId: { grupoId, estoqueId } },
      create: { grupoId, estoqueId, nivel },
      update: { nivel },
      include: { estoque: { select: ESTOQUE_RESUMO } },
    });
  }

  async removerPermissao(grupoId: number, estoqueId: number) {
    const { count } = await this.prisma.permissaoEstoque.deleteMany({
      where: { grupoId, estoqueId },
    });
    if (count === 0) {
      throw new NotFoundException('O grupo não tem permissão neste estoque.');
    }
  }

  private async garantirGrupo(id: number) {
    const existe = await this.prisma.grupo.count({ where: { id } });
    if (!existe) throw new NotFoundException('Grupo não encontrado.');
  }

  private async garantirUsuario(id: number) {
    const existe = await this.prisma.usuario.count({ where: { id } });
    if (!existe) throw new NotFoundException('Usuário não encontrado.');
  }

  private async garantirEstoque(id: number) {
    const existe = await this.prisma.estoque.count({ where: { id } });
    if (!existe) throw new NotFoundException('Estoque não encontrado.');
  }
}
