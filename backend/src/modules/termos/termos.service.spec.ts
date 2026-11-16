// Guarda do arquivo do termo assinado.
//
// Usa uma pasta temporária de verdade em vez de mockar node:fs: o que está em
// jogo aqui é exatamente onde o arquivo é escrito e lido, e um mock de
// sistema de arquivos esconderia justamente isso.
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'node:crypto';
import { mkdtemp, readdir, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PrismaService } from '../../prisma/prisma.service';
import { UsuarioAutenticado } from '../auth/usuario-autenticado';
import { OperacoesService } from '../operacoes/operacoes.service';
import { nomeDoArquivo, TermosService } from './termos.service';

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

  let pasta: string;
  let prisma: { emprestimo: { update: jest.Mock } };
  let emprestimo: { id: number; arquivoTermoAssinado: string | null };
  let service: TermosService;

  const arquivo = (buffer: Buffer) =>
    ({ buffer }) as unknown as Express.Multer.File;

  beforeEach(async () => {
    pasta = await mkdtemp(join(tmpdir(), 'termos-'));
    emprestimo = { id: 900, arquivoTermoAssinado: null };
    prisma = {
      emprestimo: {
        update: jest
          .fn()
          .mockImplementation(({ data }: { data: { statusTermo: string } }) =>
            Promise.resolve({ id: 900, statusTermo: data.statusTermo }),
          ),
      },
    };
    const operacoes = {
      autorizarTermo: jest.fn().mockImplementation(() => emprestimo),
    } as unknown as OperacoesService;
    const config = {
      get: jest.fn().mockReturnValue(pasta),
    } as unknown as ConfigService;
    service = new TermosService(
      prisma as unknown as PrismaService,
      operacoes,
      config,
    );
  });

  describe('nomeDoArquivo', () => {
    const nome = `${randomUUID()}.pdf`;

    it('aceita o formato novo, que é só o nome', () => {
      // Técnica: partição (válida) — Requisito: decisão de 16/11/2026
      expect(nomeDoArquivo(nome)).toBe(nome);
    });

    it('aceita o caminho absoluto antigo, do Linux e do Windows', () => {
      // Técnica: partição (válida: compatibilidade) — Requisito: decisão de 16/11/2026
      // Os anexos gravados antes da mudança têm o caminho completo da máquina
      // que recebeu o upload, e precisam continuar abrindo.
      expect(nomeDoArquivo(`/srv/app/uploads/termos/${nome}`)).toBe(nome);
      expect(nomeDoArquivo(`C:\\app\\uploads\\termos\\${nome}`)).toBe(nome);
    });

    it.each([
      ['travessia de diretório', '../../.env'],
      ['travessia disfarçada de caminho', '/uploads/termos/../../.env'],
      ['extensão desconhecida', `${randomUUID()}.sh`],
      ['nome que não é UUID', 'termo.pdf'],
      ['vazio', ''],
    ])('recusa %s', (_rotulo, valor) => {
      // Técnica: partição (inválida) — Requisito: ESCOPO §11
      expect(nomeDoArquivo(valor)).toBeNull();
    });
  });

  describe('salvarUpload', () => {
    it('grava no banco só o nome do arquivo, não o caminho', async () => {
      // Técnica: partição (válida) — Requisito: decisão de 16/11/2026
      // É o ponto do defeito: com o caminho absoluto, mudar a pasta de onde a
      // API sobe fazia todos os termos já anexados sumirem.
      await service.salvarUpload(900, arquivo(PDF), gestor);
      const [chamada] = prisma.emprestimo.update.mock.calls[0] as [
        { data: { arquivoTermoAssinado: string } },
      ];
      const gravado = chamada.data.arquivoTermoAssinado;
      expect(gravado).toMatch(/^[0-9a-f-]{36}\.pdf$/);
      expect(gravado).not.toContain('/');
      expect(gravado).not.toContain('\\');
    });

    it('escreve o arquivo na pasta configurada', async () => {
      // Técnica: partição (válida) — Requisito: decisão de 16/11/2026
      await service.salvarUpload(900, arquivo(PNG), gestor);
      const arquivos = await readdir(pasta);
      expect(arquivos).toHaveLength(1);
      expect(arquivos[0]).toMatch(/\.png$/);
      expect(await readFile(join(pasta, arquivos[0]))).toEqual(PNG);
    });

    it('apaga o anexo anterior gravado no formato antigo', async () => {
      // Técnica: partição (válida: compatibilidade) — Requisito: decisão de 16/11/2026
      const antigo = `${randomUUID()}.pdf`;
      await writeFile(join(pasta, antigo), PDF);
      emprestimo.arquivoTermoAssinado = `/caminho/antigo/${antigo}`;
      await service.salvarUpload(900, arquivo(PDF), gestor);
      expect(await readdir(pasta)).not.toContain(antigo);
    });

    it('recusa arquivo que não é PDF, PNG nem JPEG', async () => {
      // Técnica: partição (inválida: conteúdo de outro tipo) — Requisito: ESCOPO §11
      await expect(
        service.salvarUpload(900, arquivo(Buffer.from('<?php ?>')), gestor),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(await readdir(pasta)).toHaveLength(0);
    });

    it('recusa requisição sem arquivo', async () => {
      // Técnica: valor-limite (ausência) — Requisito: ESCOPO §11
      await expect(
        service.salvarUpload(900, undefined, gestor),
      ).rejects.toBeInstanceOf(BadRequestException);
    });
  });

  describe('baixarAssinado', () => {
    it('lê o arquivo pelo nome gravado', async () => {
      // Técnica: partição (válida) — Requisito: MVP-09
      await service.salvarUpload(900, arquivo(PDF), gestor);
      const [nome] = await readdir(pasta);
      emprestimo.arquivoTermoAssinado = nome;
      const baixado = await service.baixarAssinado(900, gestor);
      expect(baixado.buffer).toEqual(PDF);
      expect(baixado.tipo).toBe('application/pdf');
    });

    it('abre um anexo gravado no formato antigo, de outra pasta', async () => {
      // Técnica: partição (válida: compatibilidade) — Requisito: decisão de 16/11/2026
      // O caminho gravado aponta para uma pasta que não existe nesta máquina;
      // o arquivo é procurado pelo nome, na pasta configurada agora.
      await service.salvarUpload(900, arquivo(PNG), gestor);
      const [nome] = await readdir(pasta);
      emprestimo.arquivoTermoAssinado = `/servidor/antigo/uploads/termos/${nome}`;
      const baixado = await service.baixarAssinado(900, gestor);
      expect(baixado.buffer).toEqual(PNG);
      expect(baixado.tipo).toBe('image/png');
    });

    it('responde 404 quando nada foi anexado', async () => {
      // Técnica: partição (inválida: sem anexo) — Requisito: MVP-09
      emprestimo.arquivoTermoAssinado = null;
      await expect(service.baixarAssinado(900, gestor)).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });

    it('responde 404 quando o caminho gravado tenta sair da pasta', async () => {
      // Técnica: partição (inválida: travessia de diretório) — Requisito: ESCOPO §11
      emprestimo.arquivoTermoAssinado = '../../.env';
      await expect(service.baixarAssinado(900, gestor)).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });

    it('responde 404 quando o registro existe mas o arquivo sumiu do disco', async () => {
      // Técnica: partição (inválida: arquivo apagado) — Requisito: MVP-09
      emprestimo.arquivoTermoAssinado = `${randomUUID()}.pdf`;
      await expect(service.baixarAssinado(900, gestor)).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });
});
