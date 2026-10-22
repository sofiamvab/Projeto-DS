import { useState, type FormEvent } from 'react';
import { Etiqueta } from '../../componentes/Etiqueta';
import { MensagemErro } from '../../componentes/MensagemErro';
import {
  useProdutosConsumo,
  useRegistrar,
  useSaldo,
  type EstoqueResumo,
  type TipoFormulario,
} from './api';
import { montarCorpo, previaContagem, type CamposFormulario } from './formatar';

const ABAS: { tipo: TipoFormulario; titulo: string; botao: string }[] = [
  { tipo: 'entradas', titulo: 'Entrada', botao: 'Registrar entrada' },
  { tipo: 'saidas', titulo: 'Saída', botao: 'Registrar saída' },
  { tipo: 'contagens', titulo: 'Contagem', botao: 'Registrar contagem' },
  {
    tipo: 'transferencias',
    titulo: 'Transferência',
    botao: 'Transferir',
  },
];

const VAZIO: CamposFormulario = {
  produtoId: '',
  quantidade: '',
  dataHora: '',
  observacao: '',
  notaFiscal: '',
  fornecedor: '',
  estoqueDestinoId: '',
};

// Formulário rápido (ESCOPO 7). As regras (saldo, nota fiscal da água,
// permissão) são do backend; os erros dele aparecem aqui.
export function FormularioMovimentacao({
  estoque,
  estoques,
  aoFechar,
}: {
  estoque: EstoqueResumo;
  estoques: EstoqueResumo[];
  aoFechar: () => void;
}) {
  const [tipo, setTipo] = useState<TipoFormulario>('entradas');
  const [campos, setCampos] = useState(VAZIO);
  const [registrado, setRegistrado] = useState('');
  const produtos = useProdutosConsumo();
  const produtoId = campos.produtoId ? Number(campos.produtoId) : undefined;
  const saldo = useSaldo(estoque.id, produtoId);
  const registrar = useRegistrar();

  const produto = produtos.data?.find((p) => p.id === produtoId);
  const aba = ABAS.find((a) => a.tipo === tipo)!;
  const destinos = estoques.filter((e) => e.id !== estoque.id);
  const quantidade = Number(campos.quantidade);

  const alterar =
    (campo: keyof CamposFormulario) => (e: { target: { value: string } }) => {
      setCampos({ ...campos, [campo]: e.target.value });
      setRegistrado('');
    };

  function trocarAba(novo: TipoFormulario) {
    setTipo(novo);
    setRegistrado('');
    registrar.reset();
  }

  function enviar(evento: FormEvent) {
    evento.preventDefault();
    registrar.mutate(
      { estoqueId: estoque.id, tipo, corpo: montarCorpo(tipo, campos) },
      {
        // Mantém o produto escolhido para lançar outro em seguida.
        onSuccess: () => {
          setCampos({ ...VAZIO, produtoId: campos.produtoId });
          setRegistrado(`${aba.titulo} registrada.`);
        },
      },
    );
  }

  return (
    <form className="card formulario" onSubmit={enviar}>
      <div className="titulo-com-acao">
        <h2>Registrar movimentação em {estoque.nome}</h2>
        <button
          type="button"
          className="botao pequeno secundario"
          onClick={aoFechar}
        >
          Fechar
        </button>
      </div>

      <div className="abas" role="tablist">
        {ABAS.map((a) => (
          <button
            key={a.tipo}
            type="button"
            role="tab"
            aria-selected={tipo === a.tipo}
            className={tipo === a.tipo ? 'ativa' : ''}
            onClick={() => trocarAba(a.tipo)}
          >
            {a.titulo}
          </button>
        ))}
      </div>

      <MensagemErro erro={produtos.error} />
      <label>
        Produto
        <select
          value={campos.produtoId}
          onChange={alterar('produtoId')}
          required
        >
          <option value="">Escolha um produto de consumo…</option>
          {produtos.data?.map((p) => (
            <option key={p.id} value={p.id}>
              {p.codigo ? `${p.codigo} — ` : ''}
              {p.descricao} ({p.unidade})
            </option>
          ))}
        </select>
      </label>
      {saldo.data && produto && (
        <span className="suave">
          Saldo atual: {saldo.data.saldo} {produto.unidade}
          {saldo.data.quantidadeMinima !== null &&
            ` · mínimo ${saldo.data.quantidadeMinima}`}{' '}
          {saldo.data.estoqueBaixo && (
            <Etiqueta tipo="alerta">Estoque baixo</Etiqueta>
          )}
        </span>
      )}

      <div className="linha-formulario">
        <label>
          {tipo === 'contagens' ? 'Quantidade contada' : 'Quantidade'}
          <input
            type="number"
            inputMode="numeric"
            min={tipo === 'contagens' ? 0 : 1}
            step={1}
            value={campos.quantidade}
            onChange={alterar('quantidade')}
            required
          />
        </label>
        {tipo !== 'contagens' && (
          <label>
            Data e hora (opcional; padrão: agora)
            <input
              type="datetime-local"
              value={campos.dataHora}
              onChange={alterar('dataHora')}
            />
          </label>
        )}
        {tipo === 'transferencias' && (
          <label>
            Estoque de destino
            <select
              value={campos.estoqueDestinoId}
              onChange={alterar('estoqueDestinoId')}
              required
            >
              <option value="">Escolha…</option>
              {destinos.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.nome}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
      {tipo === 'contagens' && saldo.data && campos.quantidade !== '' && (
        <span className="suave">
          {previaContagem(quantidade, saldo.data.saldo)}
        </span>
      )}
      {tipo === 'transferencias' && destinos.length === 0 && (
        <span className="suave">
          Não há outro estoque visível para você como destino.
        </span>
      )}

      {tipo === 'entradas' && (
        <div className="linha-formulario">
          <label>
            Nota fiscal
            <input
              value={campos.notaFiscal}
              onChange={alterar('notaFiscal')}
              maxLength={100}
            />
          </label>
          <label>
            Fornecedor
            <input
              value={campos.fornecedor}
              onChange={alterar('fornecedor')}
              maxLength={200}
            />
          </label>
        </div>
      )}
      <label>
        Observação (opcional)
        <input
          value={campos.observacao}
          onChange={alterar('observacao')}
          maxLength={500}
          placeholder={
            tipo === 'saidas' ? 'Ex.: entregue à Secretaria' : undefined
          }
        />
      </label>

      <MensagemErro erro={registrar.error} />
      {registrado && <Etiqueta tipo="ok">{registrado}</Etiqueta>}
      <button type="submit" className="botao" disabled={registrar.isPending}>
        {aba.botao}
      </button>
    </form>
  );
}
