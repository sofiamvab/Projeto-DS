import { useMemo, type ReactNode } from 'react';
import { createBrowserRouter, Navigate } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { ErroApi } from './api/cliente';
import { modoDev } from './auth/keycloak';
import { useUsuario, type UsuarioLogado } from './auth/usuario';
import { Cabecalho } from './componentes/Cabecalho';
import { Layout } from './layout/Layout';
import { perfisDoUsuario, podeVer, TELAS } from './navegacao/telas';
import { Dashboard } from './paginas/Dashboard';
import { EmConstrucao } from './paginas/EmConstrucao';
import { Movimentacoes } from './paginas/movimentacoes/Movimentacoes';
import { UsuariosPermissoes } from './paginas/usuarios/UsuariosPermissoes';
import { Tomadores } from './paginas/tomadores/Tomadores';
import { Estoques } from './paginas/gestao/Estoques';
import { Produtos } from './paginas/gestao/Produtos';
import { Emprestimos } from './paginas/gestao/Emprestimos';
import Termos from './paginas/termos/termos';
import { Relatorios } from './paginas/gestao/Relatorios';
import { Configuracoes } from './paginas/gestao/Configuracoes';

// Telas prontas. Ao implementar a sua, acrescente uma linha aqui; as que
// não estão no mapa mostram "em construção".
const PAGINAS: Record<string, (usuario: UsuarioLogado) => ReactNode> = {
  '/': (usuario) => <Dashboard usuario={usuario} />,
  '/movimentacoes': () => <Movimentacoes />,
  '/usuarios': () => <UsuariosPermissoes />,
  '/tomadores': () => <Tomadores />,
  '/estoques': (usuario) => <Estoques usuario={usuario} />,
  '/produtos': () => <Produtos />,
  '/emprestimos': () => <Emprestimos />,
  '/termos': () => <Termos />,
  '/relatorios': () => <Relatorios />,
  '/configuracoes': () => <Configuracoes />,
};

function criarRotas(usuario: UsuarioLogado) {
  const perfis = perfisDoUsuario(usuario);
  return createBrowserRouter([
    {
      element: <Layout usuario={usuario} />,
      children: [
        ...TELAS.map((tela) => ({
          path: tela.caminho,
          element: !podeVer(tela, perfis) ? (
            <Navigate to="/" replace />
          ) : (
            (PAGINAS[tela.caminho]?.(usuario) ?? <EmConstrucao tela={tela} />)
          ),
        })),
        { path: '*', element: <Navigate to="/" replace /> },
      ],
    },
  ]);
}

export default function App() {
  const { data: usuario, error, isPending, refetch } = useUsuario();
  const roteador = useMemo(
    () => (usuario ? criarRotas(usuario) : null),
    [usuario],
  );

  if (isPending) {
    return <p className="carregando">Carregando…</p>;
  }
  if (error) {
    const semLogin = error instanceof ErroApi && error.status === 401;
    return (
      <main>
        <Cabecalho titulo="Não foi possível entrar" />
        <div className="card">
          <p>{error.message}</p>
          {semLogin && modoDev && (
            <p>
              No modo de desenvolvimento, o backend precisa de{' '}
              <code>AUTH_DEV_USUARIO</code> no <code>backend/.env</code>.
            </p>
          )}
          <button type="button" className="botao" onClick={() => refetch()}>
            Tentar de novo
          </button>
        </div>
      </main>
    );
  }
  return roteador && <RouterProvider router={roteador} />;
}
