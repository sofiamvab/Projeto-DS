import { useState, type FormEvent } from 'react';
import { MensagemErro } from '../../componentes/MensagemErro';
import { Tabela } from '../../componentes/Tabela';
import { useCriarGrupo, useGrupos } from './api';
import { DetalheGrupo } from './DetalheGrupo';

export function AbaGrupos() {
  const grupos = useGrupos();
  const criar = useCriarGrupo();
  const [selecionado, setSelecionado] = useState<number | null>(null);
  const [nome, setNome] = useState('');
  const [descricao, setDescricao] = useState('');

  function criarGrupo(evento: FormEvent) {
    evento.preventDefault();
    criar.mutate(
      { nome: nome.trim(), descricao: descricao.trim() || undefined },
      {
        onSuccess: (grupo) => {
          setNome('');
          setDescricao('');
          setSelecionado(grupo.id);
        },
      },
    );
  }

  return (
    <div className="grade-2">
      <div className="card">
        <h2>Grupos</h2>
        <p>
          Um grupo junta pessoas e define, em cada estoque, se elas gerenciam ou
          só consultam.
        </p>
        <MensagemErro erro={grupos.error} />
        <Tabela
          linhas={grupos.data ?? []}
          chave={(g) => g.id}
          vazio={grupos.isPending ? 'Carregando…' : 'Nenhum grupo criado.'}
          colunas={[
            { titulo: 'Nome', celula: (g) => <b>{g.nome}</b> },
            { titulo: 'Membros', celula: (g) => g._count.membros },
            {
              titulo: 'Estoques',
              celula: (g) =>
                g.permissoes.map((p) => p.estoque.nome).join(', ') || '—',
            },
            {
              titulo: '',
              celula: (g) => (
                <button
                  type="button"
                  className={`botao pequeno ${g.id === selecionado ? '' : 'secundario'}`}
                  onClick={() => setSelecionado(g.id)}
                >
                  Abrir
                </button>
              ),
            },
          ]}
        />

        <form className="formulario" onSubmit={criarGrupo}>
          <h2>Novo grupo</h2>
          <label>
            Nome
            <input
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              maxLength={100}
              placeholder="Ex.: Almoxarifes"
              required
            />
          </label>
          <label>
            Descrição (opcional)
            <input
              value={descricao}
              onChange={(e) => setDescricao(e.target.value)}
              maxLength={500}
            />
          </label>
          <MensagemErro erro={criar.error} />
          <button
            type="submit"
            className="botao"
            disabled={criar.isPending || !nome.trim()}
          >
            Criar grupo
          </button>
        </form>
      </div>

      {selecionado === null ? (
        <div className="card">
          <p>Abra um grupo para ver os membros e as permissões.</p>
        </div>
      ) : (
        <DetalheGrupo
          key={selecionado}
          id={selecionado}
          aoExcluir={() => setSelecionado(null)}
        />
      )}
    </div>
  );
}
