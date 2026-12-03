import { useState } from 'react';
import { Cabecalho } from '../../componentes/Cabecalho';
import { FormularioCadastro } from '../../componentes/FormularioCadastro';
import { MensagemErro } from '../../componentes/MensagemErro';
import { Tabela } from '../../componentes/Tabela';
import { Etiqueta } from '../../componentes/Etiqueta';
import { Bens } from './Bens';
import {
  useDados,
  useSalvar,
  rotulo,
  type Categoria,
  type Produto,
  type Estoque,
  type Saldo,
} from './api';
export function Produtos() {
  const [aba, setAba] = useState('catalogo');
  const [busca, setBusca] = useState('');
  const [editor, setEditor] = useState<Produto | 'novo' | null>(null);
  const [categoria, setCategoria] = useState(false);
  const produtos = useDados<Produto[]>('produtos', '/produtos');
  const categorias = useDados<Categoria[]>('categorias', '/categorias');
  const id = editor && editor !== 'novo' ? editor.id : null;
  const salvar = useSalvar(
    '/produtos' + (id ? '/' + id : ''),
    id ? 'PATCH' : 'POST',
  );
  const criarCategoria = useSalvar('/categorias');
  const [tipo, setTipo] = useState('');
  const p = editor && editor !== 'novo' ? editor : null;
  return (
    <>
      <Cabecalho
        titulo="Produtos e patrimônio"
        descricao="Catálogo compartilhado, bens individuais e níveis de reposição"
        acoes={
          aba === 'catalogo' && (
            <button
              className="botao"
              onClick={() => {
                setEditor('novo');
                salvar.reset();
              }}
            >
              Novo produto
            </button>
          )
        }
      />
      <div className="abas">
        {[
          ['catalogo', 'Catálogo'],
          ['bens', 'Bens patrimoniais'],
          ['minimos', 'Estoque mínimo'],
        ].map(([v, t]) => (
          <button
            key={v}
            className={aba === v ? 'ativa' : ''}
            onClick={() => setAba(v)}
          >
            {t}
          </button>
        ))}
      </div>
      {aba === 'bens' ? (
        <Bens />
      ) : aba === 'minimos' ? (
        <Minimos />
      ) : (
        <>
          <MensagemErro erro={produtos.error || categorias.error} />
          <div className="linha-formulario filtros">
            <input
              aria-label="Buscar produto"
              placeholder="Buscar por código ou descrição…"
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
            />
            <select
              aria-label="Tipo de produto"
              value={tipo}
              onChange={(e) => setTipo(e.target.value)}
            >
              <option value="">Todos os tipos</option>
              <option value="CONSUMO">Consumo</option>
              <option value="PATRIMONIAL">Patrimonial</option>
            </select>
            <button
              className="botao secundario"
              onClick={() => setCategoria(!categoria)}
            >
              Nova categoria
            </button>
          </div>
          {categoria && (
            <FormularioCadastro
              titulo="Nova categoria"
              campos={[{ nome: 'nome', rotulo: 'Nome', obrigatorio: true }]}
              enviar={(d) =>
                criarCategoria.mutate(d, {
                  onSuccess: () => setCategoria(false),
                })
              }
              fechar={() => setCategoria(false)}
              erro={criarCategoria.error}
              pendente={criarCategoria.isPending}
            />
          )}
          {editor && (
            <FormularioCadastro
              key={id ?? 'novo'}
              titulo={id ? 'Editar produto' : 'Novo produto'}
              campos={[
                {
                  nome: 'descricao',
                  rotulo: 'Descrição',
                  obrigatorio: true,
                  valor: p?.descricao,
                },
                { nome: 'codigo', rotulo: 'Código', valor: p?.codigo },
                {
                  nome: 'unidade',
                  rotulo: 'Unidade (und, caixa, resma…)',
                  obrigatorio: true,
                  valor: p?.unidade ?? 'und',
                },
                {
                  nome: 'categoriaId',
                  rotulo: 'Categoria',
                  obrigatorio: true,
                  valor: p?.categoriaId,
                  opcoes:
                    categorias.data?.map((c) => ({
                      valor: c.id,
                      texto: c.nome,
                    })) ?? [],
                },
                {
                  nome: 'tipoControle',
                  rotulo: 'Tipo de controle',
                  obrigatorio: true,
                  valor: p?.tipoControle ?? 'CONSUMO',
                  opcoes: [
                    { valor: 'CONSUMO', texto: 'Consumo' },
                    { valor: 'PATRIMONIAL', texto: 'Patrimonial' },
                  ],
                },
                { nome: 'marca', rotulo: 'Marca', valor: p?.marca },
                { nome: 'modelo', rotulo: 'Modelo', valor: p?.modelo },
                ...(id
                  ? [
                      {
                        nome: 'ativo',
                        rotulo: 'Situação',
                        valor: String(p?.ativo),
                        opcoes: [
                          { valor: 'true', texto: 'Ativo' },
                          { valor: 'false', texto: 'Inativo' },
                        ],
                      },
                    ]
                  : []),
              ]}
              enviar={(d) =>
                salvar.mutate(
                  {
                    ...d,
                    categoriaId: Number(d.categoriaId),
                    codigo: d.codigo || null,
                    ...(id ? { ativo: d.ativo === 'true' } : {}),
                  },
                  { onSuccess: () => setEditor(null) },
                )
              }
              fechar={() => setEditor(null)}
              erro={salvar.error}
              pendente={salvar.isPending}
            />
          )}
          <div className="card">
            <Tabela
              linhas={(produtos.data ?? []).filter(
                (p) =>
                  (!tipo || p.tipoControle === tipo) &&
                  (p.descricao + ' ' + (p.codigo ?? ''))
                    .toLowerCase()
                    .includes(busca.toLowerCase()),
              )}
              chave={(p) => p.id}
              vazio={
                produtos.isPending
                  ? 'Carregando…'
                  : 'Nenhum produto encontrado.'
              }
              colunas={[
                {
                  titulo: 'Produto',
                  celula: (p) => (
                    <>
                      <b>{p.descricao}</b>
                      <span className="suave">
                        {p.codigo || 'Sem código'} · {p.unidade}
                      </span>
                    </>
                  ),
                },
                { titulo: 'Categoria', celula: (p) => p.categoria.nome },
                {
                  titulo: 'Controle',
                  celula: (p) => (
                    <Etiqueta tipo="info">{rotulo(p.tipoControle)}</Etiqueta>
                  ),
                },
                {
                  titulo: 'Situação',
                  celula: (p) => (p.ativo ? 'Ativo' : 'Inativo'),
                },
                {
                  titulo: 'Ações',
                  celula: (p) => (
                    <button
                      className="botao secundario pequeno"
                      onClick={() => {
                        setEditor(p);
                        salvar.reset();
                      }}
                    >
                      Editar
                    </button>
                  ),
                },
              ]}
            />
          </div>
        </>
      )}
    </>
  );
}
function Minimos() {
  const estoques = useDados<Estoque[]>('estoques', '/estoques');
  const produtos = useDados<Produto[]>('produtos', '/produtos');
  const [escolhido, setEscolhido] = useState('');
  const estoqueId =
    escolhido ||
    String(estoques.data?.filter((e) => e.podeGerenciar)[0]?.id ?? '');
  const saldos = useDados<Saldo[]>(
    'saldos',
    '/estoques/' + estoqueId + '/saldos',
    !!estoqueId,
  );
  const [produtoId, setProdutoId] = useState('');
  const [quantidade, setQuantidade] = useState('5');
  const salvar = useSalvar(
    '/estoques/' + estoqueId + '/minimos/' + produtoId,
    'PUT',
  );
  return (
    <>
      <p className="suave">
        O alerta aparece quando o saldo atinge ou fica abaixo do mínimo definido
        para este estoque.
      </p>
      <form
        className="card formulario"
        onSubmit={(e) => {
          e.preventDefault();
          salvar.mutate({ quantidadeMinima: Number(quantidade) });
        }}
      >
        <div className="grade-formulario">
          <label>
            Estoque
            <select
              required
              value={estoqueId}
              onChange={(e) => {
                setEscolhido(e.target.value);
                salvar.reset();
              }}
            >
              {estoques.data
                ?.filter((e) => e.podeGerenciar)
                .map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.nome}
                  </option>
                ))}
            </select>
          </label>
          <label>
            Produto de consumo
            <select
              required
              value={produtoId}
              onChange={(e) => {
                setProdutoId(e.target.value);
                salvar.reset();
              }}
            >
              <option value="">Selecione…</option>
              {produtos.data
                ?.filter((p) => p.tipoControle === 'CONSUMO')
                .map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.descricao}
                  </option>
                ))}
            </select>
          </label>
          <label>
            Quantidade mínima
            <input
              required
              type="number"
              min="0"
              value={quantidade}
              onChange={(e) => {
                setQuantidade(e.target.value);
                salvar.reset();
              }}
            />
          </label>
        </div>
        <MensagemErro
          erro={
            salvar.error || estoques.error || produtos.error || saldos.error
          }
        />
        {salvar.isSuccess && (
          <p className="mensagem-sucesso">Mínimo atualizado.</p>
        )}
        <button className="botao" disabled={salvar.isPending || !estoqueId}>
          Definir mínimo
        </button>
      </form>
      <div className="card">
        <Tabela
          linhas={(saldos.data ?? []).filter((s) => !s.porSituacao)}
          chave={(s) => s.produto.id}
          colunas={[
            { titulo: 'Produto', celula: (s) => s.produto.descricao },
            {
              titulo: 'Saldo',
              celula: (s) => s.saldo + ' ' + s.produto.unidade,
            },
            {
              titulo: 'Mínimo',
              celula: (s) => s.quantidadeMinima ?? 'Não configurado',
            },
            {
              titulo: 'Situação',
              celula: (s) => (
                <Etiqueta tipo={s.estoqueBaixo ? 'alerta' : 'ok'}>
                  {s.estoqueBaixo ? 'Estoque baixo' : 'Regular'}
                </Etiqueta>
              ),
            },
          ]}
        />
      </div>
    </>
  );
}
