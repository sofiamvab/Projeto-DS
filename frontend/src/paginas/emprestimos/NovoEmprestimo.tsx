import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiEmprestimos } from './api';

export function NovoEmprestimo() {
  const navigate = useNavigate();
  const [tomadorId, setTomadorId] = useState('');
  const [dataPrevista, setDataPrevista] = useState('');
  const [bemId, setBemId] = useState(''); // Simplificado para 1 item
  const [salvando, setSalvando] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSalvando(true);
    
    try {
      await apiEmprestimos.criar({
        tomadorId: Number(tomadorId),
        dataPrevistaDevolucao: new Date(dataPrevista).toISOString(),
        itens: [{ bemId: Number(bemId) }],
      });
      alert('Empréstimo criado com sucesso!');
      navigate('/emprestimos');
    } catch (erro) {
      console.error(erro);
      alert('Erro ao criar empréstimo. Verifique se o Bem está disponível.');
    } finally {
      setSalvando(false);
    }
  };

  return (
    <div className="p-6 max-w-2xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-gray-800">Novo Empréstimo</h1>
        <button onClick={() => navigate('/emprestimos')} className="text-blue-600 hover:underline">
          Voltar
        </button>
      </div>

      <form onSubmit={handleSubmit} className="bg-white p-6 rounded-lg shadow space-y-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">ID do Tomador</label>
          <input 
            type="number" 
            required 
            value={tomadorId} 
            onChange={(e) => setTomadorId(e.target.value)}
            className="w-full border border-gray-300 rounded p-2"
            placeholder="Ex: 1"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">ID do Bem (Património)</label>
          <input 
            type="number" 
            required 
            value={bemId} 
            onChange={(e) => setBemId(e.target.value)}
            className="w-full border border-gray-300 rounded p-2"
            placeholder="Ex: 5"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Data Prevista de Devolução</label>
          <input 
            type="date" 
            required 
            value={dataPrevista} 
            onChange={(e) => setDataPrevista(e.target.value)}
            className="w-full border border-gray-300 rounded p-2"
          />
        </div>

        <button 
          type="submit" 
          disabled={salvando}
          className="w-full bg-blue-600 text-white py-2 rounded hover:bg-blue-700 disabled:opacity-50"
        >
          {salvando ? 'A guardar...' : 'Registar Empréstimo'}
        </button>
      </form>
    </div>
  );
}