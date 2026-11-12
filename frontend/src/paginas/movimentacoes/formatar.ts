import type { TipoEtiqueta } from '../../componentes/Etiqueta';
import type { Movimentacao, TipoFormulario, TipoMovimentacao } from './api';

// ESCOPO 7: datas dd/mm/aaaa no fuso de Recife.
const DATA_HORA = new Intl.DateTimeFormat('pt-BR', {
  timeZone: 'America/Recife',
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});

export function formatarDataHora(iso: string) {
  return DATA_HORA.format(new Date(iso)).replace(', ', ' ');
}

const NOMES: Record<TipoMovimentacao, string> = {
  ENTRADA: 'Entrada',
  SAIDA: 'Saída',
  AJUSTE_CONTAGEM: 'Contagem',
  TRANSFERENCIA: 'Transferência',
  EMPRESTIMO: 'Empréstimo',
  DEVOLUCAO: 'Devolução',
  BAIXA: 'Baixa',
  ESTORNO: 'Estorno',
};

const CORES: Record<TipoMovimentacao, TipoEtiqueta> = {
  ENTRADA: 'ok',
  SAIDA: 'alerta',
  AJUSTE_CONTAGEM: 'info',
  TRANSFERENCIA: 'info',
  EMPRESTIMO: 'info',
  DEVOLUCAO: 'ok',
  BAIXA: 'alerta',
  ESTORNO: 'erro',
};

// `estoqueId` é o estoque que está sendo visto: a mesma transferência é
// "enviada" na origem e "recebida" no destino.
export function rotuloDoTipo(m: Movimentacao, estoqueId: number) {
  const texto =
    m.tipo === 'TRANSFERENCIA'
      ? m.estoqueId === estoqueId
        ? 'Transferência enviada'
        : 'Transferência recebida'
      : NOMES[m.tipo];
  return { texto, cor: CORES[m.tipo] };
}

export function descreverItem(m: Movimentacao, estoqueId: number) {
  const { descricao, unidade } = m.produto;
  const quantidade = `${descricao} × ${m.quantidade} ${unidade}`;
  switch (m.tipo) {
    case 'AJUSTE_CONTAGEM': {
      const diferenca =
        m.quantidade > 0 ? `+${m.quantidade}` : String(m.quantidade);
      return `${descricao}: contado ${m.quantidadeContada} ${unidade} (${diferenca === '0' ? 'sem diferença' : diferenca})`;
    }
    case 'TRANSFERENCIA':
      return m.estoqueId === estoqueId
        ? `${quantidade} → ${m.estoqueDestino?.nome}`
        : `${quantidade} ← ${m.estoque.nome}`;
    case 'ESTORNO':
      return m.movimentacaoEstornada
        ? `${quantidade} (desfaz ${NOMES[m.movimentacaoEstornada.tipo].toLowerCase()} nº ${m.movimentacaoEstornada.id})`
        : quantidade;
    default:
      return quantidade;
  }
}

// Mesmas regras do backend: entrada, saída e transferência ainda não
// estornadas, e só pelo estoque onde foram registradas. A regra da contagem
// posterior fica com o backend, que explica a recusa.
export function podeEstornar(m: Movimentacao, estoqueId: number) {
  return (
    ['ENTRADA', 'SAIDA', 'TRANSFERENCIA'].includes(m.tipo) &&
    !m.bemId &&
    !m.estorno &&
    m.estoqueId === estoqueId
  );
}

export function previaContagem(contada: number, saldo: number) {
  const diferenca = contada - saldo;
  if (diferenca === 0) return `Bate com o saldo (${saldo}).`;
  const sinal = diferenca > 0 ? `+${diferenca}` : String(diferenca);
  return `Saldo ${saldo} → contado ${contada}: diferença de ${sinal}.`;
}

// Valores digitados no formulário (todos texto, como vêm dos inputs).
export interface CamposFormulario {
  produtoId: string;
  quantidade: string;
  dataHora: string; // input datetime-local: aaaa-mm-ddThh:mm, hora de Recife
  observacao: string;
  notaFiscal: string;
  fornecedor: string;
  estoqueDestinoId: string;
}

// Corpo de cada rota: só os campos que ela aceita (o backend recusa extras)
// e sem os opcionais vazios.
export function montarCorpo(tipo: TipoFormulario, c: CamposFormulario) {
  const opcionais = (campos: Record<string, string>) =>
    Object.fromEntries(
      Object.entries(campos)
        .map(([chave, valor]) => [chave, valor.trim()])
        .filter(([, valor]) => valor !== ''),
    ) as Record<string, string>;
  const base = { produtoId: Number(c.produtoId) };
  // Pernambuco não tem horário de verão: Recife é sempre UTC-3.
  const dataHora = c.dataHora ? `${c.dataHora}:00-03:00` : '';

  switch (tipo) {
    case 'contagens':
      return {
        ...base,
        quantidadeContada: Number(c.quantidade),
        ...opcionais({ observacao: c.observacao }),
      };
    case 'entradas':
      return {
        ...base,
        quantidade: Number(c.quantidade),
        ...opcionais({
          dataHora,
          observacao: c.observacao,
          notaFiscal: c.notaFiscal,
          fornecedor: c.fornecedor,
        }),
      };
    case 'saidas':
      return {
        ...base,
        quantidade: Number(c.quantidade),
        ...opcionais({ dataHora, observacao: c.observacao }),
      };
    case 'transferencias':
      return {
        ...base,
        quantidade: Number(c.quantidade),
        estoqueDestinoId: Number(c.estoqueDestinoId),
        ...opcionais({ dataHora, observacao: c.observacao }),
      };
  }
}
