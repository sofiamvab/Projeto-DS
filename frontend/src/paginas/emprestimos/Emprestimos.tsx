// frontend/src/paginas/emprestimos/Emprestimos.tsx
import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom'; 
import { apiEmprestimos } from './api';

export function Emprestimos() { 
  const [emprestimos, setEmprestimos] = useState<any[]>([]);
  const [carregando, setCarregando] = useState(true);
  
  const navigate = useNavigate(); 

  const carregarEmprestimos = async () => {
    try {
      const dados = await apiEmprestimos.listar();
      setEmprestimos(dados);
    } catch (erro) {
      console.error('Erro ao listar empréstimos:', erro);
    } finally {
      setCarregando(false);
    }
  };

  useEffect(() => {
    carregarEmprestimos();
  }, []);

  const handleDevolucao = async (id: number) => {
    if (window.confirm('Confirma a devolução total deste empréstimo?')) {
      try {
        await apiEmprestimos.devolver({ emprestimoId: id });
        alert('Devolução registada com sucesso!');
        carregarEmprestimos();
      } catch (erro) {
        alert('Erro ao registar devolução.');
      }
    }
  };

  if (carregando) return <div className="p-6">A carregar empréstimos...</div>;

  return (
    <div className="p-6">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-bold text-gray-800">Empréstimos</h1>
        
        {}
        <button 
          onClick={() => navigate('/emprestimos/novo')} 
          className="bg-blue-600 text-white px-4 py-2 rounded shadow hover:bg-blue-700"
        >
          Novo Empréstimo
        </button>
      </div>

      <div className="bg-white rounded-lg shadow overflow-hidden">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-gray-100 text-gray-700 uppercase text-sm">
              <th className="p-4 border-b">Termo</th>
              <th className="p-4 border-b">Tomador</th>
              <th className="p-4 border-b">Data Criação</th>
              <th className="p-4 border-b">Devolução Prev.</th>
              <th className="p-4 border-b">Status</th>
              <th className="p-4 border-b">Ações</th>
            </tr>
          </thead>
          <tbody>
            {emprestimos.map((emp) => (
              <tr key={emp.id} className="hover:bg-gray-50 border-b last:border-0">
                <td className="p-4 font-semibold">{emp.numeroTermo}</td>
                <td className="p-4">{emp.tomador?.nome || `ID: ${emp.tomadorId}`}</td>
                <td className="p-4">{new Date(emp.dataCriacao).toLocaleDateString()}</td>
                <td className="p-4">{new Date(emp.dataPrevistaDevolucao).toLocaleDateString()}</td>
                <td className="p-4">
                  <span className={`px-2 py-1 rounded text-xs font-bold ${
                    emp.status === 'ATIVO' ? 'bg-green-100 text-green-700' : 'bg-gray-200 text-gray-700'
                  }`}>
                    {emp.status}
                  </span>
                  {emp.atrasado && (
                    <span className="ml-2 px-2 py-1 bg-red-100 text-red-700 rounded text-xs font-bold">
                      Atrasado
                    </span>
                  )}
                </td>
                <td className="p-4 flex gap-2">
                  {emp.status === 'ATIVO' && (
                    <button 
                      onClick={() => handleDevolucao(emp.id)}
                      className="bg-green-500 text-white px-3 py-1 rounded hover:bg-green-600 text-sm"
                    >
                      Devolver
                    </button>
                  )}
                  <a 
                    href={`http://localhost:3000/api/termos/${emp.id}/pdf`} 
                    target="_blank" 
                    rel="noreferrer"
                    className="bg-gray-200 text-gray-800 px-3 py-1 rounded hover:bg-gray-300 text-sm"
                  >
                    Gerar PDF
                  </a>
                </td>
              </tr>
            ))}
            {emprestimos.length === 0 && (
              <tr>
                <td colSpan={6} className="p-4 text-center text-gray-500">
                  Nenhum empréstimo encontrado.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}