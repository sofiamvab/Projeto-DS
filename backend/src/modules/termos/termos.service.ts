import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { mkdir, readFile, unlink, writeFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { join, resolve } from 'node:path';
import PDFDocument from 'pdfkit';
import { PrismaService } from '../../prisma/prisma.service';
import type { UsuarioAutenticado } from '../auth/usuario-autenticado';
import { numeroTermo, OperacoesService } from '../operacoes/operacoes.service';

export const PASTA_PADRAO_UPLOADS = 'uploads/termos';

const TIPOS: Record<string, string> = {
  pdf: 'application/pdf',
  png: 'image/png',
  jpg: 'image/jpeg',
};

// Nome que `salvarUpload` gera: UUID v4 + extensão conhecida.
const NOME_DE_ARQUIVO =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(pdf|png|jpg)$/;

// O banco guarda só o nome do arquivo. Até 16/11/2026 guardava o caminho
// absoluto da máquina que recebeu o upload, o que quebrava os anexos assim que
// a API subisse de outra pasta. Esta função aceita os dois formatos e devolve
// sempre o nome — o separador do Windows entra porque os caminhos antigos
// foram gravados pelo sistema de quem anexou.
//
// Validar contra o formato esperado também fecha travessia de diretório: um
// valor como "../../.env" não passa.
export function nomeDoArquivo(valor: string): string | null {
  const nome = valor.split(/[/\\]/).pop() ?? '';
  return NOME_DE_ARQUIVO.test(nome) ? nome : null;
}

@Injectable()
export class TermosService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly operacoes: OperacoesService,
    private readonly config: ConfigService,
  ) {}
  // Pasta dos termos assinados. Vem do ambiente para não depender de onde a
  // API foi iniciada, e para deixar claro o que precisa entrar no backup.
  private get pasta(): string {
    return resolve(
      this.config.get<string>('UPLOADS_DIR', PASTA_PADRAO_UPLOADS),
    );
  }
  async gerarPdf(id: number, usuario: UsuarioAutenticado): Promise<Buffer> {
    await this.operacoes.autorizarTermo(id, usuario);
    const e = await this.prisma.emprestimo.findUniqueOrThrow({
      where: { id },
      include: {
        tomador: true,
        usuarioResponsavel: true,
        itens: { include: { bem: { include: { produto: true } } } },
      },
    });
    const data = (d: Date | null) =>
      d
        ? new Intl.DateTimeFormat('pt-BR', { timeZone: 'UTC' }).format(d)
        : 'INDEFINIDO';
    return new Promise<Buffer>((resolvePdf, reject) => {
      const doc = new PDFDocument({
        size: 'A4',
        margin: 48,
        bufferPages: true,
        info: {
          Title: 'Termo ' + numeroTermo(e),
          Author: 'GERINFRA - CIn/UFPE',
        },
      });
      const partes: Buffer[] = [];
      doc.on('data', (b) => partes.push(b as Buffer));
      doc.on('error', reject);
      doc.on('end', () => resolvePdf(Buffer.concat(partes)));
      doc
        .fillColor('#16365c')
        .font('Helvetica-Bold')
        .fontSize(17)
        .text('UNIVERSIDADE FEDERAL DE PERNAMBUCO', { align: 'center' });
      doc
        .fontSize(12)
        .text('CENTRO DE INFORMÁTICA · GERINFRA', { align: 'center' });
      doc
        .moveDown(0.7)
        .fillColor('#555555')
        .font('Helvetica')
        .fontSize(9)
        .text(
          'Responsabilidade de guarda e uso de bens patrimoniais · Referência: IN nº 205/1988',
          { align: 'center' },
        );
      doc
        .moveDown(1.5)
        .fillColor('#16365c')
        .font('Helvetica-Bold')
        .fontSize(15)
        .text('TERMO DE RESPONSABILIDADE Nº ' + numeroTermo(e), {
          align: 'center',
        });
      doc.moveDown().fillColor('#222222').fontSize(11);
      const linha = (nome: string, valor: string | null | undefined) => {
        if (valor)
          doc
            .font('Helvetica-Bold')
            .text(nome + ': ', { continued: true })
            .font('Helvetica')
            .text(valor);
      };
      const t = e.tomador;
      linha('Detentor', t.nome);
      linha(
        'Vínculo',
        t.tipoVinculo === 'ALUNO'
          ? 'Aluno'
          : t.tipoVinculo === 'SERVIDOR'
            ? 'Servidor público'
            : 'Celetista / Terceirizado',
      );
      if (t.tipoVinculo === 'SERVIDOR') linha('SIAPE', t.siape);
      else linha('CPF', t.cpf);
      if (t.tipoVinculo === 'ALUNO') linha('Curso', t.curso);
      else {
        linha('Lotação', t.lotacao);
        linha('Cargo', t.cargo);
      }
      linha('Telefone', t.telefone);
      linha('E-mail', t.email);
      doc.moveDown(0.7);
      linha('Unidade de acautelamento', e.unidadeAcautelamento);
      linha('Abertura', data(e.dataRetirada));
      linha('Devolução prevista', data(e.prazoDevolucao));
      doc.moveDown().font('Helvetica-Bold').text('BENS ACAUTELADOS');
      e.itens.forEach((item, index) => {
        if (doc.y > 660) doc.addPage();
        const b = item.bem;
        doc
          .moveDown(0.7)
          .font('Helvetica-Bold')
          .text(String(index + 1) + '. ' + b.produto.descricao);
        doc
          .font('Helvetica')
          .fontSize(10)
          .text(
            'Tombamento: ' +
              (b.tombamento || 'Não informado') +
              '  |  Nº de série: ' +
              (b.numeroSerie || 'Não informado'),
          );
        doc.text(
          'Marca / modelo: ' +
            ([b.produto.marca, b.produto.modelo].filter(Boolean).join(' / ') ||
              'Não informado'),
        );
      });
      if (doc.y > 540) doc.addPage();
      doc
        .moveDown(1.5)
        .font('Helvetica-Bold')
        .fontSize(11)
        .text('DECLARAÇÃO DE RESPONSABILIDADE');
      doc
        .moveDown(0.5)
        .font('Helvetica')
        .fontSize(10)
        .text(
          'Declaro que recebi os bens relacionados neste termo e assumo a responsabilidade pela guarda, conservação e uso adequado. Comprometo-me a comunicar ocorrências à GERINFRA e devolver os bens ao término do prazo ou quando solicitado, para conferência e registro das condições de devolução.',
          { align: 'justify', lineGap: 3 },
        );
      if (e.observacoes) {
        doc.moveDown();
        linha('Observações', e.observacoes);
      }
      doc
        .moveDown(2)
        .text('Recife, ' + data(e.dataRetirada) + '.', { align: 'right' });
      doc.moveDown(3).text('____________________________________________', {
        align: 'center',
      });
      doc.text(t.nome + ' — Detentor', { align: 'center' });
      doc.moveDown(2).text('____________________________________________', {
        align: 'center',
      });
      doc.text(e.usuarioResponsavel.nome + ' — Servidor responsável', {
        align: 'center',
      });
      const paginas = doc.bufferedPageRange();
      for (let i = 0; i < paginas.count; i++) {
        doc.switchToPage(i);
        doc
          .fontSize(8)
          .fillColor('#777777')
          .text(
            'GERINFRA · Termo ' +
              numeroTermo(e) +
              ' · Página ' +
              (i + 1) +
              ' de ' +
              paginas.count,
            48,
            790,
            { align: 'center', lineBreak: false },
          );
      }
      doc.end();
    });
  }
  async salvarUpload(
    id: number,
    arquivo: Express.Multer.File | undefined,
    usuario: UsuarioAutenticado,
  ) {
    const e = await this.operacoes.autorizarTermo(id, usuario);
    if (!arquivo?.buffer?.length)
      throw new BadRequestException('Selecione um PDF ou uma imagem JPEG/PNG.');
    const b = arquivo.buffer;
    const pdf = b.subarray(0, 5).toString() === '%PDF-';
    const png = b
      .subarray(0, 8)
      .equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
    const jpg = b[0] === 255 && b[1] === 216 && b[2] === 255;
    if (!pdf && !png && !jpg)
      throw new BadRequestException(
        'Formato inválido. Envie PDF, JPEG ou PNG.',
      );
    const pasta = this.pasta;
    await mkdir(pasta, { recursive: true });
    const nome = randomUUID() + (pdf ? '.pdf' : png ? '.png' : '.jpg');
    const caminho = join(pasta, nome);
    await writeFile(caminho, b, { flag: 'wx' });
    try {
      const atualizado = await this.prisma.emprestimo.update({
        where: { id },
        data: { arquivoTermoAssinado: nome, statusTermo: 'ASSINADO' },
      });
      const anterior =
        e.arquivoTermoAssinado && nomeDoArquivo(e.arquivoTermoAssinado);
      if (anterior) await unlink(join(pasta, anterior)).catch(() => undefined);
      return { id: atualizado.id, statusTermo: atualizado.statusTermo };
    } catch (erro) {
      await unlink(caminho).catch(() => undefined);
      throw erro;
    }
  }
  async baixarAssinado(id: number, usuario: UsuarioAutenticado) {
    const e = await this.operacoes.autorizarTermo(id, usuario);
    if (!e.arquivoTermoAssinado)
      throw new NotFoundException('Termo assinado não anexado.');
    const nome = nomeDoArquivo(e.arquivoTermoAssinado);
    if (!nome) throw new NotFoundException('Arquivo não encontrado.');
    try {
      return {
        buffer: await readFile(join(this.pasta, nome)),
        tipo: TIPOS[nome.split('.').pop()!],
      };
    } catch {
      throw new NotFoundException(
        'Arquivo não encontrado. Anexe novamente o termo.',
      );
    }
  }
}
