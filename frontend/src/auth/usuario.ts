import { useQuery } from '@tanstack/react-query';
import { api } from '../api/cliente';

// Resposta de GET /api/auth/eu
export interface UsuarioLogado {
  id: number;
  nome: string;
  username: string;
  email: string | null;
  papeis: string[];
  gerenciaEstoques: boolean;
  consultaEstoques: boolean;
}

export function useUsuario() {
  return useQuery({
    queryKey: ['usuario-logado'],
    queryFn: () => api<UsuarioLogado>('/auth/eu'),
    staleTime: 5 * 60 * 1000,
  });
}
