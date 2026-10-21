import { Cabecalho } from '../componentes/Cabecalho';
import type { Tela } from '../navegacao/telas';

// Lugar reservado de cada tela até a frente responsável implementá-la.
export function EmConstrucao({ tela }: { tela: Tela }) {
  return (
    <>
      <Cabecalho titulo={tela.titulo} descricao={tela.descricao} />
      <div className="card">
        <p>
          Esta tela ainda não foi implementada. Responsável: Frente{' '}
          {tela.frente} (seção 9 do <code>docs/ESCOPO.md</code>).
        </p>
      </div>
    </>
  );
}
