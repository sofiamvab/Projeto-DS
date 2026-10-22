import { describe, expect, it } from 'vitest';
import type { Movimentacao } from './api';
import {
  descreverItem,
  formatarDataHora,
  podeEstornar,
  rotuloDoTipo,
} from './formatar';

const ALMOXARIFADO = 1;
const LAB = 2;

function movimentacao(dados: Partial<Movimentacao>): Movimentacao {
  return {
    id: 10,
    tipo: 'ENTRADA',
    estoqueId: ALMOXARIFADO,
    estoqueDestinoId: null,
    quantidade: 5,
    quantidadeContada: null,
    dataHora: '2026-10-21T17:32:00.000Z',
    observacao: null,
    notaFiscal: null,
    fornecedor: null,
    produto: { id: 3, codigo: 'A001', descricao: 'Papel A4', unidade: 'resma' },
    estoque: { id: ALMOXARIFADO, nome: 'Almoxarifado' },
    estoqueDestino: null,
    usuario: { id: 7, nome: 'Marcos' },
    estorno: null,
    movimentacaoEstornada: null,
    ...dados,
  };
}

const transferencia = movimentacao({
  tipo: 'TRANSFERENCIA',
  estoqueDestinoId: LAB,
  estoqueDestino: { id: LAB, nome: 'Lab. Redes' },
});

describe('formatarDataHora', () => {
  it('mostra dd/mm/aaaa hh:mm no fuso de Recife', () => {
    expect(formatarDataHora('2026-10-21T17:32:00.000Z')).toBe(
      '21/10/2026 14:32',
    );
    // Perto da meia-noite UTC ainda é o dia anterior em Recife.
    expect(formatarDataHora('2026-10-22T01:30:00.000Z')).toBe(
      '21/10/2026 22:30',
    );
  });
});

describe('rotuloDoTipo e descreverItem', () => {
  it('entrada e saída mostram produto, quantidade e unidade', () => {
    expect(rotuloDoTipo(movimentacao({}), ALMOXARIFADO)).toEqual({
      texto: 'Entrada',
      cor: 'ok',
    });
    expect(descreverItem(movimentacao({ tipo: 'SAIDA' }), ALMOXARIFADO)).toBe(
      'Papel A4 × 5 resma',
    );
  });

  it('a mesma transferência é enviada na origem e recebida no destino', () => {
    expect(rotuloDoTipo(transferencia, ALMOXARIFADO).texto).toBe(
      'Transferência enviada',
    );
    expect(descreverItem(transferencia, ALMOXARIFADO)).toBe(
      'Papel A4 × 5 resma → Lab. Redes',
    );
    expect(rotuloDoTipo(transferencia, LAB).texto).toBe(
      'Transferência recebida',
    );
    expect(descreverItem(transferencia, LAB)).toBe(
      'Papel A4 × 5 resma ← Almoxarifado',
    );
  });

  it('contagem mostra o contado e a diferença com sinal', () => {
    const contagem = (quantidade: number) =>
      movimentacao({
        tipo: 'AJUSTE_CONTAGEM',
        quantidade,
        quantidadeContada: 17,
      });
    expect(descreverItem(contagem(-3), ALMOXARIFADO)).toBe(
      'Papel A4: contado 17 resma (-3)',
    );
    expect(descreverItem(contagem(2), ALMOXARIFADO)).toBe(
      'Papel A4: contado 17 resma (+2)',
    );
    expect(descreverItem(contagem(0), ALMOXARIFADO)).toBe(
      'Papel A4: contado 17 resma (sem diferença)',
    );
  });

  it('estorno indica qual movimentação desfaz', () => {
    const estorno = movimentacao({
      id: 11,
      tipo: 'ESTORNO',
      movimentacaoEstornada: { id: 10, tipo: 'SAIDA' },
    });
    expect(rotuloDoTipo(estorno, ALMOXARIFADO)).toEqual({
      texto: 'Estorno',
      cor: 'erro',
    });
    expect(descreverItem(estorno, ALMOXARIFADO)).toBe(
      'Papel A4 × 5 resma (desfaz saída nº 10)',
    );
  });
});

describe('podeEstornar', () => {
  it('entrada, saída e transferência ainda não estornadas', () => {
    expect(podeEstornar(movimentacao({}), ALMOXARIFADO)).toBe(true);
    expect(podeEstornar(movimentacao({ tipo: 'SAIDA' }), ALMOXARIFADO)).toBe(
      true,
    );
    expect(podeEstornar(transferencia, ALMOXARIFADO)).toBe(true);
    expect(
      podeEstornar(
        movimentacao({ estorno: { id: 11, dataHora: '' } }),
        ALMOXARIFADO,
      ),
    ).toBe(false);
  });

  it('contagem e estorno não se estornam', () => {
    for (const tipo of ['AJUSTE_CONTAGEM', 'ESTORNO'] as const) {
      expect(podeEstornar(movimentacao({ tipo }), ALMOXARIFADO)).toBe(false);
    }
  });

  it('transferência recebida só se estorna pela origem', () => {
    expect(podeEstornar(transferencia, LAB)).toBe(false);
  });
});
