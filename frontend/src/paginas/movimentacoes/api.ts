import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../api/cliente';

export type TipoMovimentacao =
  | 'ENTRADA'
  | 'SAIDA'
  | 'AJUSTE_CONTAGEM'
  | 'TRANSFERENCIA'
  | 'EMPRESTIMO'
  | 'DEVOLUCAO'
  | 'BAIXA'
  | 'ESTORNO';

export interface EstoqueResumo {
  id: number;
  nome: string;
}

// Item de GET /api/estoques/:estoqueId/movimentacoes
export interface Movimentacao {
  id: number;
  tipo: TipoMovimentacao;
  estoqueId: number;
  estoqueDestinoId: number | null;
  quantidade: number;
  quantidadeContada: number | null;
  dataHora: string;
  observacao: string | null;
  notaFiscal: string | null;
  fornecedor: string | null;
  produto: {
    id: number;
    codigo: string | null;
    descricao: string;
    unidade: string;
  };
  estoque: EstoqueResumo;
  estoqueDestino: EstoqueResumo | null;
  usuario: { id: number; nome: string };
  estorno: { id: number; dataHora: string } | null;
  movimentacaoEstornada: { id: number; tipo: TipoMovimentacao } | null;
}

export interface PaginaMovimentacoes {
  itens: Movimentacao[];
  total: number;
  pagina: number;
  limite: number;
}

export interface FiltrosMovimentacoes {
  tipo?: TipoMovimentacao;
  de?: string;
  ate?: string;
  pagina: number;
  limite: number;
}

// Estoques que o usuário pode ver (CRUD da Frente 2).
export const useEstoques = () =>
  useQuery({
    queryKey: ['estoques'],
    queryFn: () => api<EstoqueResumo[]>('/estoques'),
  });

// Rotas em backend/src/modules/movimentacoes.
export const useMovimentacoes = (
  estoqueId: number | undefined,
  filtros: FiltrosMovimentacoes,
) =>
  useQuery({
    queryKey: ['movimentacoes', estoqueId, filtros],
    queryFn: () => {
      const consulta = new URLSearchParams();
      for (const [chave, valor] of Object.entries(filtros)) {
        if (valor !== undefined && valor !== '') {
          consulta.set(chave, String(valor));
        }
      }
      return api<PaginaMovimentacoes>(
        `/estoques/${estoqueId}/movimentacoes?${consulta}`,
      );
    },
    enabled: estoqueId !== undefined,
    // Mantém a página anterior na tela enquanto a próxima carrega.
    placeholderData: (anterior) => anterior,
  });

export const useEstornar = () => {
  const cliente = useQueryClient();
  return useMutation({
    mutationFn: ({
      estoqueId,
      movimentacaoId,
      motivo,
    }: {
      estoqueId: number;
      movimentacaoId: number;
      motivo: string;
    }) =>
      api(`/estoques/${estoqueId}/movimentacoes/${movimentacaoId}/estorno`, {
        method: 'POST',
        body: JSON.stringify({ motivo }),
      }),
    // O estorno muda o histórico e os saldos (inclusive do destino).
    onSuccess: async () => {
      await cliente.invalidateQueries({ queryKey: ['movimentacoes'] });
      await cliente.invalidateQueries({ queryKey: ['saldos'] });
    },
  });
};
