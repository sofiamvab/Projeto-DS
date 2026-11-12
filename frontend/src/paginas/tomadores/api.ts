import { api } from '../../api/cliente';
export type { Tomador } from '../gestao/api';
import type { Tomador } from '../gestao/api';
export type TipoVinculo = Tomador['tipoVinculo'];
export interface NovoTomador {
  nome: string;
  tipoVinculo: TipoVinculo;
  cpf?: string;
  siape?: string;
  curso?: string;
  lotacao?: string;
  cargo?: string;
  telefone?: string;
  email?: string;
}
export const buscarTomadores = () => api<Tomador[]>('/tomadores');
export const criarTomador = (dados: NovoTomador) =>
  api<Tomador>('/tomadores', { method: 'POST', body: JSON.stringify(dados) });
export const excluirTomador = (id: number) =>
  api('/tomadores/' + id, { method: 'DELETE' });
