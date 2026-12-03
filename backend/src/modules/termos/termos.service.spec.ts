// Guarda do arquivo do termo assinado.
//
// O arquivo fica no banco (coluna arquivoTermoConteudo). O prisma é simulado
// com um registro em memória que aplica os dados gravados, para testar o
// comportamento de ponta a ponta do serviço sem banco real.
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { UsuarioAutenticado } from '../auth/usuario-autenticado';
import { PrismaService } from '../../prisma/prisma.service';
import { OperacoesService } from '../operacoes/operacoes.service';
import { TermosService } from './termos.service';

type Emprestimo = {
  id: number;
  arquivoTermoAssinado: string | null;
  arquivoTermoConteudo: Buffer | null;
  statusTermo: string;
};

describe('TermosService — arquivo do termo assinado', () => {
  const gestor: UsuarioAutenticado = {
    id: 1,
    keycloakId: 'kc-1',
    username: 'gestor',
    nome: 'Gestor',
    email: null,
    papeis: [],
  };
  const PDF = Buffer.from('%PDF-1.4 conteúdo de teste');
  const PNG = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10, 0, 0]);
  const JPG = Buffer.from([255, 216, 255, 224, 0, 16]);

  let emprestimo: Emprestimo;
  let update: jest.Mock;
  let service: TermosService;

  const arquivo = (buffer: Buffer) =>
    ({ buffer }) as unknown as Express.Multer.File;

  beforeEach(() => {
    emprestimo = {
      id: 900,
      arquivoTermoAssinado: null,
      arquivoTermoConteudo: null,
      statusTermo: 'GERADO',
    };
    update = jest
      .fn()
      .mockImplementation(({ data }: { data: Partial<Emprestimo> }) => {
        Object.assign(emprestimo, data);
        return Promise.resolve({ ...emprestimo });
      });
    const prisma = { emprestimo: { update } };
    const operacoes = {
      autorizarTermo: jest.fn().mockImplementation(() => emprestimo),
    } as unknown as OperacoesService;
    service = new TermosService(prisma as unknown as PrismaService, operacoes);
  });

  describe('salvarUpload', () => {
    it('grava o conteúdo e o nome no próprio empréstimo', async () => {
      // Técnica: partição (válida) — Requisito: decisão de 02/12/2026 (termo no banco)
      await service.salvarUpload(900, arquivo(PDF), gestor);
      expect(emprestimo.arquivoTermoConteudo).toEqual(PDF);
      expect(emprestimo.arquivoTermoAssinado).toMatch(/^[0-9a-f-]{36}\.pdf$/);
      expect(emprestimo.statusTermo).toBe('ASSINADO');
    });

    it('grava JPEG e PNG com a extensão certa', async () => {
      // Técnica: partição (válida) — Requisito: MVP-09
      await service.salvarUpload(900, arquivo(PNG), gestor);
      expect(emprestimo.arquivoTermoAssinado).toMatch(/\.png$/);
      await service.salvarUpload(900, arquivo(JPG), gestor);
      expect(emprestimo.arquivoTermoAssinado).toMatch(/\.jpg$/);
      expect(emprestimo.arquivoTermoConteudo).toEqual(JPG);
    });

    it('um novo upload substitui o anterior', async () => {
      // Técnica: partição (válida: substituição) — Requisito: MVP-09
      await service.salvarUpload(900, arquivo(PDF), gestor);
      const primeiroNome = emprestimo.arquivoTermoAssinado;
      await service.salvarUpload(900, arquivo(PNG), gestor);
      expect(emprestimo.arquivoTermoAssinado).not.toBe(primeiroNome);
      expect(emprestimo.arquivoTermoConteudo).toEqual(PNG);
    });

    it('recusa arquivo que não é PDF, PNG nem JPEG, sem gravar nada', async () => {
      // Técnica: partição (inválida: conteúdo de outro tipo) — Requisito: ESCOPO §11
      await expect(
        service.salvarUpload(900, arquivo(Buffer.from('<?php ?>')), gestor),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(update).not.toHaveBeenCalled();
    });

    it('recusa requisição sem arquivo', async () => {
      // Técnica: valor-limite (ausência) — Requisito: ESCOPO §11
      await expect(
        service.salvarUpload(900, undefined, gestor),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(update).not.toHaveBeenCalled();
    });
  });

  describe('baixarAssinado', () => {
    it('devolve o conteúdo gravado e o tipo pela extensão', async () => {
      // Técnica: partição (válida) — Requisito: MVP-09
      await service.salvarUpload(900, arquivo(PDF), gestor);
      const baixado = await service.baixarAssinado(900, gestor);
      expect(baixado.buffer).toEqual(PDF);
      expect(baixado.tipo).toBe('application/pdf');
    });

    it('devolve PNG com o tipo de imagem', async () => {
      // Técnica: partição (válida) — Requisito: MVP-09
      await service.salvarUpload(900, arquivo(PNG), gestor);
      const baixado = await service.baixarAssinado(900, gestor);
      expect(baixado.buffer).toEqual(PNG);
      expect(baixado.tipo).toBe('image/png');
    });

    it('responde 404 quando nada foi anexado', async () => {
      // Técnica: partição (inválida: sem anexo) — Requisito: MVP-09
      await expect(service.baixarAssinado(900, gestor)).rejects.toThrow(
        'Termo assinado não anexado.',
      );
      await expect(service.baixarAssinado(900, gestor)).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });

    it('pede novo anexo quando o registro tem nome mas não tem conteúdo', async () => {
      // Técnica: partição (inválida: anexo anterior à mudança para o banco) — Requisito: decisão de 02/12/2026
      emprestimo.arquivoTermoAssinado = 'antigo.pdf';
      emprestimo.arquivoTermoConteudo = null;
      await expect(service.baixarAssinado(900, gestor)).rejects.toThrow(
        'Arquivo não encontrado. Anexe novamente o termo.',
      );
    });
  });
});
