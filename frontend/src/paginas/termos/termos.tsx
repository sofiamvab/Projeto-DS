import { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router';
import { Cabecalho } from '../../componentes/Cabecalho';
import { PreviaPdf } from '../../componentes/PreviaPdf';
import { MensagemErro } from '../../componentes/MensagemErro';
import { Tabela } from '../../componentes/Tabela';
import { Etiqueta } from '../../componentes/Etiqueta';
import { api } from '../../api/cliente';
import { obterToken } from '../../auth/keycloak';
import { useDados, dataBR, type Emprestimo } from '../gestao/api';
async function abrirDocumento(
  id: number,
  assinado = false,
  visualizar = false,
) {
  const token = await obterToken();
  const r = await fetch(
    '/api/termos/' + id + (assinado ? '/assinado' : '/pdf'),
    { headers: token ? { Authorization: 'Bearer ' + token } : {} },
  );
  if (!r.ok) {
    const b = await r.json().catch(() => ({}));
    throw new Error(b.message ?? 'Não foi possível baixar o documento.');
  }
  const url = URL.createObjectURL(await r.blob());
  if (visualizar) return url;
  const link = document.createElement('a');
  link.href = url;
  link.download =
    'termo-' +
    id +
    (assinado ? '-assinado' : '') +
    (r.headers.get('Content-Type')?.includes('png')
      ? '.png'
      : r.headers.get('Content-Type')?.includes('jpeg')
        ? '.jpg'
        : '.pdf');
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
export default function Termos() {
  const lista = useDados<Emprestimo[]>('emprestimos', '/emprestimos');
  const [pendentes, setPendentes] = useState(false);
  const [anexar, setAnexar] = useState<Emprestimo | null>(null);
  const [arquivo, setArquivo] = useState<File | null>(null);
  const [previa, setPrevia] = useState<string | null>(null);
  useEffect(
    () => () => {
      if (previa) URL.revokeObjectURL(previa);
    },
    [previa],
  );
  const visualizar = useMutation({
    mutationFn: (id: number) => abrirDocumento(id, false, true),
    onSuccess: (url) => setPrevia(url ?? null),
  });
  const qc = useQueryClient();
  const baixar = useMutation({
    mutationFn: ({ id, assinado }: { id: number; assinado?: boolean }) =>
      abrirDocumento(id, assinado),
  });
  const upload = useMutation({
    mutationFn: async () => {
      if (!arquivo || !anexar) throw new Error('Selecione o arquivo.');
      if (arquivo.size > 10 * 1024 * 1024)
        throw new Error('O limite é de 10 MB.');
      const form = new FormData();
      form.append('ficheiro', arquivo);
      return api('/termos/' + anexar.id + '/upload', {
        method: 'POST',
        body: form,
      });
    },
    onSuccess: async () => {
      setAnexar(null);
      setArquivo(null);
      await qc.invalidateQueries();
    },
  });
  return (
    <>
      <Cabecalho
        titulo="Termos de responsabilidade"
        descricao="Documentos de guarda e uso vinculados aos empréstimos"
        acoes={
          <Link className="botao secundario" to="/emprestimos">
            Ver empréstimos
          </Link>
        }
      />
      <div className="abas">
        <button
          className={!pendentes ? 'ativa' : ''}
          onClick={() => setPendentes(false)}
        >
          Todos os termos
        </button>
        <button
          className={pendentes ? 'ativa' : ''}
          onClick={() => setPendentes(true)}
        >
          Aguardando assinatura
        </button>
      </div>
      <MensagemErro erro={lista.error || baixar.error || visualizar.error} />
      <div className="card">
        <Tabela
          linhas={(lista.data ?? []).filter(
            (e) => !pendentes || e.statusTermo !== 'ASSINADO',
          )}
          chave={(e) => e.id}
          vazio={lista.isPending ? 'Carregando…' : 'Nenhum termo neste filtro.'}
          colunas={[
            { titulo: 'Número', celula: (e) => <b>{e.numeroTermo}</b> },
            {
              titulo: 'Tomador',
              celula: (e) => (
                <>
                  {e.tomador.nome}
                  <span className="suave">
                    {e.itens.length} bem(ns) · {e.estoque.nome}
                  </span>
                </>
              ),
            },
            { titulo: 'Retirada', celula: (e) => dataBR(e.dataRetirada) },
            {
              titulo: 'Assinatura',
              celula: (e) => (
                <Etiqueta tipo={e.statusTermo === 'ASSINADO' ? 'ok' : 'alerta'}>
                  {e.statusTermo === 'ASSINADO' ? 'Assinado' : 'Pendente'}
                </Etiqueta>
              ),
            },
            {
              titulo: 'Documentos',
              celula: (e) =>
                e.podeGerenciar ? (
                  <div className="linha-formulario">
                    <button
                      className="botao secundario pequeno"
                      disabled={visualizar.isPending}
                      onClick={() => visualizar.mutate(e.id)}
                    >
                      Pré-visualizar
                    </button>
                    <button
                      className="botao secundario pequeno"
                      disabled={baixar.isPending}
                      onClick={() => baixar.mutate({ id: e.id })}
                    >
                      Baixar PDF
                    </button>
                    {e.statusTermo === 'ASSINADO' && (
                      <button
                        className="botao secundario pequeno"
                        onClick={() =>
                          baixar.mutate({ id: e.id, assinado: true })
                        }
                      >
                        Ver assinado
                      </button>
                    )}
                    <button
                      className="botao pequeno"
                      onClick={() => {
                        setAnexar(e);
                        setArquivo(null);
                        upload.reset();
                      }}
                    >
                      Anexar assinado
                    </button>
                  </div>
                ) : (
                  <span className="suave">Documentos restritos ao gestor</span>
                ),
            },
          ]}
        />
      </div>
      {previa && (
        <div className="modal-fundo">
          <section
            className="modal-documento"
            role="dialog"
            aria-modal="true"
            aria-label="Pré-visualização do termo"
          >
            <div className="titulo-com-acao">
              <h2>Termo de responsabilidade</h2>
              <button
                className="botao secundario pequeno"
                onClick={() => setPrevia(null)}
              >
                Fechar prévia
              </button>
            </div>
            <PreviaPdf key={previa} url={previa} />
          </section>
        </div>
      )}
      {anexar && (
        <form
          className="card formulario"
          onSubmit={(e) => {
            e.preventDefault();
            upload.mutate();
          }}
        >
          <div className="titulo-com-acao">
            <h2>Anexar termo {anexar.numeroTermo}</h2>
            <button
              type="button"
              className="botao secundario pequeno"
              onClick={() => setAnexar(null)}
            >
              Cancelar
            </button>
          </div>
          <p>Envie o documento assinado em PDF, JPEG ou PNG, com até 10 MB.</p>
          <input
            aria-label="Termo assinado"
            type="file"
            required
            accept="application/pdf,image/jpeg,image/png"
            onChange={(e) => setArquivo(e.target.files?.[0] ?? null)}
          />
          <MensagemErro erro={upload.error} />
          <button className="botao" disabled={upload.isPending || !arquivo}>
            {upload.isPending ? 'Enviando…' : 'Salvar termo assinado'}
          </button>
        </form>
      )}
    </>
  );
}
