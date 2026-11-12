import { NavLink, Outlet } from 'react-router';
import { modoDev, sair } from '../auth/keycloak';
import type { UsuarioLogado } from '../auth/usuario';
import { perfisDoUsuario, telasDoUsuario } from '../navegacao/telas';

const NOME_PERFIL = {
  admin: 'Administração central',
  gestor: 'Gestor de estoque',
  consulta: 'Consulta',
};

export function Layout({ usuario }: { usuario: UsuarioLogado }) {
  const perfis = perfisDoUsuario(usuario);
  return (
    <>
      <aside className="menu">
        <div className="marca">
          Estoque CIn
          <small>GERINFRA · CIn/UFPE</small>
        </div>
        <nav>
          {telasDoUsuario(usuario).map((tela) => (
            <NavLink key={tela.caminho} to={tela.caminho} end>
              <i aria-hidden="true" />
              {tela.titulo}
            </NavLink>
          ))}
        </nav>
        <div className="quem">
          <b>{usuario.nome}</b>
          <span>
            {perfis.length
              ? perfis.map((p) => NOME_PERFIL[p]).join(' · ')
              : 'Sem acesso a estoques'}
          </span>
          {modoDev ? (
            <span className="dev">ambiente de demonstração</span>
          ) : (
            <button type="button" onClick={sair}>
              Sair
            </button>
          )}
        </div>
      </aside>
      <main>
        <Outlet />
      </main>
    </>
  );
}
