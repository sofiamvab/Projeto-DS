import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../api/cliente';

export type Nivel = 'GERENCIAR' | 'CONSULTAR';

export interface Usuario {
  id: number;
  nome: string;
  username: string;
  email: string | null;
  ativo: boolean;
  grupos: { grupo: { id: number; nome: string } }[];
}

export interface EstoqueResumo {
  id: number;
  nome: string;
}

export interface Permissao {
  estoqueId: number;
  nivel: Nivel;
  estoque: EstoqueResumo;
}

export interface GrupoResumo {
  id: number;
  nome: string;
  descricao: string | null;
  _count: { membros: number };
  permissoes: Permissao[];
}

export interface GrupoDetalhe {
  id: number;
  nome: string;
  descricao: string | null;
  membros: {
    usuario: { id: number; nome: string; username: string };
  }[];
  permissoes: Permissao[];
}

// Rotas em backend/src/modules/usuarios e backend/src/modules/grupos (só admin).
export const useUsuarios = () =>
  useQuery({
    queryKey: ['usuarios'],
    queryFn: () => api<Usuario[]>('/usuarios'),
  });

export const useGrupos = () =>
  useQuery({
    queryKey: ['grupos'],
    queryFn: () => api<GrupoResumo[]>('/grupos'),
  });

export const useGrupo = (id: number | null) =>
  useQuery({
    queryKey: ['grupos', id],
    queryFn: () => api<GrupoDetalhe>(`/grupos/${id}`),
    enabled: id !== null,
  });

// Vem do CRUD de estoques (Frente 2). Enquanto a rota não existir na main,
// a tela mostra um aviso no lugar da lista.
export const useEstoques = () =>
  useQuery({
    queryKey: ['estoques'],
    queryFn: () => api<EstoqueResumo[]>('/estoques'),
    retry: false,
  });

// Depois de qualquer alteração, recarrega usuários e grupos.
function useAlteracao<A, R>(executar: (args: A) => Promise<R>) {
  const cliente = useQueryClient();
  return useMutation({
    mutationFn: executar,
    onSuccess: async () => {
      await cliente.invalidateQueries({ queryKey: ['usuarios'] });
      await cliente.invalidateQueries({ queryKey: ['grupos'] });
    },
  });
}

const json = (corpo: object) => ({ body: JSON.stringify(corpo) });

export const useDefinirAtivo = () =>
  useAlteracao(({ id, ativo }: { id: number; ativo: boolean }) =>
    api(`/usuarios/${id}`, { method: 'PATCH', ...json({ ativo }) }),
  );

export const useCriarGrupo = () =>
  useAlteracao((dados: { nome: string; descricao?: string }) =>
    api<GrupoResumo>('/grupos', { method: 'POST', ...json(dados) }),
  );

export const useRemoverGrupo = () =>
  useAlteracao((id: number) => api(`/grupos/${id}`, { method: 'DELETE' }));

export const useAdicionarMembro = () =>
  useAlteracao(
    ({ grupoId, usuarioId }: { grupoId: number; usuarioId: number }) =>
      api(`/grupos/${grupoId}/membros/${usuarioId}`, { method: 'PUT' }),
  );

export const useRemoverMembro = () =>
  useAlteracao(
    ({ grupoId, usuarioId }: { grupoId: number; usuarioId: number }) =>
      api(`/grupos/${grupoId}/membros/${usuarioId}`, { method: 'DELETE' }),
  );

export const useDefinirPermissao = () =>
  useAlteracao(
    ({
      grupoId,
      estoqueId,
      nivel,
    }: {
      grupoId: number;
      estoqueId: number;
      nivel: Nivel;
    }) =>
      api(`/grupos/${grupoId}/permissoes/${estoqueId}`, {
        method: 'PUT',
        ...json({ nivel }),
      }),
  );

export const useRemoverPermissao = () =>
  useAlteracao(
    ({ grupoId, estoqueId }: { grupoId: number; estoqueId: number }) =>
      api(`/grupos/${grupoId}/permissoes/${estoqueId}`, { method: 'DELETE' }),
  );
