import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../api/cliente';
export interface Estoque {
  id: number;
  nome: string;
  descricao: string | null;
  localizacao: string | null;
  ativo: boolean;
  podeGerenciar: boolean;
}
export interface Categoria {
  id: number;
  nome: string;
}
export interface Produto {
  id: number;
  codigo: string | null;
  descricao: string;
  unidade: string;
  categoriaId: number;
  categoria: Categoria;
  tipoControle: 'CONSUMO' | 'PATRIMONIAL';
  marca: string | null;
  modelo: string | null;
  ativo: boolean;
}
export interface Bem {
  id: number;
  produtoId: number;
  estoqueId: number;
  produto: Produto;
  estoque: Estoque;
  tombamento: string | null;
  numeroSerie: string | null;
  situacao: string;
  setorProprietario: string;
  localizacao: string | null;
  observacoes: string | null;
  responsavelDireto: string | null;
  codigoUnidadeSipac: string | null;
  unidadeAdministrativa: string | null;
}
export interface Tomador {
  id: number;
  nome: string;
  tipoVinculo: 'ALUNO' | 'SERVIDOR' | 'CELETISTA_TERCEIRIZADO';
  cpf: string | null;
  siape: string | null;
  curso: string | null;
  lotacao: string | null;
  cargo: string | null;
  telefone: string | null;
  email: string | null;
}
export interface ItemEmprestimo {
  id: number;
  bemId: number;
  bem: Bem;
  dataDevolucao: string | null;
  estadoDevolucao: string | null;
}
export interface Emprestimo {
  id: number;
  numeroTermo: string;
  tomador: Tomador;
  estoque: Estoque;
  estoqueId: number;
  dataRetirada: string;
  prazoDevolucao: string | null;
  status: string;
  statusTermo: string;
  atrasado: boolean;
  podeGerenciar: boolean;
  itens: ItemEmprestimo[];
}
export interface Saldo {
  produto: Produto;
  saldo: number;
  quantidadeMinima: number | null;
  estoqueBaixo: boolean;
  porSituacao?: Record<string, number>;
}
export interface Alerta {
  estoque: Estoque;
  produto: Produto;
  saldo: number;
  quantidadeMinima: number;
  falta: number;
}
export interface DashboardDados {
  totalProdutos: number;
  totalBens: number;
  movimentosHoje: number;
  emprestimosAbertos: number;
  alertas: Alerta[];
  saldos: { estoque: Estoque; saldos: Saldo[] }[];
  atrasados: Emprestimo[];
  ultimosEmprestimos: Emprestimo[];
  termosPendentes: Emprestimo[];
  estoques: (Estoque & { bens: number; emprestados: number })[];
}
export interface Configuracao {
  prazoPadraoDias: number;
  unidadeAcautelamento: string;
  alertasAtivos: boolean;
}
export function useDados<T>(chave: string, caminho: string, enabled = true) {
  return useQuery({
    queryKey: [chave, caminho],
    queryFn: () => api<T>(caminho),
    enabled,
  });
}
export function useSalvar<T = Record<string, unknown>>(
  caminho: string,
  method = 'POST',
) {
  const cliente = useQueryClient();
  return useMutation({
    mutationFn: (dados: T) =>
      api(caminho, { method, body: JSON.stringify(dados) }),
    onSuccess: () => cliente.invalidateQueries(),
  });
}
export const dataBR = (s: string | null) =>
  s
    ? new Intl.DateTimeFormat('pt-BR', { timeZone: 'UTC' }).format(new Date(s))
    : 'Indefinido';
export const rotulo = (s: string) =>
  ({
    DISPONIVEL: 'Disponível',
    EM_USO: 'Em uso',
    EMPRESTADO: 'Emprestado',
    EM_TRANSITO: 'Em trânsito',
    DOADO: 'Doado',
    AGUARDANDO_BAIXA: 'Aguardando baixa',
    BAIXADO: 'Baixado',
    ABERTO: 'Em aberto',
    DEVOLVIDO_PARCIAL: 'Devolução parcial',
    DEVOLVIDO: 'Devolvido',
    CONSUMO: 'Consumo',
    PATRIMONIAL: 'Patrimonial',
    ALUNO: 'Aluno',
    SERVIDOR: 'Servidor',
    CELETISTA_TERCEIRIZADO: 'Celetista / Terceirizado',
  })[s] ?? s;
