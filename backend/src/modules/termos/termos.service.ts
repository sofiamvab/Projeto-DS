import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import type { Emprestimo } from '../../generated/prisma/client';
import PDFDocument from 'pdfkit';

@Injectable()
export class TermosService {
  constructor(private prisma: PrismaService) {}

  async gerarPdf(emprestimoId: number): Promise<Buffer> {
    const emprestimo = await this.prisma.emprestimo.findUnique({
      where: { id: emprestimoId },
      include: {
        tomador: true,
        itens: { include: { bem: { include: { produto: true } } } },
      },
    });

    if (!emprestimo) {
      throw new NotFoundException('Empréstimo não encontrado.');
    }

    return new Promise<Buffer>((resolve) => {
      const doc = new PDFDocument({ margin: 50 });
      const buffers: Buffer[] = [];

      doc.on('data', buffers.push.bind(buffers));
      doc.on('end', () => resolve(Buffer.concat(buffers)));

      doc.fontSize(16).text('TERMO DE RESPONSABILIDADE', { align: 'center' });
      doc.moveDown();

      doc.fontSize(12).text(`Termo Nº: ${emprestimo.ano}/${emprestimo.numero}`);
      doc.text(`Unidade: ${emprestimo.unidadeAcautelamento}`);
      doc.text(
        `Data de Retirada: ${emprestimo.dataRetirada.toLocaleDateString('pt-BR')}`,
      );
      doc.moveDown();

      doc.fontSize(14).text('Dados do Tomador', { underline: true });
      doc.fontSize(12).text(`Nome: ${emprestimo.tomador.nome}`);
      doc.text(`Vínculo: ${emprestimo.tomador.tipoVinculo}`);
      if (emprestimo.tomador.cpf) {
        doc.text(`CPF: ${emprestimo.tomador.cpf}`);
      }
      if (emprestimo.tomador.siape) {
        doc.text(`SIAPE: ${emprestimo.tomador.siape}`);
      }
      doc.moveDown();

      doc.fontSize(14).text('Bens Acautelados', { underline: true });
      doc.fontSize(12);

      emprestimo.itens.forEach((item, index) => {
        const bem = item.bem;
        const tomb = bem.tombamento ? bem.tombamento : 'N/A';
        const serie = bem.numeroSerie ? bem.numeroSerie : 'N/A';
        doc.text(
          `${index + 1}. ${bem.produto.descricao} (Tombamento: ${tomb}, Série: ${serie})`,
        );
      });

      doc.moveDown(2);

      doc.text(
        'Declaro ter recebido os bens listados em perfeitas condições de uso e assumo o compromisso de zelar pela sua conservação, comprometendo-me a devolvê-los no prazo estipulado.',
        { align: 'justify' },
      );

      doc.moveDown(5);
      doc.text('_______________________________________________________', {
        align: 'center',
      });
      doc.text('Assinatura do Tomador', { align: 'center' });

      doc.end();
    });
  }

  async salvarUpload(
    emprestimoId: number,
    caminhoArquivo: string,
  ): Promise<Emprestimo> {
    const emprestimo = await this.prisma.emprestimo.findUnique({
      where: { id: emprestimoId },
    });

    if (!emprestimo) {
      throw new NotFoundException('Empréstimo não encontrado.');
    }

    return this.prisma.emprestimo.update({
      where: { id: emprestimoId },
      data: {
        arquivoTermoAssinado: caminhoArquivo,
        statusTermo: 'ASSINADO',
      },
    });
  }
}
