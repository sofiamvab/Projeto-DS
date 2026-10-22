// frontend/src/paginas/emprestimos/api.ts
import axios from 'axios';

const api = axios.create({ baseURL: 'http://localhost:3000/api' }); 

export const apiEmprestimos = {
  listar: async () => {
    const resposta = await api.get('/emprestimos');
    return resposta.data;
  },
  criar: async (dados: { tomadorId: number; dataPrevistaDevolucao: string; itens: { bemId: number }[] }) => {
    const resposta = await api.post('/emprestimos', dados);
    return resposta.data;
  },
  devolver: async (dados: { emprestimoId: number; observacao?: string }) => {
    const resposta = await api.post('/emprestimos/devolucao', dados);
    return resposta.data;
  },
};