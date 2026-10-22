import { api } from '../../api/cliente';

export type TipoVinculo = 'ALUNO' | 'SERVIDOR' | 'CELETISTA_TERCEIRIZADO';

// CPF e telefone já chegam mascarados pelo backend (LGPD).
export interface Tomador {
  id: number;
  nome: string;
  tipoVinculo: TipoVinculo;
  cpf: string | null;
  siape: string | null;
  telefone: string | null;
}

export interface NovoTomador {
  nome: string;
  tipoVinculo: TipoVinculo;
  cpf: string;
  siape: string;
  telefone: string;
}

export const buscarTomadores = () => api<Tomador[]>('/tomadores');

export const criarTomador = (tomador: NovoTomador) =>
  api<Tomador>('/tomadores', {
    method: 'POST',
    body: JSON.stringify(tomador),
  });

export const excluirTomador = async (id: number) => {
  await api(`/tomadores/${id}`, { method: 'DELETE' });
};
