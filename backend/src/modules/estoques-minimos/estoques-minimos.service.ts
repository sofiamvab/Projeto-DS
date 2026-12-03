import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { NivelPermissao, TipoControle } from '../../generated/prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { PermissoesEstoqueService } from '../auth/permissoes-estoque.service';
import { UsuarioAutenticado } from '../auth/usuario-autenticado';
import { DefinirEstoqueMinimoDto } from './dto/definir-estoque-minimo.dto';

const PRODUTO_RESUMO = {
  id: true,
  codigo: true,
  descricao: true,
  unidade: true,
  tipoControle: true,
  ativo: true,
} as const;

@Injectable()
export class EstoquesMinimosService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly permissoes: PermissoesEstoqueService,
  ) {}

  async listar(estoqueId: number, usuario: UsuarioAutenticado) {
    await this.garantirAcesso(usuario, estoqueId, NivelPermissao.CONSULTAR);
    return this.prisma.estoqueMinimo.findMany({
      where: { estoqueId },
      orderBy: [{ produto: { descricao: 'asc' } }, { produtoId: 'asc' }],
      include: { produto: { select: PRODUTO_RESUMO } },
    });
  }

  async buscar(
    estoqueId: number,
    produtoId: number,
    usuario: UsuarioAutenticado,
  ) {
    await this.garantirAcesso(usuario, estoqueId, NivelPermissao.CONSULTAR);
    const minimo = await this.prisma.estoqueMinimo.findUnique({
      where: { produtoId_estoqueId: { produtoId, estoqueId } },
      include: { produto: { select: PRODUTO_RESUMO } },
    });
    if (!minimo) throw new NotFoundException('Estoque mínimo não configurado.');
    return minimo;
  }

  async definir(
    estoqueId: number,
    produtoId: number,
    dto: DefinirEstoqueMinimoDto,
    usuario: UsuarioAutenticado,
  ) {
    await this.garantirAcesso(usuario, estoqueId, NivelPermissao.GERENCIAR);
    const produto = await this.prisma.produto.findUnique({
      where: { id: produtoId },
      select: { tipoControle: true },
    });
    if (!produto) throw new NotFoundException('Produto não encontrado.');
    // Bens patrimoniais não têm saldo por quantidade, então o alerta de
    // estoque baixo não se aplica a eles (ESCOPO 5.6).
    if (produto.tipoControle !== TipoControle.CONSUMO)
      throw new BadRequestException(
        'Estoque mínimo só se aplica a produto de consumo.',
      );
    // Sem include de relações para permitir o upsert nativo do PostgreSQL:
    // PUTs concorrentes mantêm uma única configuração por produto e estoque.
    return this.prisma.estoqueMinimo.upsert({
      where: { produtoId_estoqueId: { produtoId, estoqueId } },
      create: { produtoId, estoqueId, quantidadeMinima: dto.quantidadeMinima },
      update: { quantidadeMinima: dto.quantidadeMinima },
    });
  }

  async remover(
    estoqueId: number,
    produtoId: number,
    usuario: UsuarioAutenticado,
  ) {
    await this.garantirAcesso(usuario, estoqueId, NivelPermissao.GERENCIAR);
    const { count } = await this.prisma.estoqueMinimo.deleteMany({
      where: { estoqueId, produtoId },
    });
    if (!count) throw new NotFoundException('Estoque mínimo não configurado.');
  }

  private async garantirAcesso(
    usuario: UsuarioAutenticado,
    estoqueId: number,
    nivel: NivelPermissao,
  ) {
    if (!(await this.prisma.estoque.count({ where: { id: estoqueId } }))) {
      throw new NotFoundException('Estoque não encontrado.');
    }
    // Verifica o estoque específico. Permissão de editar o catálogo global
    // não autoriza alterar mínimos de outros estoques.
    await this.permissoes.verificar(usuario, estoqueId, nivel);
  }
}
