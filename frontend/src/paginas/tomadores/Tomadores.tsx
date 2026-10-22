import { useState, type FormEvent } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  buscarTomadores,
  criarTomador,
  excluirTomador,
  type NovoTomador,
  type TipoVinculo,
} from './api';
import { MensagemErro } from '../../componentes/MensagemErro';

export function Tomadores() {
  const queryClient = useQueryClient();
<<<<<<< HEAD
  const [novoTomador, setNovoTomador] = useState({
=======
  const [novoTomador, setNovoTomador] = useState<NovoTomador>({
>>>>>>> 6929812196c95e04e47937716a87f0c46f8e8660
    nome: '',
    tipoVinculo: 'SERVIDOR',
    cpf: '',
    siape: '',
    telefone: '',
  });

  const {
    data: tomadores,
    isLoading,
    error,
  } = useQuery({
    queryKey: ['tomadores'],
    queryFn: buscarTomadores,
  });

  const mutationCriar = useMutation({
    mutationFn: criarTomador,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['tomadores'] }),
  });

  const mutationExcluir = useMutation({
    mutationFn: excluirTomador,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['tomadores'] }),
  });

  const handleSalvar = (e: FormEvent) => {
    e.preventDefault();
    mutationCriar.mutate(novoTomador);
  };

  if (isLoading) return <p>Carregando tomadores...</p>;
  if (error) return <MensagemErro erro={error} />;

  return (
    <div className="p-6">
      <h1 className="text-2xl font-bold mb-4">Tomadores</h1>

      {/* Formulário Simples */}
      <form
        onSubmit={handleSalvar}
        className="bg-white p-4 shadow rounded mb-6 flex gap-4 flex-wrap"
      >
        <input
          className="border p-2 rounded"
          placeholder="Nome"
          value={novoTomador.nome}
          onChange={(e) =>
            setNovoTomador({ ...novoTomador, nome: e.target.value })
          }
          required
        />
        <select
          className="border p-2 rounded"
          value={novoTomador.tipoVinculo}
          onChange={(e) =>
<<<<<<< HEAD
            setNovoTomador({ ...novoTomador, tipoVinculo: e.target.value })
=======
            setNovoTomador({
              ...novoTomador,
              tipoVinculo: e.target.value as TipoVinculo,
            })
>>>>>>> 6929812196c95e04e47937716a87f0c46f8e8660
          }
        >
          <option value="SERVIDOR">Servidor</option>
          <option value="ALUNO">Aluno</option>
          <option value="CELETISTA_TERCEIRIZADO">Celetista/Terceirizado</option>
        </select>
        {novoTomador.tipoVinculo === 'ALUNO' ? (
          <input
            className="border p-2 rounded"
            placeholder="CPF"
            value={novoTomador.cpf}
            onChange={(e) =>
              setNovoTomador({ ...novoTomador, cpf: e.target.value })
            }
            required
          />
        ) : (
          <input
            className="border p-2 rounded"
            placeholder="SIAPE"
            value={novoTomador.siape}
            onChange={(e) =>
              setNovoTomador({ ...novoTomador, siape: e.target.value })
            }
            required
          />
        )}
        <input
          className="border p-2 rounded"
          placeholder="Telefone"
          value={novoTomador.telefone}
          onChange={(e) =>
            setNovoTomador({ ...novoTomador, telefone: e.target.value })
          }
        />
        <button
          type="submit"
          className="bg-blue-600 text-white px-4 py-2 rounded"
        >
          Adicionar
        </button>
      </form>

      {/* Listagem */}
      <div className="bg-white p-4 shadow rounded">
        <table className="min-w-full">
          <thead>
            <tr className="border-b">
              <th className="text-left py-2">Nome</th>
              <th className="text-left py-2">Vínculo</th>
              <th className="text-left py-2">Documento</th>
              <th className="text-left py-2">Telefone (LGPD)</th>
              <th className="text-left py-2">Ações</th>
            </tr>
          </thead>
          <tbody>
            {tomadores?.map((t) => (
              <tr key={t.id} className="border-b">
                <td className="py-2">{t.nome}</td>
                <td className="py-2">{t.tipoVinculo}</td>
                <td className="py-2">
                  {t.tipoVinculo === 'ALUNO' ? t.cpf : t.siape}
                </td>
                <td className="py-2">{t.telefone}</td>
                <td className="py-2">
                  <button
                    onClick={() => mutationExcluir.mutate(t.id)}
                    className="text-red-500"
                  >
                    Excluir
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
