import { useState } from 'react';
import { ErroApi } from '../../api/cliente';
import { Etiqueta } from '../../componentes/Etiqueta';
import { MensagemErro } from '../../componentes/MensagemErro';
import {
  useAdicionarMembro,
  useDefinirPermissao,
  useEstoques,
  useGrupo,
  useRemoverGrupo,
  useRemoverMembro,
  useRemoverPermissao,
  useUsuarios,
  type Nivel,
} from './api';

const NOME_NIVEL: Record<Nivel, string> = {
  GERENCIAR: 'Gerencia',
  CONSULTAR: 'Só consulta',
};

export function DetalheGrupo({
  id,
  aoExcluir,
}: {
  id: number;
  aoExcluir: () => void;
}) {
  const grupo = useGrupo(id);
  const usuarios = useUsuarios();
  const estoques = useEstoques();

  const adicionarMembro = useAdicionarMembro();
  const removerMembro = useRemoverMembro();
  const definirPermissao = useDefinirPermissao();
  const removerPermissao = useRemoverPermissao();
  const removerGrupo = useRemoverGrupo();

  const [novoMembro, setNovoMembro] = useState('');
  const [novoEstoque, setNovoEstoque] = useState('');
  const [novoNivel, setNovoNivel] = useState<Nivel>('CONSULTAR');

  if (grupo.isPending) return <div className="card">Carregando…</div>;
  if (!grupo.data) return <MensagemErro erro={grupo.error} />;

  const { nome, descricao, membros, permissoes } = grupo.data;
  const idsMembros = new Set(membros.map((m) => m.usuario.id));
  const foraDoGrupo = (usuarios.data ?? []).filter(
    (u) => u.ativo && !idsMembros.has(u.id),
  );
  // A rota GET /api/estoques é da Frente 2; até ela existir, responde 404.
  const semCadastroDeEstoques =
    estoques.error instanceof ErroApi && estoques.error.status === 404;

  const erro =
    adicionarMembro.error ??
    removerMembro.error ??
    definirPermissao.error ??
    removerPermissao.error ??
    removerGrupo.error;

  function excluir() {
    if (
      !window.confirm(
        `Excluir o grupo "${nome}"? Os membros perdem os acessos dados por ele.`,
      )
    ) {
      return;
    }
    removerGrupo.mutate(id, { onSuccess: aoExcluir });
  }

  return (
    <div className="card">
      <div className="titulo-com-acao">
        <h2>{nome}</h2>
        <button
          type="button"
          className="botao perigo pequeno"
          onClick={excluir}
          disabled={removerGrupo.isPending}
        >
          Excluir grupo
        </button>
      </div>
      {descricao && <p>{descricao}</p>}
      <MensagemErro erro={erro} />

      <h3>Membros</h3>
      {membros.length === 0 && <p className="vazio">Nenhum membro.</p>}
      <ul className="lista">
        {membros.map(({ usuario }) => (
          <li key={usuario.id}>
            <span>
              {usuario.nome} <small className="suave">{usuario.username}</small>
            </span>
            <button
              type="button"
              className="botao secundario pequeno"
              onClick={() =>
                removerMembro.mutate({ grupoId: id, usuarioId: usuario.id })
              }
            >
              Remover
            </button>
          </li>
        ))}
      </ul>
      <div className="linha-formulario">
        <select
          value={novoMembro}
          onChange={(e) => setNovoMembro(e.target.value)}
          aria-label="Usuário para adicionar"
        >
          <option value="">Escolha um usuário…</option>
          {foraDoGrupo.map((u) => (
            <option key={u.id} value={u.id}>
              {u.nome} ({u.username})
            </option>
          ))}
        </select>
        <button
          type="button"
          className="botao pequeno"
          disabled={!novoMembro || adicionarMembro.isPending}
          onClick={() =>
            adicionarMembro.mutate(
              { grupoId: id, usuarioId: Number(novoMembro) },
              { onSuccess: () => setNovoMembro('') },
            )
          }
        >
          Adicionar
        </button>
      </div>

      <h3>Permissões por estoque</h3>
      {permissoes.length === 0 && (
        <p className="vazio">O grupo ainda não tem acesso a nenhum estoque.</p>
      )}
      <ul className="lista">
        {permissoes.map((p) => (
          <li key={p.estoqueId}>
            <span>
              {p.estoque.nome}{' '}
              <Etiqueta tipo={p.nivel === 'GERENCIAR' ? 'ok' : 'info'}>
                {NOME_NIVEL[p.nivel]}
              </Etiqueta>
            </span>
            <button
              type="button"
              className="botao secundario pequeno"
              onClick={() =>
                removerPermissao.mutate({ grupoId: id, estoqueId: p.estoqueId })
              }
            >
              Remover
            </button>
          </li>
        ))}
      </ul>
      {semCadastroDeEstoques ? (
        <p className="vazio">
          O cadastro de estoques (Frente 2) ainda não está disponível. Quando
          estiver, os estoques aparecem aqui para escolher.
        </p>
      ) : (
        <div className="linha-formulario">
          <select
            value={novoEstoque}
            onChange={(e) => setNovoEstoque(e.target.value)}
            aria-label="Estoque"
          >
            <option value="">Escolha um estoque…</option>
            {(estoques.data ?? []).map((e) => (
              <option key={e.id} value={e.id}>
                {e.nome}
              </option>
            ))}
          </select>
          <select
            value={novoNivel}
            onChange={(e) => setNovoNivel(e.target.value as Nivel)}
            aria-label="Nível de acesso"
          >
            <option value="CONSULTAR">Só consulta</option>
            <option value="GERENCIAR">Gerencia</option>
          </select>
          <button
            type="button"
            className="botao pequeno"
            disabled={!novoEstoque || definirPermissao.isPending}
            onClick={() =>
              definirPermissao.mutate(
                {
                  grupoId: id,
                  estoqueId: Number(novoEstoque),
                  nivel: novoNivel,
                },
                { onSuccess: () => setNovoEstoque('') },
              )
            }
          >
            Definir
          </button>
        </div>
      )}
      <p className="suave">
        Definir de novo num estoque que já está na lista troca o nível.
      </p>
    </div>
  );
}
