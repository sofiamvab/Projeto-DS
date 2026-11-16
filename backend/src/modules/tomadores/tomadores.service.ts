import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { TipoVinculo, type Tomador } from '../../generated/prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { PermissoesEstoqueService } from '../auth/permissoes-estoque.service';
import { PAPEL_ADMIN } from '../auth/usuario-autenticado';
import type { UsuarioAutenticado } from '../auth/usuario-autenticado';
import { mascararDadosPessoais } from './dados-pessoais';
import { CriarTomadorDto } from './dto/criar-tomador.dto';
import { AtualizarTomadorDto } from './dto/atualizar-tomador.dto';

export function validarTomador(t: Partial<Tomador>) {
  const campos =
    t.tipoVinculo === TipoVinculo.ALUNO
      ? ['nome', 'cpf', 'curso', 'telefone', 'email']
      : t.tipoVinculo === TipoVinculo.SERVIDOR
        ? ['nome', 'siape', 'lotacao', 'cargo']
        : ['nome', 'cpf', 'lotacao', 'cargo', 'email'];
  const faltantes = campos.filter(
    (c) => !String(t[c as keyof Tomador] ?? '').trim(),
  );
  if (faltantes.length)
    throw new BadRequestException(
      'Preencha os campos obrigatórios: ' + faltantes.join(', ') + '.',
    );
}

@Injectable()
export class TomadoresService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly permissoes: PermissoesEstoqueService,
  ) {}
  private filtro(usuario: UsuarioAutenticado) {
    if (usuario.papeis.includes(PAPEL_ADMIN)) return {};
    return {
      OR: [
        { criadoPorId: usuario.id },
        {
          emprestimos: {
            some: { estoque: this.permissoes.estoquesVisiveis(usuario) },
          },
        },
        { emprestimos: { none: {} } },
      ],
    };
  }
  private async exigirAcesso(usuario: UsuarioAutenticado, escrita = false) {
    if (usuario.papeis.includes(PAPEL_ADMIN)) return;
    const where = escrita
      ? this.permissoes.estoquesGerenciaveis(usuario)
      : this.permissoes.estoquesVisiveis(usuario);
    if (!(await this.prisma.estoque.count({ where })))
      throw new ForbiddenException('Sem permissão para acessar tomadores.');
  }
  private proteger(t: Tomador, completo: boolean) {
    return completo ? t : mascararDadosPessoais(t);
  }
  // Quem tem direito ao CPF e ao telefone sem máscara (LGPD, ESCOPO §11):
  // o admin, quem gerencia o estoque de algum empréstimo deste tomador e quem
  // o cadastrou. A mesma regra vale para editar: se a pessoa só enxerga a
  // máscara, deixá-la salvar gravaria "(**) *****-****" por cima do telefone.
  private temVinculo(
    usuario: UsuarioAutenticado,
    tomador: { criadoPorId: number | null },
    estoquesDosEmprestimos: number[],
    estoquesGerenciados: Set<number>,
  ) {
    return (
      usuario.papeis.includes(PAPEL_ADMIN) ||
      tomador.criadoPorId === usuario.id ||
      estoquesDosEmprestimos.some((id) => estoquesGerenciados.has(id))
    );
  }
  async criar(dto: CriarTomadorDto, usuario: UsuarioAutenticado) {
    await this.exigirAcesso(usuario, true);
    validarTomador(dto);
    return this.prisma.tomador.create({
      data: { ...dto, criadoPorId: usuario.id },
    });
  }
  async listar(usuario: UsuarioAutenticado) {
    await this.exigirAcesso(usuario);
    const tomadores = await this.prisma.tomador.findMany({
      where: this.filtro(usuario),
      orderBy: { nome: 'asc' },
      include: { emprestimos: { select: { estoqueId: true } } },
    });
    const gerenciaveis = await this.prisma.estoque.findMany({
      where: this.permissoes.estoquesGerenciaveis(usuario),
      select: { id: true },
    });
    const ids = new Set(gerenciaveis.map((e) => e.id));
    return tomadores.map(({ emprestimos, ...t }) =>
      this.proteger(
        t,
        this.temVinculo(
          usuario,
          t,
          emprestimos.map((e) => e.estoqueId),
          ids,
        ),
      ),
    );
  }
  async buscarPorId(id: number, usuario: UsuarioAutenticado) {
    const tomador = (await this.listar(usuario)).find((t) => t.id === id);
    if (!tomador) throw new NotFoundException('Tomador não encontrado.');
    return tomador;
  }
  private async exigirEdicao(id: number, usuario: UsuarioAutenticado) {
    await this.exigirAcesso(usuario, true);
    const t = await this.prisma.tomador.findFirst({
      where: { id, ...this.filtro(usuario) },
    });
    if (!t) throw new NotFoundException('Tomador não encontrado.');
    // Mesma regra do `temVinculo`: só edita quem vê o cadastro sem máscara.
    if (
      !usuario.papeis.includes(PAPEL_ADMIN) &&
      t.criadoPorId !== usuario.id &&
      !(await this.prisma.emprestimo.count({
        where: {
          tomadorId: id,
          estoque: this.permissoes.estoquesGerenciaveis(usuario),
        },
      }))
    )
      throw new ForbiddenException(
        'Você só pode editar tomadores que cadastrou ou que tenham empréstimo num estoque que você gerencia.',
      );
    return t;
  }
  async atualizar(
    id: number,
    dto: AtualizarTomadorDto,
    usuario: UsuarioAutenticado,
  ) {
    const t = await this.exigirEdicao(id, usuario);
    validarTomador({ ...t, ...dto });
    return this.prisma.tomador.update({ where: { id }, data: dto });
  }
  async remover(id: number, usuario: UsuarioAutenticado) {
    await this.exigirEdicao(id, usuario);
    if (await this.prisma.emprestimo.count({ where: { tomadorId: id } }))
      throw new BadRequestException(
        'Tomador com empréstimos não pode ser excluído.',
      );
    await this.prisma.tomador.delete({ where: { id } });
    return { message: 'Tomador removido.' };
  }
}
