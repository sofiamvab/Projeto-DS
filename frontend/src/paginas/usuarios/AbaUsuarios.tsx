import { useUsuario } from '../../auth/usuario';
import { Etiqueta } from '../../componentes/Etiqueta';
import { MensagemErro } from '../../componentes/MensagemErro';
import { Tabela } from '../../componentes/Tabela';
import { useDefinirAtivo, useUsuarios } from './api';

export function AbaUsuarios() {
  const { data: eu } = useUsuario();
  const usuarios = useUsuarios();
  const definirAtivo = useDefinirAtivo();

  if (usuarios.isPending) return <p className="vazio">Carregando…</p>;

  return (
    <div className="card">
      <p>
        Os usuários aparecem aqui depois do primeiro login. Nome e e-mail vêm do
        Keycloak/LDAP. O acesso a cada estoque é dado pelos grupos.
      </p>
      <MensagemErro erro={usuarios.error ?? definirAtivo.error} />
      <Tabela
        linhas={usuarios.data ?? []}
        chave={(u) => u.id}
        vazio="Nenhum usuário fez login ainda."
        colunas={[
          {
            titulo: 'Usuário',
            celula: (u) => (
              <>
                <b>{u.nome}</b>
                <small className="suave">{u.username}</small>
              </>
            ),
          },
          { titulo: 'E-mail', celula: (u) => u.email ?? '—' },
          {
            titulo: 'Grupos',
            celula: (u) =>
              u.grupos.map((g) => g.grupo.nome).join(', ') || 'nenhum',
          },
          {
            titulo: 'Situação',
            celula: (u) =>
              u.ativo ? (
                <Etiqueta tipo="ok">Ativo</Etiqueta>
              ) : (
                <Etiqueta tipo="erro">Inativo</Etiqueta>
              ),
          },
          {
            titulo: '',
            celula: (u) => (
              <button
                type="button"
                className="botao secundario pequeno"
                disabled={u.id === eu?.id || definirAtivo.isPending}
                title={
                  u.id === eu?.id ? 'Você não pode desativar a si mesmo' : ''
                }
                onClick={() =>
                  definirAtivo.mutate({ id: u.id, ativo: !u.ativo })
                }
              >
                {u.ativo ? 'Desativar' : 'Ativar'}
              </button>
            ),
          },
        ]}
      />
    </div>
  );
}
