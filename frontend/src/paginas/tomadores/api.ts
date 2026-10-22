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
<<<<<<< HEAD
  await api.delete(`/api/tomadores/${id}`);
=======
  await api(`/tomadores/${id}`, { method: 'DELETE' });
>>>>>>> 6929812196c95e04e47937716a87f0c46f8e8660
};
