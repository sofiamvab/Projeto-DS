import React, { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { baixarPdfTermo, enviarTermoAssinado } from './api';
import { MensagemErro } from '../../componentes/MensagemErro';

export default function Termos() {
  const [emprestimoId, setEmprestimoId] = useState<string>('');
  const [ficheiro, setFicheiro] = useState<File | null>(null);

  const mutationPdf = useMutation({
    mutationFn: () => baixarPdfTermo(Number(emprestimoId)),
  });

  const mutationUpload = useMutation({
    mutationFn: () => enviarTermoAssinado(Number(emprestimoId), ficheiro!),
    onSuccess: () => {
      alert('Termo assinado enviado com sucesso!');
      setFicheiro(null);
    },
  });

  const handleUpload = (e: React.FormEvent) => {
    e.preventDefault();
    if (!emprestimoId || !ficheiro) return;
    mutationUpload.mutate();
  };

  return (
    <div className="p-6">
      <h1 className="text-2xl font-bold mb-4">
        Gestão de Termos de Responsabilidade
      </h1>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white p-6 shadow rounded">
          <h2 className="text-xl font-semibold mb-4">Gerar PDF do Termo</h2>
          <p className="text-gray-600 mb-4">
            Introduza o ID do Empréstimo para gerar o documento pronto a
            assinar.
          </p>
          <div className="flex gap-2">
            <input
              type="number"
              placeholder="ID do Empréstimo"
              className="border p-2 rounded flex-1"
              value={emprestimoId}
              onChange={(e) => setEmprestimoId(e.target.value)}
            />
            <button
              type="button"
              onClick={() => mutationPdf.mutate()}
              disabled={!emprestimoId || mutationPdf.isPending}
              className="bg-blue-600 text-white px-4 py-2 rounded disabled:bg-gray-400"
            >
              Transferir PDF
            </button>
          </div>
          <MensagemErro erro={mutationPdf.error} />
        </div>

        <div className="bg-white p-6 shadow rounded">
          <h2 className="text-xl font-semibold mb-4">Anexar Termo Assinado</h2>
          <form onSubmit={handleUpload} className="flex flex-col gap-4">
            <input
              type="number"
              placeholder="ID do Empréstimo"
              className="border p-2 rounded"
              value={emprestimoId}
              onChange={(e) => setEmprestimoId(e.target.value)}
              required
            />
            <input
              type="file"
              accept="application/pdf, image/*"
              className="border p-2 rounded"
              onChange={(e) =>
                setFicheiro(e.target.files ? e.target.files[0] : null)
              }
              required
            />
            <button
              type="submit"
              disabled={mutationUpload.isPending || !ficheiro}
              className="bg-green-600 text-white px-4 py-2 rounded disabled:bg-gray-400"
            >
              {mutationUpload.isPending
                ? 'A Enviar...'
                : 'Submeter Termo Assinado'}
            </button>
            <MensagemErro erro={mutationUpload.error} />
          </form>
        </div>
      </div>
    </div>
  );
}
