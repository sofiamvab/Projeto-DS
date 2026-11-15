import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  type Bem,
  NivelPermissao,
  Prisma,
  SituacaoBem,
  StatusEmprestimo,
  StatusTermo,
  TipoControle,
  TipoMovimentacao,
  TipoVinculo,
} from '../../generated/prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { PermissoesEstoqueService } from '../auth/permissoes-estoque.service';
import { PAPEL_ADMIN } from '../auth/usuario-autenticado';
import type { UsuarioAutenticado } from '../auth/usuario-autenticado';
import { MovimentacoesService } from '../movimentacoes/movimentacoes.service';
import { validarTomador } from '../tomadores/tomadores.service';
import {
  AtualizarBemDto,
  ConfiguracaoDto,
  CriarBemDto,
  CriarEmprestimoDto,
  DevolverDto,
} from './operacoes.dto';

const detalhesEmprestimo = {
  tomador: true,
  estoque: true,
  usuarioResponsavel: { select: { nome: true } },
  itens: { include: { bem: { include: { produto: true } } } },
} satisfies Prisma.EmprestimoInclude;

export const hojeRecife = () =>
  new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Recife',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
export const numeroTermo = (e: { numero: number; ano: number }) =>
  String(e.numero).padStart(3, '0') + '/' + e.ano;

// Setor padrão dos bens (ESCOPO 4). Bens de outro setor estão só sob guarda
// e não podem ser emprestados nem movimentados pela GERINFRA (RF15).
export const SETOR_GERINFRA = 'GERINFRA';
const ehDaGerinfra = (setor: string) => setor.toUpperCase() === SETOR_GERINFRA;

// Situações aceitas no cadastro e situações que encerram o ciclo do bem.
const SITUACOES_INICIAIS: SituacaoBem[] = [
  SituacaoBem.DISPONIVEL,
  SituacaoBem.EM_USO,
];
const SITUACOES_FINAIS: SituacaoBem[] = [
  SituacaoBem.BAIXADO,
  SituacaoBem.DOADO,
];

const mudaEstoque = (bem: Bem, dto: AtualizarBemDto) =>
  !!dto.estoqueId && dto.estoqueId !== bem.estoqueId;
const mudaSituacao = (bem: Bem, dto: AtualizarBemDto) =>
  !!dto.situacao && dto.situacao !== bem.situacao;
const mudaSetor = (bem: Bem, dto: AtualizarBemDto) =>
  !!dto.setorProprietario && dto.setorProprietario !== bem.setorProprietario;

// Regras da edição de um bem (ESCOPO 4 e 5.3, RF15), na ordem em que são
// conferidas: a primeira que falhar define o erro devolvido.
function validarEdicaoDoBem(bem: Bem, dto: AtualizarBemDto) {
  if (bem.situacao === SituacaoBem.EMPRESTADO)
    throw new ConflictException('Devolva o bem antes de alterar seu cadastro.');
  if (
    SITUACOES_FINAIS.includes(bem.situacao) &&
    (mudaSituacao(bem, dto) || mudaEstoque(bem, dto))
  )
    throw new ConflictException(
      'Bens baixados ou doados preservam a situação e o estoque do registro histórico.',
    );
  if (dto.produtoId && dto.produtoId !== bem.produtoId)
    throw new BadRequestException(
      'O produto de um bem com histórico não pode ser alterado.',
    );
  if (dto.situacao === SituacaoBem.EMPRESTADO)
    throw new BadRequestException(
      'Use o módulo de empréstimos para emprestar o bem.',
    );
  if (
    !(dto.tombamento ?? bem.tombamento) &&
    !(dto.numeroSerie ?? bem.numeroSerie)
  )
    throw new BadRequestException('Informe tombamento ou número de série.');
  if (
    !ehDaGerinfra(bem.setorProprietario) &&
    (mudaEstoque(bem, dto) || mudaSituacao(bem, dto) || mudaSetor(bem, dto))
  )
    throw new BadRequestException(
      'Bem de outro setor está apenas sob guarda e não pode ser movimentado pela GERINFRA.',
    );
}

@Injectable()
export class OperacoesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly permissoes: PermissoesEstoqueService,
    private readonly movimentos: MovimentacoesService,
  ) {}

  async configuracao() {
    return (
      (await this.prisma.configuracao.findUnique({ where: { id: 1 } })) ?? {
        id: 1,
        prazoPadraoDias: 7,
        unidadeAcautelamento: 'DIRETORIA DO CENTRO DE INFORMÁTICA - CIN',
        alertasAtivos: true,
      }
    );
  }
  salvarConfiguracao(dto: ConfiguracaoDto) {
    return this.prisma.configuracao.upsert({
      where: { id: 1 },
      create: { id: 1, ...dto },
      update: dto,
    });
  }
  private async transacao<T>(fn: (tx: Prisma.TransactionClient) => Promise<T>) {
    try {
      return await this.prisma.$transaction(fn, {
        isolationLevel: 'Serializable',
      });
    } catch (e) {
      if (
        (e instanceof Prisma.PrismaClientKnownRequestError &&
          ['P2034', 'P2002'].includes(e.code)) ||
        (e instanceof Error &&
          e.name === 'DriverAdapterError' &&
          (e.cause as { kind?: string })?.kind === 'TransactionWriteConflict')
      ) {
        throw new ConflictException(
          'Os dados foram alterados durante a operação ou já estão em uso. Atualize e tente novamente.',
        );
      }
      throw e;
    }
  }
  async listarBens(usuario: UsuarioAutenticado, estoqueId?: number) {
    if (estoqueId)
      await this.permissoes.verificar(
        usuario,
        estoqueId,
        NivelPermissao.CONSULTAR,
      );
    return this.prisma.bem.findMany({
      where: { estoqueId, estoque: this.permissoes.estoquesVisiveis(usuario) },
      include: { produto: { include: { categoria: true } }, estoque: true },
      orderBy: { id: 'desc' },
    });
  }
  async criarBem(dto: CriarBemDto, usuario: UsuarioAutenticado) {
    await this.permissoes.verificar(
      usuario,
      dto.estoqueId,
      NivelPermissao.GERENCIAR,
    );
    if (!dto.tombamento && !dto.numeroSerie)
      throw new BadRequestException('Informe tombamento ou número de série.');
    if (dto.situacao && !SITUACOES_INICIAIS.includes(dto.situacao))
      throw new BadRequestException(
        'Cadastre o bem como disponível ou em uso.',
      );
    return this.transacao(async (tx) => {
      const produto = await tx.produto.findUnique({
        where: { id: dto.produtoId },
      });
      const estoque = await tx.estoque.findUnique({
        where: { id: dto.estoqueId },
      });
      if (!produto || !estoque)
        throw new NotFoundException('Produto ou estoque não encontrado.');
      if (
        !estoque.ativo ||
        !produto.ativo ||
        produto.tipoControle !== TipoControle.PATRIMONIAL
      )
        throw new BadRequestException(
          'Selecione estoque ativo e produto patrimonial ativo.',
        );
      const bem = await tx.bem.create({
        data: {
          ...dto,
          setorProprietario: dto.setorProprietario?.trim() || SETOR_GERINFRA,
        },
        include: { produto: true, estoque: true },
      });
      if (ehDaGerinfra(bem.setorProprietario))
        await tx.movimentacao.create({
          data: {
            tipo: TipoMovimentacao.ENTRADA,
            produtoId: bem.produtoId,
            bemId: bem.id,
            estoqueId: bem.estoqueId,
            quantidade: 1,
            usuarioId: usuario.id,
            observacao: 'Cadastro de bem patrimonial',
          },
        });
      return bem;
    });
  }
  async atualizarBem(
    id: number,
    dto: AtualizarBemDto,
    usuario: UsuarioAutenticado,
  ) {
    const existente = await this.prisma.bem.findUnique({ where: { id } });
    if (!existente) throw new NotFoundException('Bem não encontrado.');
    await this.permissoes.verificar(
      usuario,
      existente.estoqueId,
      NivelPermissao.GERENCIAR,
    );
    if (dto.estoqueId && dto.estoqueId !== existente.estoqueId)
      await this.permissoes.verificar(
        usuario,
        dto.estoqueId,
        NivelPermissao.GERENCIAR,
      );
    return this.transacao(async (tx) => {
      const bem = await tx.bem.findUniqueOrThrow({ where: { id } });
      if (bem.estoqueId !== existente.estoqueId)
        throw new ConflictException(
          'O bem foi transferido durante a operação. Atualize a página.',
        );
      validarEdicaoDoBem(bem, dto);
      await this.registrarMovimentosDaEdicao(tx, bem, dto, usuario);
      return tx.bem.update({
        where: { id },
        data: dto,
        include: { produto: true, estoque: true },
      });
    });
  }
  // Troca de estoque gera TRANSFERENCIA; passar a BAIXADO gera BAIXA (ESCOPO 5.3).
  private async registrarMovimentosDaEdicao(
    tx: Prisma.TransactionClient,
    bem: Bem,
    dto: AtualizarBemDto,
    usuario: UsuarioAutenticado,
  ) {
    const movimento = {
      produtoId: bem.produtoId,
      bemId: bem.id,
      quantidade: 1,
    };
    if (mudaEstoque(bem, dto)) {
      const destino = await tx.estoque.findUnique({
        where: { id: dto.estoqueId },
      });
      if (!destino?.ativo)
        throw new BadRequestException(
          'Estoque de destino desativado ou inexistente.',
        );
      await tx.movimentacao.create({
        data: {
          ...movimento,
          tipo: TipoMovimentacao.TRANSFERENCIA,
          estoqueId: bem.estoqueId,
          estoqueDestinoId: dto.estoqueId,
          usuarioId: usuario.id,
        },
      });
    }
    if (
      dto.situacao === SituacaoBem.BAIXADO &&
      bem.situacao !== SituacaoBem.BAIXADO
    )
      await tx.movimentacao.create({
        data: {
          ...movimento,
          tipo: TipoMovimentacao.BAIXA,
          estoqueId: dto.estoqueId ?? bem.estoqueId,
          usuarioId: usuario.id,
        },
      });
  }
  async historicoBem(id: number, usuario: UsuarioAutenticado) {
    const bem = await this.prisma.bem.findUnique({ where: { id } });
    if (!bem) throw new NotFoundException('Bem não encontrado.');
    await this.permissoes.verificar(
      usuario,
      bem.estoqueId,
      NivelPermissao.CONSULTAR,
    );
    return this.prisma.movimentacao.findMany({
      where: { bemId: id, estoque: this.permissoes.estoquesVisiveis(usuario) },
      orderBy: { dataHora: 'desc' },
      include: {
        usuario: { select: { nome: true } },
        estoque: true,
        estoqueDestino: true,
        emprestimo: {
          select: {
            ano: true,
            numero: true,
            tomador: { select: { nome: true } },
          },
        },
      },
    });
  }
  async listarEmprestimos(usuario: UsuarioAutenticado, estoqueId?: number) {
    if (estoqueId)
      await this.permissoes.verificar(
        usuario,
        estoqueId,
        NivelPermissao.CONSULTAR,
      );
    const emprestimos = await this.prisma.emprestimo.findMany({
      where: { estoqueId, estoque: this.permissoes.estoquesVisiveis(usuario) },
      include: detalhesEmprestimo,
      orderBy: { id: 'desc' },
    });
    const gerenciaveis = await this.prisma.estoque.findMany({
      where: this.permissoes.estoquesGerenciaveis(usuario),
      select: { id: true },
    });
    const ids = new Set(gerenciaveis.map((e) => e.id));
    return emprestimos.map((e) => ({
      ...e,
      arquivoTermoAssinado: undefined,
      termoAssinadoDisponivel: !!e.arquivoTermoAssinado,
      numeroTermo: numeroTermo(e),
      atrasado:
        e.status !== StatusEmprestimo.DEVOLVIDO &&
        !!e.prazoDevolucao &&
        e.prazoDevolucao.toISOString().slice(0, 10) < hojeRecife(),
      podeGerenciar: ids.has(e.estoqueId),
      tomador: ids.has(e.estoqueId)
        ? e.tomador
        : {
            ...e.tomador,
            cpf: e.tomador.cpf ? '***.***.***-**' : null,
            telefone: e.tomador.telefone ? '(**) *****-****' : null,
          },
    }));
  }
  async autorizarTermo(id: number, usuario: UsuarioAutenticado) {
    const e = await this.prisma.emprestimo.findUnique({ where: { id } });
    if (!e) throw new NotFoundException('Empréstimo não encontrado.');
    // O termo contém CPF e telefone: exige acesso de gestão, inclusive no download.
    await this.permissoes.verificar(
      usuario,
      e.estoqueId,
      NivelPermissao.GERENCIAR,
    );
    return e;
  }
  async criarEmprestimo(dto: CriarEmprestimoDto, usuario: UsuarioAutenticado) {
    await this.permissoes.verificar(
      usuario,
      dto.estoqueId,
      NivelPermissao.GERENCIAR,
    );
    const config = await this.configuracao();
    return this.transacao(async (tx) => {
      const tomador = await tx.tomador.findUnique({
        where: { id: dto.tomadorId },
      });
      if (!tomador) throw new NotFoundException('Tomador não encontrado.');
      const acessivel =
        usuario.papeis.includes(PAPEL_ADMIN) ||
        !(await tx.emprestimo.count({ where: { tomadorId: tomador.id } })) ||
        !!(await tx.emprestimo.count({
          where: {
            tomadorId: tomador.id,
            estoque: this.permissoes.estoquesGerenciaveis(usuario),
          },
        }));
      if (!acessivel) throw new NotFoundException('Tomador não encontrado.');
      validarTomador(tomador);
      const estoque = await tx.estoque.findUnique({
        where: { id: dto.estoqueId },
      });
      if (!estoque?.ativo)
        throw new BadRequestException('Estoque desativado ou inexistente.');
      const bens = await tx.bem.findMany({
        where: { id: { in: dto.bemIds }, estoqueId: dto.estoqueId },
        include: { produto: true },
      });
      if (
        bens.length !== dto.bemIds.length ||
        bens.some(
          (b) =>
            b.situacao !== SituacaoBem.DISPONIVEL ||
            !ehDaGerinfra(b.setorProprietario) ||
            !b.produto.ativo ||
            b.produto.tipoControle !== TipoControle.PATRIMONIAL,
        )
      )
        throw new ConflictException(
          'Escolha apenas bens disponíveis da GERINFRA neste estoque.',
        );
      if (
        dto.prazoDevolucao === null &&
        tomador.tipoVinculo !== TipoVinculo.SERVIDOR
      )
        throw new BadRequestException(
          'Prazo indefinido é permitido somente para servidores.',
        );
      const hoje = hojeRecife();
      const prazo =
        dto.prazoDevolucao === null
          ? null
          : (dto.prazoDevolucao ??
            new Date(
              new Date(hoje + 'T12:00:00Z').getTime() +
                config.prazoPadraoDias * 86400000,
            )
              .toISOString()
              .slice(0, 10));
      if (prazo && (!/^\d{4}-\d{2}-\d{2}$/.test(prazo) || prazo < hoje))
        throw new BadRequestException(
          'O prazo deve ser uma data a partir de hoje.',
        );
      const ano = Number(hoje.slice(0, 4));
      const ultimo = await tx.emprestimo.aggregate({
        where: { ano },
        _max: { numero: true },
      });
      const e = await tx.emprestimo.create({
        data: {
          ano,
          numero: (ultimo._max.numero ?? 0) + 1,
          estoqueId: dto.estoqueId,
          tomadorId: dto.tomadorId,
          prazoDevolucao: prazo ? new Date(prazo + 'T00:00:00Z') : null,
          unidadeAcautelamento: config.unidadeAcautelamento,
          usuarioResponsavelId: usuario.id,
          observacoes: dto.observacoes,
          itens: { create: bens.map((b) => ({ bemId: b.id })) },
        },
      });
      for (const bem of bens) {
        await tx.bem.update({
          where: { id: bem.id },
          data: { situacao: SituacaoBem.EMPRESTADO },
        });
        await tx.movimentacao.create({
          data: {
            tipo: TipoMovimentacao.EMPRESTIMO,
            produtoId: bem.produtoId,
            bemId: bem.id,
            estoqueId: bem.estoqueId,
            quantidade: 1,
            usuarioId: usuario.id,
            emprestimoId: e.id,
          },
        });
      }
      return { ...e, numeroTermo: numeroTermo(e) };
    });
  }
  async devolver(id: number, dto: DevolverDto, usuario: UsuarioAutenticado) {
    await this.autorizarTermo(id, usuario);
    return this.transacao(async (tx) => {
      const e = await tx.emprestimo.findUniqueOrThrow({
        where: { id },
        include: { itens: { include: { bem: true } } },
      });
      const selecionados = e.itens.filter((i) => dto.itemIds.includes(i.id));
      if (
        selecionados.length !== dto.itemIds.length ||
        selecionados.some((i) => i.dataDevolucao)
      )
        throw new ConflictException(
          'Selecione itens deste empréstimo que ainda não foram devolvidos.',
        );
      for (const item of selecionados) {
        await tx.emprestimoItem.update({
          where: { id: item.id },
          data: {
            dataDevolucao: new Date(),
            estadoDevolucao: dto.estadoDevolucao.trim(),
            observacaoDevolucao: dto.observacao,
            usuarioDevolucaoId: usuario.id,
          },
        });
        await tx.bem.update({
          where: { id: item.bemId },
          data: { situacao: SituacaoBem.DISPONIVEL },
        });
        await tx.movimentacao.create({
          data: {
            tipo: TipoMovimentacao.DEVOLUCAO,
            produtoId: item.bem.produtoId,
            bemId: item.bemId,
            estoqueId: e.estoqueId,
            quantidade: 1,
            usuarioId: usuario.id,
            emprestimoId: id,
            observacao: dto.observacao,
          },
        });
      }
      const restantes = await tx.emprestimoItem.count({
        where: { emprestimoId: id, dataDevolucao: null },
      });
      return tx.emprestimo.update({
        where: { id },
        data: {
          status: restantes
            ? StatusEmprestimo.DEVOLVIDO_PARCIAL
            : StatusEmprestimo.DEVOLVIDO,
        },
      });
    });
  }
  async dashboard(usuario: UsuarioAutenticado) {
    const estoques = await this.prisma.estoque.findMany({
      where: { ...this.permissoes.estoquesVisiveis(usuario), ativo: true },
      orderBy: { nome: 'asc' },
    });
    const [bens, emprestimos, config, alertas] = await Promise.all([
      this.listarBens(usuario),
      this.listarEmprestimos(usuario),
      this.configuracao(),
      this.movimentos.listarAlertasVisiveis(usuario),
    ]);
    const saldos = await Promise.all(
      estoques.map(async (estoque) => ({
        estoque,
        saldos: await this.movimentos.listarSaldos(estoque.id, {}, usuario),
      })),
    );
    const hoje = new Date(hojeRecife() + 'T00:00:00-03:00');
    const movimentosHoje = await this.prisma.movimentacao.count({
      where: {
        estoque: this.permissoes.estoquesVisiveis(usuario),
        dataHora: { gte: hoje },
      },
    });
    const produtos = new Set([
      ...bens.map((b) => b.produtoId),
      ...saldos.flatMap((s) => s.saldos.map((p) => p.produto.id)),
    ]);
    return {
      totalProdutos: produtos.size,
      totalBens: bens.length,
      movimentosHoje,
      emprestimosAbertos: emprestimos.filter(
        (e) => e.status !== StatusEmprestimo.DEVOLVIDO,
      ).length,
      alertas: config.alertasAtivos ? alertas : [],
      saldos,
      atrasados: emprestimos.filter((e) => e.atrasado),
      ultimosEmprestimos: emprestimos.slice(0, 5),
      termosPendentes: emprestimos.filter(
        (e) => e.statusTermo !== StatusTermo.ASSINADO,
      ),
      estoques: estoques.map((e) => ({
        ...e,
        bens: bens.filter((b) => b.estoqueId === e.id).length,
        emprestados: bens.filter(
          (b) => b.estoqueId === e.id && b.situacao === SituacaoBem.EMPRESTADO,
        ).length,
      })),
    };
  }
}
