import type { ReactNode } from 'react';

export interface Coluna<T> {
  titulo: string;
  celula: (linha: T) => ReactNode;
}

interface Props<T> {
  colunas: Coluna<T>[];
  linhas: T[];
  chave: (linha: T) => string | number;
  vazio?: string;
}

// Tabela padrão das telas de listagem. Rola na horizontal em telas estreitas.
export function Tabela<T>({
  colunas,
  linhas,
  chave,
  vazio = 'Nenhum registro.',
}: Props<T>) {
  if (linhas.length === 0) {
    return <p className="vazio">{vazio}</p>;
  }
  return (
    <div className="tabela-rolagem">
      <table>
        <thead>
          <tr>
            {colunas.map((c) => (
              <th key={c.titulo}>{c.titulo}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {linhas.map((linha) => (
            <tr key={chave(linha)}>
              {colunas.map((c) => (
                <td key={c.titulo}>{c.celula(linha)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
