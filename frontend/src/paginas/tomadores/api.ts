import { api } from '../../api/cliente';

export const buscarTomadores = async () => {
  const { data } = await api.get('/api/tomadores');
  return data;
};

export const criarTomador = async (tomador: any) => {
  const { data } = await api.post('/api/tomadores', tomador);
  return data;
};

export const excluirTomador = async (id: number) => {
  await api.delete(`/api/tomadores/${id}`);
};
