import type { TipoEtiqueta } from '../../componentes/Etiqueta';
import type { Movimentacao, TipoMovimentacao } from './api';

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
    !m.estorno &&
    m.estoqueId === estoqueId
  );
}
