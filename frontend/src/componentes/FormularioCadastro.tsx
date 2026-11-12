import { useState, type FormEvent } from 'react';
import { MensagemErro } from './MensagemErro';
export interface Campo {
  nome: string;
  rotulo: string;
  tipo?: string;
  obrigatorio?: boolean;
  opcoes?: { valor: string | number; texto: string }[];
  valor?: string | number | null;
}
export function FormularioCadastro({
  titulo,
  campos,
  enviar,
  fechar,
  erro,
  pendente,
}: {
  titulo: string;
  campos: Campo[];
  enviar: (dados: Record<string, string>) => void;
  fechar: () => void;
  erro: Error | null;
  pendente: boolean;
}) {
  const [dados, setDados] = useState<Record<string, string>>(() =>
    Object.fromEntries(campos.map((c) => [c.nome, String(c.valor ?? '')])),
  );
  function submit(e: FormEvent) {
    e.preventDefault();
    enviar(dados);
  }
  return (
    <form className="card formulario" onSubmit={submit}>
      <div className="titulo-com-acao">
        <h2>{titulo}</h2>
        <button
          type="button"
          className="botao secundario pequeno"
          onClick={fechar}
        >
          Cancelar
        </button>
      </div>
      <div className="grade-formulario">
        {campos.map((c) => (
          <label key={c.nome}>
            {c.rotulo}
            {c.obrigatorio ? ' *' : ''}
            {c.opcoes ? (
              <select
                value={dados[c.nome]}
                required={c.obrigatorio}
                onChange={(e) =>
                  setDados({ ...dados, [c.nome]: e.target.value })
                }
              >
                <option value="">Selecione…</option>
                {c.opcoes.map((o) => (
                  <option key={o.valor} value={o.valor}>
                    {o.texto}
                  </option>
                ))}
              </select>
            ) : (
              <input
                type={c.tipo ?? 'text'}
                value={dados[c.nome]}
                required={c.obrigatorio}
                min={c.tipo === 'number' ? 0 : undefined}
                maxLength={c.tipo === 'email' ? 200 : 500}
                onChange={(e) =>
                  setDados({ ...dados, [c.nome]: e.target.value })
                }
              />
            )}
          </label>
        ))}
      </div>
      <MensagemErro erro={erro} />
      <button className="botao" disabled={pendente}>
        {pendente ? 'Salvando…' : 'Salvar'}
      </button>
    </form>
  );
}
