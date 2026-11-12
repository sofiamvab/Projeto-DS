import { useState } from 'react';
import type { UsuarioLogado } from '../../auth/usuario';
import { Cabecalho } from '../../componentes/Cabecalho';
import { FormularioCadastro } from '../../componentes/FormularioCadastro';
import { Etiqueta } from '../../componentes/Etiqueta';
import { MensagemErro } from '../../componentes/MensagemErro';
import { useDados, useSalvar, type Estoque } from './api';
export function Estoques({ usuario }: { usuario: UsuarioLogado }) {
  const consulta = useDados<Estoque[]>('estoques', '/estoques');
  const [editor, setEditor] = useState<Estoque | 'novo' | null>(null);
  const id = editor && editor !== 'novo' ? editor.id : null;
  const salvar = useSalvar(
    '/estoques' + (id ? '/' + id : ''),
    id ? 'PATCH' : 'POST',
  );
  const admin = usuario.papeis.includes('admin');
  const [mensagem, setMensagem] = useState('');
  return (
    <>
      <Cabecalho
        titulo="Estoques"
        descricao="Materiais e patrimônio organizados por setor"
        acoes={
          admin && (
            <button
              className="botao"
              onClick={() => {
                setEditor('novo');
                salvar.reset();
              }}
            >
              Novo estoque
            </button>
          )
        }
      />
      {mensagem && (
        <p className="mensagem-sucesso" role="status">
          {mensagem}
        </p>
      )}
      <MensagemErro erro={consulta.error} />
      {editor && (
        <FormularioCadastro
          key={id ?? 'novo'}
          titulo={id ? 'Editar estoque' : 'Novo estoque'}
          campos={[
            {
              nome: 'nome',
              rotulo: 'Nome do estoque',
              obrigatorio: true,
              valor: editor !== 'novo' ? editor.nome : '',
            },
            {
              nome: 'localizacao',
              rotulo: 'Localização',
              valor: editor !== 'novo' ? editor.localizacao : '',
            },
            {
              nome: 'descricao',
              rotulo: 'Descrição',
              valor: editor !== 'novo' ? editor.descricao : '',
            },
            ...(id
              ? [
                  {
                    nome: 'ativo',
                    rotulo: 'Situação',
                    valor: String(editor !== 'novo' && editor.ativo),
                    opcoes: [
                      { valor: 'true', texto: 'Ativo' },
                      { valor: 'false', texto: 'Inativo' },
                    ],
                  },
                ]
              : []),
          ]}
          enviar={(d) =>
            salvar.mutate(
              { ...d, ...(id ? { ativo: d.ativo === 'true' } : {}) },
              {
                onSuccess: () => {
                  setEditor(null);
                  setMensagem('Estoque salvo com sucesso.');
                },
              },
            )
          }
          fechar={() => setEditor(null)}
          erro={salvar.error}
          pendente={salvar.isPending}
        />
      )}
      <div className="grade-cartoes">
        {consulta.data?.map((e) => (
          <article className="card estoque-card" key={e.id}>
            <div className="titulo-com-acao">
              <h2>{e.nome}</h2>
              <Etiqueta tipo={e.ativo ? 'ok' : 'alerta'}>
                {e.ativo ? 'Ativo' : 'Inativo'}
              </Etiqueta>
            </div>
            <p>{e.localizacao || 'Localização não informada'}</p>
            <p>{e.descricao || 'Sem descrição adicional.'}</p>
            <div className="rodape-card">
              <span className="suave">
                {e.podeGerenciar ? 'Acesso de gestão' : 'Somente consulta'}
              </span>
              {admin && (
                <button
                  className="botao secundario pequeno"
                  onClick={() => {
                    setEditor(e);
                    salvar.reset();
                  }}
                >
                  Editar
                </button>
              )}
            </div>
          </article>
        ))}
      </div>
      {!consulta.isPending && !consulta.data?.length && (
        <div className="card vazio">
          Nenhum estoque disponível. Cadastre o primeiro estoque para começar.
        </div>
      )}
    </>
  );
}
