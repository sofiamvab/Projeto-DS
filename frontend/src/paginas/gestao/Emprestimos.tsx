import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { Cabecalho } from '../../componentes/Cabecalho';
import { MensagemErro } from '../../componentes/MensagemErro';
import { Tabela } from '../../componentes/Tabela';
import { Etiqueta } from '../../componentes/Etiqueta';
import {
  useDados,
  useSalvar,
  dataBR,
  type Bem,
  type Estoque,
  type Tomador,
  type Emprestimo,
} from './api';
export function Emprestimos() {
  const lista = useDados<Emprestimo[]>('emprestimos', '/emprestimos');
  const [novo, setNovo] = useState(false);
  const [filtro, setFiltro] = useState('abertos');
  const [devolver, setDevolver] = useState<Emprestimo | null>(null);
  const [sucesso, setSucesso] = useState('');
  const visiveis = (lista.data ?? []).filter(
    (e) =>
      filtro === 'todos' ||
      (filtro === 'atrasados'
        ? e.atrasado
        : filtro === 'devolvidos'
          ? e.status === 'DEVOLVIDO'
          : e.status !== 'DEVOLVIDO'),
  );
  return (
    <>
      <Cabecalho
        titulo="Empréstimos"
        descricao="Retirada, prazos e devolução de bens patrimoniais"
        acoes={
          <button className="botao" onClick={() => setNovo(!novo)}>
            Novo empréstimo
          </button>
        }
      />
      {sucesso && (
        <p className="mensagem-sucesso" role="status">
          {sucesso}
        </p>
      )}
      <MensagemErro erro={lista.error} />
      {novo && (
        <NovoEmprestimo
          fechar={() => setNovo(false)}
          concluido={() => {
            setNovo(false);
            setSucesso(
              'Empréstimo registrado. O termo está disponível na aba Termos.',
            );
          }}
        />
      )}
      <div className="abas">
        {[
          ['abertos', 'Em aberto'],
          ['atrasados', 'Em atraso'],
          ['devolvidos', 'Devolvidos'],
          ['todos', 'Todos'],
        ].map(([v, t]) => (
          <button
            key={v}
            className={v === filtro ? 'ativa' : ''}
            onClick={() => setFiltro(v)}
          >
            {t}
          </button>
        ))}
      </div>
      <div className="card">
        <Tabela
          linhas={visiveis}
          chave={(e) => e.id}
          vazio={
            lista.isPending ? 'Carregando…' : 'Nenhum empréstimo neste filtro.'
          }
          colunas={[
            { titulo: 'Termo', celula: (e) => <b>{e.numeroTermo}</b> },
            {
              titulo: 'Tomador / Bens',
              celula: (e) => (
                <>
                  {e.tomador.nome}
                  <span className="suave">
                    {e.itens.map((i) => i.bem.produto.descricao).join(', ')}
                  </span>
                </>
              ),
            },
            { titulo: 'Estoque', celula: (e) => e.estoque.nome },
            { titulo: 'Prazo', celula: (e) => dataBR(e.prazoDevolucao) },
            {
              titulo: 'Situação',
              celula: (e) => (
                <Etiqueta
                  tipo={
                    e.atrasado
                      ? 'erro'
                      : e.status === 'DEVOLVIDO'
                        ? 'ok'
                        : 'info'
                  }
                >
                  {e.atrasado
                    ? 'Em atraso'
                    : e.status === 'DEVOLVIDO'
                      ? 'Devolvido'
                      : e.status === 'DEVOLVIDO_PARCIAL'
                        ? 'Devolução parcial'
                        : 'Em aberto'}
                </Etiqueta>
              ),
            },
            {
              titulo: 'Ações',
              celula: (e) => (
                <div className="linha-formulario">
                  <Link className="botao secundario pequeno" to="/termos">
                    Termo
                  </Link>
                  {e.status !== 'DEVOLVIDO' && e.podeGerenciar && (
                    <button
                      className="botao pequeno"
                      onClick={() => setDevolver(e)}
                    >
                      Devolver
                    </button>
                  )}
                </div>
              ),
            },
          ]}
        />
      </div>
      {devolver && (
        <Devolucao
          key={devolver.id}
          emprestimo={devolver}
          fechar={() => setDevolver(null)}
          concluido={() => {
            setDevolver(null);
            setSucesso(
              'Devolução registrada. Os bens devolvidos estão disponíveis novamente.',
            );
          }}
        />
      )}
    </>
  );
}
function NovoEmprestimo({
  fechar,
  concluido,
}: {
  fechar: () => void;
  concluido: () => void;
}) {
  const estoques = useDados<Estoque[]>('estoques', '/estoques');
  const tomadores = useDados<Tomador[]>('tomadores', '/tomadores');
  const [estoqueId, setEstoqueId] = useState('');
  const [tomadorId, setTomadorId] = useState('');
  const bens = useDados<Bem[]>(
    'bens',
    '/bens' + (estoqueId ? '?estoqueId=' + estoqueId : ''),
    !!estoqueId,
  );
  const [selecionados, setSelecionados] = useState<number[]>([]);
  const [prazo, setPrazo] = useState('');
  const [indefinido, setIndefinido] = useState(false);
  const [observacoes, setObservacoes] = useState('');
  const salvar = useSalvar('/emprestimos');
  function submit(e: FormEvent) {
    e.preventDefault();
    salvar.mutate(
      {
        estoqueId: Number(estoqueId),
        tomadorId: Number(tomadorId),
        bemIds: selecionados,
        ...(indefinido
          ? { prazoDevolucao: null }
          : prazo
            ? { prazoDevolucao: prazo }
            : {}),
        observacoes,
      },
      { onSuccess: concluido },
    );
  }
  return (
    <form className="card formulario" onSubmit={submit}>
      <div className="titulo-com-acao">
        <h2>Novo empréstimo</h2>
        <button
          type="button"
          className="botao secundario pequeno"
          onClick={fechar}
        >
          Cancelar
        </button>
      </div>
      <div className="grade-formulario">
        <label>
          Estoque
          <select
            required
            value={estoqueId}
            onChange={(e) => {
              setEstoqueId(e.target.value);
              setSelecionados([]);
            }}
          >
            <option value="">Selecione…</option>
            {estoques.data
              ?.filter((e) => e.podeGerenciar && e.ativo)
              .map((e) => (
                <option key={e.id} value={e.id}>
                  {e.nome}
                </option>
              ))}
          </select>
        </label>
        <label>
          Tomador
          <select
            required
            value={tomadorId}
            onChange={(e) => {
              setTomadorId(e.target.value);
              setIndefinido(false);
            }}
          >
            <option value="">Selecione…</option>
            {tomadores.data?.map((t) => (
              <option key={t.id} value={t.id}>
                {t.nome}
              </option>
            ))}
          </select>
        </label>
        <label>
          Devolução prevista
          <input
            type="date"
            value={prazo}
            disabled={indefinido}
            onChange={(e) => setPrazo(e.target.value)}
          />
          <span className="suave">Vazio: usa o prazo padrão configurado.</span>
        </label>
      </div>
      {tomadores.data?.find((t) => t.id === Number(tomadorId))?.tipoVinculo ===
        'SERVIDOR' && (
        <label className="opcao-check">
          <input
            type="checkbox"
            checked={indefinido}
            onChange={(e) => setIndefinido(e.target.checked)}
          />
          Prazo indefinido (servidor)
        </label>
      )}
      <fieldset>
        <legend>Bens disponíveis</legend>
        {bens.data
          ?.filter(
            (b) =>
              b.produto.ativo &&
              b.situacao === 'DISPONIVEL' &&
              b.setorProprietario.toUpperCase() === 'GERINFRA',
          )
          .map((b) => (
            <label className="opcao-check" key={b.id}>
              <input
                type="checkbox"
                checked={selecionados.includes(b.id)}
                onChange={(e) =>
                  setSelecionados(
                    e.target.checked
                      ? [...selecionados, b.id]
                      : selecionados.filter((id) => id !== b.id),
                  )
                }
              />
              {b.produto.descricao} · {b.tombamento || b.numeroSerie}
            </label>
          ))}
        {!estoqueId && (
          <p className="suave">Selecione o estoque para listar os bens.</p>
        )}
        {estoqueId &&
          !bens.isPending &&
          !bens.data?.some(
            (b) =>
              b.produto.ativo &&
              b.situacao === 'DISPONIVEL' &&
              b.setorProprietario.toUpperCase() === 'GERINFRA',
          ) && <p className="suave">Não há bens disponíveis neste estoque.</p>}
      </fieldset>
      <label>
        Observações
        <input
          value={observacoes}
          onChange={(e) => setObservacoes(e.target.value)}
          maxLength={1000}
        />
      </label>
      <MensagemErro
        erro={salvar.error || bens.error || estoques.error || tomadores.error}
      />
      <button
        className="botao"
        disabled={salvar.isPending || !selecionados.length}
      >
        Registrar empréstimo
      </button>
    </form>
  );
}
function Devolucao({
  emprestimo: e,
  fechar,
  concluido,
}: {
  emprestimo: Emprestimo;
  fechar: () => void;
  concluido: () => void;
}) {
  const disponiveis = e.itens.filter((i) => !i.dataDevolucao);
  const [itens, setItens] = useState(disponiveis.map((i) => i.id));
  const [estado, setEstado] = useState('Bom estado');
  const [obs, setObs] = useState('');
  const salvar = useSalvar('/emprestimos/' + e.id + '/devolucoes');
  return (
    <form
      className="card formulario"
      onSubmit={(ev) => {
        ev.preventDefault();
        salvar.mutate(
          { itemIds: itens, estadoDevolucao: estado, observacao: obs },
          { onSuccess: concluido },
        );
      }}
    >
      <div className="titulo-com-acao">
        <h2>Devolução · Termo {e.numeroTermo}</h2>
        <button
          type="button"
          className="botao secundario pequeno"
          onClick={fechar}
        >
          Cancelar
        </button>
      </div>
      <p>Selecione todos os bens ou registre uma devolução parcial.</p>
      {disponiveis.map((i) => (
        <label key={i.id} className="opcao-check">
          <input
            type="checkbox"
            checked={itens.includes(i.id)}
            onChange={(ev) =>
              setItens(
                ev.target.checked
                  ? [...itens, i.id]
                  : itens.filter((id) => id !== i.id),
              )
            }
          />
          {i.bem.produto.descricao} · {i.bem.tombamento || i.bem.numeroSerie}
        </label>
      ))}
      <label>
        Condição dos bens
        <input
          required
          value={estado}
          onChange={(ev) => setEstado(ev.target.value)}
        />
      </label>
      <label>
        Observações
        <input value={obs} onChange={(ev) => setObs(ev.target.value)} />
      </label>
      <MensagemErro erro={salvar.error} />
      <button className="botao" disabled={salvar.isPending || !itens.length}>
        Confirmar devolução
      </button>
    </form>
  );
}
