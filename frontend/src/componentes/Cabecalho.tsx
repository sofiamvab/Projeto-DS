import type { ReactNode } from 'react';

interface Props {
  titulo: string;
  descricao?: string;
  // Botões de ação à direita (ex.: "+ Novo estoque").
  acoes?: ReactNode;
}

export function Cabecalho({ titulo, descricao, acoes }: Props) {
  return (
    <header className="cabecalho">
      <div>
        <h1>{titulo}</h1>
        {descricao && <p>{descricao}</p>}
      </div>
      {acoes && <div className="acoes">{acoes}</div>}
    </header>
  );
}
