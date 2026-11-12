import { useState, type FormEvent } from 'react';
import { Cabecalho } from '../../componentes/Cabecalho';
import { Etiqueta } from '../../componentes/Etiqueta';
import { MensagemErro } from '../../componentes/MensagemErro';
import { Tabela } from '../../componentes/Tabela';
import {
  useEstoques,
  useEstornar,
  useMovimentacoes,
  type Movimentacao,
  type TipoMovimentacao,
} from './api';
import {
  descreverItem,
  formatarDataHora,
  podeEstornar,
  rotuloDoTipo,
} from './formatar';
import { FormularioMovimentacao } from './FormularioMovimentacao';

const FILTROS: { titulo: string; tipo?: TipoMovimentacao }[] = [
  { titulo: 'Todas' },
  { titulo: 'Entradas', tipo: 'ENTRADA' },
  { titulo: 'Saídas', tipo: 'SAIDA' },
  { titulo: 'Contagens', tipo: 'AJUSTE_CONTAGEM' },
  { titulo: 'Transferências', tipo: 'TRANSFERENCIA' },
  { titulo: 'Estornos', tipo: 'ESTORNO' },
];

const LIMITE = 20;

// Tela da Frente 3 (ESCOPO 7): histórico filtrável do estoque. Quem só
// consulta o estoque recebe a recusa do backend ao tentar estornar.
export function Movimentacoes() {
  const estoques = useEstoques();
  const [escolhido, setEscolhido] = useState<number>();
  const estoqueId = escolhido ?? estoques.data?.[0]?.id;
  const estoque = estoques.data?.find((e) => e.id === estoqueId);
  const [registrando, setRegistrando] = useState(false);

  const [tipo, setTipo] = useState<TipoMovimentacao>();
  const [de, setDe] = useState('');
  const [ate, setAte] = useState('');
  const [pagina, setPagina] = useState(1);
  const movimentacoes = useMovimentacoes(estoqueId, {
    tipo,
    de,
    ate,
    pagina,
    limite: LIMITE,
  });

  const [estornando, setEstornando] = useState<Movimentacao | null>(null);

  // Mudar estoque ou filtro volta para a primeira página.
  function filtrar(aplicar: () => void) {
    aplicar();
    setPagina(1);
    setEstornando(null);
  }

  const total = movimentacoes.data?.total ?? 0;
  const ultimaPagina = Math.max(1, Math.ceil(total / LIMITE));

  return (
    <>
      <Cabecalho
        titulo="Movimentações"
        descricao="Histórico de entradas, saídas, contagens e transferências"
        acoes={
          estoque?.podeGerenciar &&
          !registrando && (
            <button
              type="button"
              className="botao"
              onClick={() => setRegistrando(true)}
            >
              Registrar movimentação
            </button>
          )
        }
      />
      <MensagemErro erro={estoques.error} />
      {estoques.data?.length === 0 && (
        <div className="card">
          <p>Você ainda não tem acesso a nenhum estoque.</p>
        </div>
      )}

      {estoqueId !== undefined && (
        <>
          <div className="linha-formulario filtros">
            <select
              aria-label="Estoque"
              value={estoqueId}
              onChange={(e) =>
                filtrar(() => setEscolhido(Number(e.target.value)))
              }
            >
              {estoques.data?.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.nome}
                </option>
              ))}
            </select>
            <label>
              De
              <input
                type="date"
                value={de}
                max={ate || undefined}
                onChange={(e) => filtrar(() => setDe(e.target.value))}
              />
            </label>
            <label>
              Até
              <input
                type="date"
                value={ate}
                min={de || undefined}
                onChange={(e) => filtrar(() => setAte(e.target.value))}
              />
            </label>
          </div>

          {registrando && estoque && (
            <FormularioMovimentacao
              key={estoque.id}
              estoque={estoque}
              estoques={estoques.data ?? []}
              aoFechar={() => setRegistrando(false)}
            />
          )}

          <div className="abas" role="group" aria-label="Tipo">
            {FILTROS.map((f) => (
              <button
                key={f.titulo}
                type="button"
                aria-pressed={tipo === f.tipo}
                className={tipo === f.tipo ? 'ativa' : ''}
                onClick={() => filtrar(() => setTipo(f.tipo))}
              >
                {f.titulo}
              </button>
            ))}
          </div>

          <div className="card">
            <MensagemErro erro={movimentacoes.error} />
            <Tabela
              linhas={movimentacoes.data?.itens ?? []}
              chave={(m) => m.id}
              vazio={
                movimentacoes.isPending
                  ? 'Carregando…'
                  : 'Nenhuma movimentação encontrada.'
              }
              colunas={[
                {
                  titulo: 'Data e hora',
                  celula: (m) => formatarDataHora(m.dataHora),
                },
                {
                  titulo: 'Tipo',
                  celula: (m) => {
                    const rotulo = rotuloDoTipo(m, estoqueId);
                    return (
                      <>
                        <Etiqueta tipo={rotulo.cor}>{rotulo.texto}</Etiqueta>{' '}
                        {m.estorno && (
                          <Etiqueta tipo="erro">Estornada</Etiqueta>
                        )}
                      </>
                    );
                  },
                },
                { titulo: 'Item', celula: (m) => descreverItem(m, estoqueId) },
                { titulo: 'Usuário', celula: (m) => m.usuario.nome },
                {
                  titulo: 'Observação',
                  celula: (m) => (
                    <>
                      {m.observacao ?? '—'}
                      {m.notaFiscal && (
                        <span className="suave">
                          NF {m.notaFiscal}
                          {m.fornecedor && ` · ${m.fornecedor}`}
                        </span>
                      )}
                    </>
                  ),
                },
                {
                  titulo: '',
                  celula: (m) =>
                    estoque?.podeGerenciar &&
                    podeEstornar(m, estoqueId) && (
                      <button
                        type="button"
                        className="botao pequeno secundario"
                        onClick={() => setEstornando(m)}
                      >
                        Estornar
                      </button>
                    ),
                },
              ]}
            />
            {total > LIMITE && (
              <div className="paginacao">
                <button
                  type="button"
                  className="botao pequeno secundario"
                  disabled={pagina === 1}
                  onClick={() => setPagina(pagina - 1)}
                >
                  Anterior
                </button>
                <span className="suave">
                  Página {pagina} de {ultimaPagina} · {total} movimentações
                </span>
                <button
                  type="button"
                  className="botao pequeno secundario"
                  disabled={pagina >= ultimaPagina}
                  onClick={() => setPagina(pagina + 1)}
                >
                  Próxima
                </button>
              </div>
            )}
          </div>

          {estornando && (
            <FormularioEstorno
              key={estornando.id}
              movimentacao={estornando}
              estoqueId={estoqueId}
              aoTerminar={() => setEstornando(null)}
            />
          )}
        </>
      )}
    </>
  );
}

// Fica na própria tela, sem janela do navegador: o motivo é obrigatório.
function FormularioEstorno({
  movimentacao,
  estoqueId,
  aoTerminar,
}: {
  movimentacao: Movimentacao;
  estoqueId: number;
  aoTerminar: () => void;
}) {
  const estornar = useEstornar();
  const [motivo, setMotivo] = useState('');

  function confirmar(evento: FormEvent) {
    evento.preventDefault();
    estornar.mutate(
      { estoqueId, movimentacaoId: movimentacao.id, motivo: motivo.trim() },
      { onSuccess: aoTerminar },
    );
  }

  return (
    <form className="card formulario" onSubmit={confirmar}>
      <h2>Estornar movimentação nº {movimentacao.id}</h2>
      <p>
        {rotuloDoTipo(movimentacao, estoqueId).texto} de{' '}
        {descreverItem(movimentacao, estoqueId)}, em{' '}
        {formatarDataHora(movimentacao.dataHora)}. A original continua no
        histórico; o estorno desfaz o efeito no saldo.
      </p>
      <label>
        Motivo
        <input
          value={motivo}
          onChange={(e) => setMotivo(e.target.value)}
          maxLength={500}
          placeholder="Ex.: quantidade digitada errada"
          required
          autoFocus
        />
      </label>
      <MensagemErro erro={estornar.error} />
      <div className="linha-formulario">
        <button
          type="submit"
          className="botao perigo"
          disabled={estornar.isPending || !motivo.trim()}
        >
          Confirmar estorno
        </button>
        <button type="button" className="botao secundario" onClick={aoTerminar}>
          Cancelar
        </button>
      </div>
    </form>
  );
}
