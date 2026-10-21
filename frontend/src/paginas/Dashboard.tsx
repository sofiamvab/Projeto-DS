import type { UsuarioLogado } from '../auth/usuario';
import { Cabecalho } from '../componentes/Cabecalho';
import { Etiqueta } from '../componentes/Etiqueta';
import { perfisDoUsuario } from '../navegacao/telas';

// Provisório: os cards com dados reais vêm com a Frente 5 (tarefa 16).
export function Dashboard({ usuario }: { usuario: UsuarioLogado }) {
  const perfis = perfisDoUsuario(usuario);
  return (
    <>
      <Cabecalho
        titulo="Dashboard"
        descricao="Visão geral do estoque e dos empréstimos"
      />
      <div className="card">
        <h2>Olá, {usuario.nome}</h2>
        <p>
          {perfis.length ? (
            perfis.map((p) => (
              <Etiqueta key={p} tipo="info">
                {p}
              </Etiqueta>
            ))
          ) : (
            <Etiqueta tipo="alerta">sem acesso a estoques</Etiqueta>
          )}
        </p>
        {perfis.length === 0 && (
          <p>
            Peça à administração central para incluir você em um grupo com
            acesso ao seu estoque.
          </p>
        )}
      </div>
    </>
  );
}
