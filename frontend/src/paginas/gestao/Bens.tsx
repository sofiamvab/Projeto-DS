import { useState } from 'react';
import {
  FormularioCadastro,
  type Campo,
} from '../../componentes/FormularioCadastro';
import { MensagemErro } from '../../componentes/MensagemErro';
import { Tabela } from '../../componentes/Tabela';
import { Etiqueta } from '../../componentes/Etiqueta';
import {
  useDados,
  useSalvar,
  rotulo,
  dataBR,
  type Bem,
  type Estoque,
  type Produto,
} from './api';
interface Historico {
  id: number;
  tipo: string;
  dataHora: string;
  usuario: { nome: string };
  observacao: string | null;
  emprestimo: { ano: number; numero: number; tomador: { nome: string } } | null;
}
export function Bens() {
  const bens = useDados<Bem[]>('bens', '/bens');
  const estoques = useDados<Estoque[]>('estoques', '/estoques');
  const produtos = useDados<Produto[]>('produtos', '/produtos');
  const [editor, setEditor] = useState<Bem | 'novo' | null>(null);
  const [busca, setBusca] = useState('');
  const [hist, setHist] = useState<Bem | null>(null);
  const historico = useDados<Historico[]>(
    'historico',
    '/bens/' + hist?.id + '/historico',
    !!hist,
  );
  const bem = editor && editor !== 'novo' ? editor : null;
  const salvar = useSalvar(
    '/bens' + (bem ? '/' + bem.id : ''),
    bem ? 'PATCH' : 'POST',
  );
  const podeEditar = (b: Bem) =>
    !!estoques.data?.some((e) => e.id === b.estoqueId && e.podeGerenciar);
  const campos: Campo[] = [
    ...(!bem
      ? [
          {
            nome: 'produtoId',
            rotulo: 'Produto patrimonial',
            obrigatorio: true,
            opcoes:
              produtos.data
                ?.filter((p) => p.tipoControle === 'PATRIMONIAL' && p.ativo)
                .map((p) => ({ valor: p.id, texto: p.descricao })) ?? [],
          },
        ]
      : []),
    {
      nome: 'estoqueId',
      rotulo: 'Estoque',
      obrigatorio: true,
      valor: bem?.estoqueId,
      opcoes:
        estoques.data
          ?.filter((e) => e.podeGerenciar && e.ativo)
          .map((e) => ({ valor: e.id, texto: e.nome })) ?? [],
    },
    {
      nome: 'codigoUnidadeSipac',
      rotulo: 'Código da unidade no SIPAC',
      valor: bem?.codigoUnidadeSipac,
    },
    {
      nome: 'unidadeAdministrativa',
      rotulo: 'Unidade administrativa',
      valor: bem?.unidadeAdministrativa,
    },
    { nome: 'tombamento', rotulo: 'Tombamento', valor: bem?.tombamento },
    { nome: 'numeroSerie', rotulo: 'Número de série', valor: bem?.numeroSerie },
    {
      nome: 'localizacao',
      rotulo: 'Localização (bloco / sala)',
      valor: bem?.localizacao,
    },
    {
      nome: 'setorProprietario',
      rotulo: 'Setor proprietário',
      obrigatorio: true,
      valor: bem?.setorProprietario ?? 'GERINFRA',
    },
    {
      nome: 'responsavelDireto',
      rotulo: 'Responsável direto',
      valor: bem?.responsavelDireto,
    },
    {
      nome: 'situacao',
      rotulo: 'Situação',
      obrigatorio: true,
      valor: bem?.situacao ?? 'DISPONIVEL',
      opcoes: (bem
        ? [
            'DISPONIVEL',
            'EM_USO',
            'EM_TRANSITO',
            'DOADO',
            'AGUARDANDO_BAIXA',
            'BAIXADO',
          ]
        : ['DISPONIVEL', 'EM_USO']
      ).map((s) => ({ valor: s, texto: rotulo(s) })),
    },
    { nome: 'observacoes', rotulo: 'Observações', valor: bem?.observacoes },
  ];
  return (
    <>
      <div className="linha-formulario filtros">
        <input
          aria-label="Buscar bem"
          placeholder="Buscar descrição, tombamento ou série…"
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
        />
        <button
          className="botao"
          onClick={() => {
            setEditor('novo');
            salvar.reset();
          }}
        >
          Cadastrar bem
        </button>
      </div>
      <MensagemErro erro={bens.error || produtos.error || estoques.error} />
      {editor && (
        <FormularioCadastro
          key={bem?.id ?? 'novo'}
          titulo={bem ? 'Editar bem' : 'Cadastrar bem patrimonial'}
          campos={campos}
          enviar={(d) =>
            salvar.mutate(
              {
                ...d,
                estoqueId: Number(d.estoqueId),
                ...(d.produtoId ? { produtoId: Number(d.produtoId) } : {}),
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
          linhas={(bens.data ?? []).filter((b) =>
            (b.produto.descricao + ' ' + b.tombamento + ' ' + b.numeroSerie)
              .toLowerCase()
              .includes(busca.toLowerCase()),
          )}
          chave={(b) => b.id}
          vazio="Nenhum bem encontrado. Cadastre primeiro um produto patrimonial no catálogo."
          colunas={[
            {
              titulo: 'Bem',
              celula: (b) => (
                <>
                  <b>{b.produto.descricao}</b>
                  <span className="suave">{b.tombamento || b.numeroSerie}</span>
                </>
              ),
            },
            { titulo: 'Estoque', celula: (b) => b.estoque.nome },
            {
              titulo: 'Situação',
              celula: (b) => (
                <Etiqueta
                  tipo={
                    b.situacao === 'DISPONIVEL'
                      ? 'ok'
                      : b.situacao === 'EMPRESTADO'
                        ? 'info'
                        : 'alerta'
                  }
                >
                  {rotulo(b.situacao)}
                </Etiqueta>
              ),
            },
            {
              titulo: 'Proprietário',
              celula: (b) => (
                <>
                  {b.setorProprietario}
                  {b.setorProprietario.toUpperCase() !== 'GERINFRA' && (
                    <span className="suave">
                      Somente guarda · movimentação bloqueada
                    </span>
                  )}
                </>
              ),
            },
            {
              titulo: 'Ações',
              celula: (b) => (
                <div className="linha-formulario">
                  <button
                    className="botao secundario pequeno"
                    onClick={() => setHist(b)}
                  >
                    Histórico
                  </button>
                  {podeEditar(b) && b.situacao !== 'EMPRESTADO' && (
                    <button
                      className="botao secundario pequeno"
                      onClick={() => {
                        setEditor(b);
                        salvar.reset();
                      }}
                    >
                      Editar
                    </button>
                  )}
                </div>
              ),
            },
          ]}
        />
      </div>
      {hist && (
        <div className="card painel-detalhe">
          <div className="titulo-com-acao">
            <h2>Histórico · {hist.produto.descricao}</h2>
            <button
              className="botao secundario pequeno"
              onClick={() => setHist(null)}
            >
              Fechar
            </button>
          </div>
          <MensagemErro erro={historico.error} />
          <Tabela
            linhas={historico.data ?? []}
            chave={(h) => h.id}
            colunas={[
              { titulo: 'Data', celula: (h) => dataBR(h.dataHora) },
              { titulo: 'Operação', celula: (h) => rotulo(h.tipo) },
              { titulo: 'Responsável', celula: (h) => h.usuario.nome },
              {
                titulo: 'Detalhes',
                celula: (h) =>
                  h.emprestimo
                    ? 'Termo ' +
                      String(h.emprestimo.numero).padStart(3, '0') +
                      '/' +
                      h.emprestimo.ano +
                      ' · ' +
                      h.emprestimo.tomador.nome
                    : (h.observacao ?? '—'),
              },
            ]}
          />
        </div>
      )}
    </>
  );
}
